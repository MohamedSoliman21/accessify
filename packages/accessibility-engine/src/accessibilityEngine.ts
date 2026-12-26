import type {
  AccessifySettings,
  InspectionContext,
  RepairRecord,
  RepairResult,
} from '@accessify/core';
import { DomInspector, type InspectorStats } from './inspector.js';
import { RepairExecutor } from './repairExecutor.js';
import { RepairPlanner } from './repairPlanner.js';
import { RuleRegistry } from './ruleRegistry.js';
import { DEFAULT_ACCESSIBILITY_RULES } from './rules/index.js';
import { createInspectionCache } from './rules/helpers.js';
import { VerificationEngine } from './verificationEngine.js';

export interface AccessibilityEngineCallbacks {
  onRepairsChanged?: (records: RepairRecord[]) => void;
}

/**
 * Coordinates the five Accessibility Engine subsystems:
 * 1. Inspector (incremental MutationObserver / RAF / WeakMap)
 * 2. Rule Engine (typed registry with 10 conservative rules)
 * 3. Repair Planner (confidence & safety gating)
 * 4. Repair Executor (property ownership & reversible rollback)
 * 5. Verification Engine (post-repair verification + automatic rollback on failure)
 */
export class AccessibilityEngine {
  readonly registry: RuleRegistry;
  readonly planner: RepairPlanner;
  readonly executor: RepairExecutor;
  readonly verifier: VerificationEngine;
  readonly inspector: DomInspector;

  private currentSettings: AccessifySettings | null = null;
  private readonly callbacks: AccessibilityEngineCallbacks;

  constructor(
    private readonly doc: Document,
    callbacks: AccessibilityEngineCallbacks = {},
    debounceMs = 180
  ) {
    this.callbacks = callbacks;
    this.registry = new RuleRegistry();
    this.registry.registerMany(DEFAULT_ACCESSIBILITY_RULES);
    this.planner = new RepairPlanner(this.registry);
    this.executor = new RepairExecutor();
    this.verifier = new VerificationEngine(this.registry);
    this.inspector = new DomInspector(
      doc,
      (changedElements) => {
        if (this.currentSettings?.enabled && this.currentSettings.repairs.enabled) {
          this.runRepairCycle(changedElements);
        }
      },
      debounceMs
    );
  }

  start(settings: AccessifySettings): RepairResult {
    this.currentSettings = settings;
    if (!settings.enabled || !settings.repairs.enabled) {
      this.stop();
      return this.emptyResult();
    }
    const result = this.runRepairCycle();
    this.inspector.start();
    return result;
  }

  updateSettings(settings: AccessifySettings): RepairResult {
    this.currentSettings = settings;
    if (!settings.enabled || !settings.repairs.enabled) {
      this.stop();
      return this.emptyResult();
    }

    // Roll back repairs for rules that were disabled
    this.inspector.runWithoutObserving(() => {
      for (const record of this.executor.getRecords()) {
        const disabledByRuleToggle = !settings.repairs.enabledRules[record.ruleId];
        const disabledByKeyboardToggle =
          record.ruleId === 'unclear-interactive-element' &&
          !settings.keyboard.improvePoorStructure;
        if (
          (record.status === 'applied' || record.status === 'verified') &&
          (disabledByRuleToggle || disabledByKeyboardToggle)
        ) {
          this.executor.rollback(record.id, 'Rule disabled by user');
        }
      }
    });

    const result = this.runRepairCycle();
    this.inspector.start();
    return result;
  }

  runRepairCycle(incrementalElements?: readonly Element[]): RepairResult {
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (
      !this.currentSettings ||
      !this.currentSettings.enabled ||
      !this.currentSettings.repairs.enabled
    ) {
      return this.emptyResult();
    }

    this.executor.pruneDetached(this.doc);

    const buckets = this.inspector.collectElementBuckets(
      this.doc.body ?? this.doc.documentElement ?? this.doc,
      incrementalElements
    );

    const context: InspectionContext = {
      document: this.doc,
      root: this.doc,
      settings: this.currentSettings,
      elements: incrementalElements,
      cache: createInspectionCache(),
      buckets,
    };

    const detections = this.registry.detect(context);
    const plans = this.planner.plan(detections, context);

    const counters = {
      appliedCount: 0,
      verifiedCount: 0,
      assistedCount: 0,
      manualCount: 0,
      rolledBackCount: 0,
      failedCount: 0,
    };
    const cycleRecords: RepairRecord[] = [];

    this.inspector.runWithoutObserving(() => {
      for (const plan of plans) {
        this.processPlan(plan, context, counters, cycleRecords);
      }
    });

    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.callbacks.onRepairsChanged?.(this.getRecords());

    return {
      totalDetected: detections.length,
      ...counters,
      records: cycleRecords,
      durationMs: Math.max(0, Math.round(end - start)),
    };
  }

  private processPlan(
    plan: ReturnType<RepairPlanner['plan']>[number],
    context: InspectionContext,
    counters: {
      appliedCount: number;
      verifiedCount: number;
      assistedCount: number;
      manualCount: number;
      rolledBackCount: number;
      failedCount: number;
    },
    cycleRecords: RepairRecord[]
  ): void {
    // Skip if this exact element + rule already has an active verified repair
    if (this.executor.hasActiveRepairFor(plan.detection.element, plan.ruleId)) {
      return;
    }

    // Never re-apply automatically after user rollback or failed verification
    if (this.executor.isSuppressedFor(plan.detection.element, plan.ruleId)) {
      return;
    }

    if (!plan.approved) {
      if (plan.category === 'assisted') {
        counters.assistedCount += 1;
        if (this.currentSettings?.repairs.showAssistedSuggestions) {
          cycleRecords.push(this.executor.registerPending(plan));
        }
      } else {
        counters.manualCount += 1;
        cycleRecords.push(this.executor.registerPending(plan));
      }
      return;
    }

    const record = this.executor.execute(plan);
    if (record.status === 'failed') {
      counters.failedCount += 1;
      this.executor.suppressForElement(plan.detection.element, plan.ruleId);
      cycleRecords.push(record);
      return;
    }

    counters.appliedCount += 1;
    const verification = this.verifier.verify(plan.detection.element, plan, context);
    if (verification.passed) {
      this.executor.markStatus(record.id, 'verified', verification.reason);
      counters.verifiedCount += 1;
      cycleRecords.push({ ...record, status: 'verified', reason: verification.reason });
    } else {
      this.executor.rollback(
        record.id,
        `Automatic rollback after verification failure: ${verification.reason}`
      );
      this.executor.suppressForElement(plan.detection.element, plan.ruleId);
      counters.rolledBackCount += 1;
      cycleRecords.push({
        ...record,
        status: 'rolled_back',
        reason: verification.reason,
      });
    }
  }

  /**
   * Executes a user-approved assisted repair and runs full post-repair verification.
   */
  approveAssistedRepair(repairId: string): RepairRecord | null {
    if (!this.currentSettings) return null;
    const entry = this.executor.getEntry(repairId);
    if (entry?.record.status !== 'pending' || entry.record.category !== 'assisted') {
      return null;
    }
    if (!this.doc.contains(entry.element)) {
      this.executor.pruneDetached(this.doc);
      this.callbacks.onRepairsChanged?.(this.getRecords());
      return null;
    }

    const plan = { ...entry.plan, approved: true };
    const resultRecord = this.inspector.runWithoutObserving(() => {
      this.executor.clearSuppressedForElement(entry.element, plan.ruleId);
      const record = this.executor.execute(plan);
      if (record.status === 'failed') {
        return record;
      }

      const context: InspectionContext = {
        document: this.doc,
        root: this.doc,
        settings: this.currentSettings!,
        cache: createInspectionCache(),
      };
      const verification = this.verifier.verify(entry.element, plan, context);
      if (verification.passed) {
        this.executor.markStatus(record.id, 'verified', verification.reason);
        return { ...record, status: 'verified' as const, reason: verification.reason };
      }

      this.executor.rollback(
        record.id,
        `Rollback after verification failure: ${verification.reason}`
      );
      this.executor.suppressForElement(entry.element, plan.ruleId);
      return { ...record, status: 'rolled_back' as const, reason: verification.reason };
    });

    this.callbacks.onRepairsChanged?.(this.getRecords());
    return resultRecord;
  }

  rollbackRepair(repairId: string): boolean {
    const entry = this.executor.getEntry(repairId);
    const ok = this.inspector.runWithoutObserving(() =>
      this.executor.rollback(repairId, 'Rolled back by user')
    );
    if (ok && entry) {
      // Prevent MutationObserver from immediately re-applying a repair the user rolled back
      this.executor.suppressForElement(entry.element, entry.record.ruleId);
      this.callbacks.onRepairsChanged?.(this.getRecords());
    }
    return ok;
  }

  rollbackAll(): number {
    const count = this.inspector.runWithoutObserving(() => this.executor.rollbackAll());
    this.doc.getElementById('accessify-focus-repair-style')?.remove();
    this.callbacks.onRepairsChanged?.(this.getRecords());
    return count;
  }

  stop(): void {
    this.inspector.stop();
    this.rollbackAll();
  }

  getRecords(): RepairRecord[] {
    return this.executor.getRecords();
  }

  getAppliedCount(): number {
    return this.executor
      .getRecords()
      .filter((r) => r.status === 'applied' || r.status === 'verified').length;
  }

  getAssistedSuggestions(): RepairRecord[] {
    return this.executor
      .getRecords()
      .filter((r) => r.status === 'pending' && r.category === 'assisted');
  }

  getInspectionStats(): InspectorStats {
    return this.inspector.getStats();
  }

  private emptyResult(): RepairResult {
    return {
      totalDetected: 0,
      appliedCount: 0,
      verifiedCount: 0,
      assistedCount: 0,
      manualCount: 0,
      rolledBackCount: 0,
      failedCount: 0,
      records: [],
      durationMs: 0,
    };
  }
}
