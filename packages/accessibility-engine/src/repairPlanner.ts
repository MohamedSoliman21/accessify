import { type DetectionResult, type InspectionContext, type RepairPlanItem } from '@accessify/core';
import { isEligibleForStyleRepair } from './rules/helpers.js';
import type { RuleRegistry } from './ruleRegistry.js';

/**
 * Subsystem 3: Repair Planner.
 * Converts detections into safe, confidence-checked, deduplicated repair plans.
 */
export class RepairPlanner {
  constructor(private readonly registry: RuleRegistry) {}

  plan(detections: readonly DetectionResult[], context: InspectionContext): RepairPlanItem[] {
    const plans: RepairPlanItem[] = [];
    const claimedTargets = new Set<string>();
    const { autoApplySafeRepairs, minConfidence } = context.settings.repairs;

    for (const detection of detections) {
      // Never repair inside sensitive zones (except <html> for document lang)
      if (
        detection.ruleId !== 'missing-document-lang' &&
        !isEligibleForStyleRepair(detection.element, context)
      ) {
        continue;
      }

      const rule = this.registry.get(detection.ruleId);
      if (!rule) continue;

      const planItem = rule.planRepair(detection, context);
      if (!planItem) continue;

      const claimKey = `${planItem.ruleId}::${detection.selector}`;
      if (claimedTargets.has(claimKey)) {
        continue;
      }
      claimedTargets.add(claimKey);

      const isSafeAutomatic =
        planItem.category === 'automatic' &&
        planItem.confidence >= minConfidence &&
        autoApplySafeRepairs;

      plans.push({
        ...planItem,
        approved: isSafeAutomatic,
      });
    }

    // Prioritize highest-confidence automatic plans first
    return plans.sort((a, b) => {
      if (a.approved !== b.approved) return a.approved ? -1 : 1;
      return b.confidence - a.confidence;
    });
  }
}
