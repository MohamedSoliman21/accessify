import { AccessibilityEngine } from '@accessify/accessibility-engine';
import type { AccessifySettings, RepairRecord, RepairResult } from '@accessify/core';

export class ContentRepairManager {
  readonly engine: AccessibilityEngine;

  constructor(doc: Document, onRepairsChanged?: (records: RepairRecord[]) => void) {
    this.engine = new AccessibilityEngine(doc, { onRepairsChanged });
  }

  apply(settings: AccessifySettings): RepairResult {
    return this.engine.updateSettings(settings);
  }

  runNow(): RepairResult {
    return this.engine.runRepairCycle();
  }

  approveAssisted(repairId: string): RepairRecord | null {
    return this.engine.approveAssistedRepair(repairId);
  }

  rollback(repairId: string): boolean {
    return this.engine.rollbackRepair(repairId);
  }

  rollbackAll(): number {
    return this.engine.rollbackAll();
  }

  stop(): void {
    this.engine.stop();
  }

  getRecords(): RepairRecord[] {
    return this.engine.getRecords();
  }

  getAppliedCount(): number {
    return this.engine.getAppliedCount();
  }

  getAssistedSuggestions(): RepairRecord[] {
    return this.engine.getAssistedSuggestions();
  }
}
