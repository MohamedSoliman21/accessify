import {
  buildCssSelector,
  generateId,
  type AccessibilityRule,
  type DetectionResult,
  type InspectionContext,
  type RepairPlanItem,
} from '@accessify/core';
import { isCachedHiddenFromAT, isEligibleForStyleRepair, selectTargetElements } from './helpers.js';

const CANDIDATE_SELECTOR =
  '[role="button"]:not(button):not(a):not(input), [role="link"]:not(a), [role="tab"]:not(button):not(a), div[onclick], span[onclick]';

function isEligibleInteractiveCandidate(el: Element, context: InspectionContext): boolean {
  if (!isEligibleForStyleRepair(el, context) || isCachedHiddenFromAT(el, context)) return false;
  if (el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('tabindex')) return false;
  // Avoid creating nested focusable interactive elements inside native buttons/links
  return !el.parentElement?.closest(
    'button, a[href], input, select, textarea, [role="button"], [role="link"]'
  );
}

export const unclearInteractiveElementRule: AccessibilityRule = {
  id: 'unclear-interactive-element',
  name: 'Unclear Interactive Element Keyboard Access',
  description:
    'Detects custom interactive elements with ARIA interactive roles or inline click handlers that cannot be focused by keyboard.',
  category: 'keyboard',
  wcagCriteria: ['2.1.1', '4.1.2'],
  wcagLevel: 'A',
  defaultRepairCategory: 'automatic',

  detect(context: InspectionContext): DetectionResult[] {
    if (!context.settings.keyboard.improvePoorStructure) {
      return [];
    }
    const results: DetectionResult[] = [];
    const candidates =
      context.buckets?.unclearInteractives ?? selectTargetElements(context, CANDIDATE_SELECTOR);

    for (const el of candidates) {
      if (!isEligibleInteractiveCandidate(el, context)) continue;

      const explicitRole = el.getAttribute('role')?.toLowerCase();
      const hasExplicitInteractiveRole =
        explicitRole === 'button' || explicitRole === 'link' || explicitRole === 'tab';

      results.push({
        ruleId: 'unclear-interactive-element',
        element: el,
        selector: buildCssSelector(el),
        severity: 'serious',
        category: 'keyboard',
        wcagCriteria: ['2.1.1', '4.1.2'],
        wcagLevel: 'A',
        description: hasExplicitInteractiveRole
          ? `Element with role="${explicitRole}" is missing tabindex="0" and cannot be reached by keyboard.`
          : 'Clickable non-semantic element (onclick) lacks a button role and keyboard focusability.',
        recommendation:
          'Prefer native <button> or <a href> elements, or add tabindex="0" and Enter/Space keyboard handling.',
        suggestedCategory: hasExplicitInteractiveRole ? 'automatic' : 'assisted',
        confidence: hasExplicitInteractiveRole ? 0.9 : 0.76,
        metadata: { hasExplicitInteractiveRole, explicitRole: explicitRole ?? null },
      });
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem {
    const hasExplicitRole = Boolean(detection.metadata?.hasExplicitInteractiveRole);
    const attributes: Record<string, string> = { tabindex: '0' };
    if (!hasExplicitRole) {
      attributes.role = 'button';
    }

    return {
      id: generateId('rep'),
      ruleId: 'unclear-interactive-element',
      detection,
      category: hasExplicitRole ? 'automatic' : 'assisted',
      confidence: detection.confidence,
      proposedState: {
        attributes,
        styles: {},
        classes: [],
      },
      reason: hasExplicitRole
        ? 'Element has an explicit ARIA interactive role without keyboard tabindex.'
        : 'Element has an inline onclick handler without semantic button role or tabindex.',
      description: hasExplicitRole
        ? 'Add tabindex="0" and keyboard Enter/Space activation'
        : 'Add role="button", tabindex="0", and keyboard activation',
      approved: hasExplicitRole,
    };
  },

  verifyRepair(element: Element) {
    const ok = element.getAttribute('tabindex') === '0';
    return {
      passed: ok,
      reason: ok
        ? 'Interactive element is now keyboard focusable (tabindex="0").'
        : 'tabindex="0" was not applied.',
    };
  },
};
