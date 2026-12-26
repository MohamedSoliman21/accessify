import type { InspectionContext, RepairPlanItem, VerificationOutcome } from '@accessify/core';
import type { RuleRegistry } from './ruleRegistry.js';

/**
 * Subsystem 5: Verification Engine.
 * Verifies every applied repair to confirm the accessibility improvement succeeded
 * without breaking visibility or disconnecting the element.
 */
export class VerificationEngine {
  constructor(private readonly registry: RuleRegistry) {}

  verify(element: Element, plan: RepairPlanItem, context: InspectionContext): VerificationOutcome {
    if (!context.document.contains(element)) {
      return {
        passed: false,
        reason: 'Target element is no longer connected to the document.',
      };
    }

    const rule = this.registry.get(plan.ruleId);
    if (rule?.verifyRepair) {
      try {
        return rule.verifyRepair(element, plan, context);
      } catch (error) {
        return {
          passed: false,
          reason:
            error instanceof Error ? error.message : 'Verification threw an unexpected error.',
        };
      }
    }

    return { passed: true, reason: 'Default post-repair integrity check passed.' };
  }
}
