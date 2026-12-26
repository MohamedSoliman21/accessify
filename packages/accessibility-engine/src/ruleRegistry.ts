import type {
  AccessibilityRule,
  AccessifySettings,
  DetectionResult,
  InspectionContext,
  RepairRuleId,
} from '@accessify/core';

/**
 * Subsystem 2: Typed Rule Engine & Registry.
 */
export class RuleRegistry {
  private readonly rules = new Map<RepairRuleId, AccessibilityRule>();

  register(rule: AccessibilityRule): void {
    this.rules.set(rule.id, rule);
  }

  registerMany(rules: readonly AccessibilityRule[]): void {
    for (const rule of rules) {
      this.register(rule);
    }
  }

  unregister(ruleId: RepairRuleId): boolean {
    return this.rules.delete(ruleId);
  }

  get(ruleId: RepairRuleId): AccessibilityRule | undefined {
    return this.rules.get(ruleId);
  }

  getAll(): AccessibilityRule[] {
    return Array.from(this.rules.values());
  }

  getEnabledRules(settings: AccessifySettings): AccessibilityRule[] {
    if (!settings.enabled || !settings.repairs.enabled) {
      return [];
    }
    return this.getAll().filter((rule) => settings.repairs.enabledRules[rule.id] === true);
  }

  detect(context: InspectionContext): DetectionResult[] {
    const enabledRules = this.getEnabledRules(context.settings);
    const detections: DetectionResult[] = [];

    for (const rule of enabledRules) {
      try {
        const found = rule.detect(context);
        detections.push(...found);
      } catch {
        // Isolate rule runtime errors so one rule never breaks inspection
      }
    }

    return detections;
  }
}
