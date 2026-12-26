import {
  ACCESSIFY_STYLE_ATTR,
  buildCssSelector,
  generateId,
  type AccessibilityRule,
  type DetectionResult,
  type InspectionContext,
  type RepairPlanItem,
} from '@accessify/core';
import { isCachedHiddenFromAT, isEligibleForStyleRepair, selectTargetElements } from './helpers.js';

const FOCUS_REPAIR_STYLE_ID = 'accessify-focus-repair-style';

const FOCUSABLE_SELECTOR =
  'a[href][style], button:not([disabled])[style], input:not([disabled]):not([type="hidden"])[style], select:not([disabled])[style], textarea:not([disabled])[style], [tabindex="0"][style], [role="button"][style]';

function ensureFocusRepairStylesheet(doc: Document): void {
  if (doc.getElementById(FOCUS_REPAIR_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = FOCUS_REPAIR_STYLE_ID;
  style.setAttribute(ACCESSIFY_STYLE_ATTR, 'focus-repair');
  style.textContent = `
    [data-accessify-focus-repaired="true"]:focus,
    [data-accessify-focus-repaired="true"]:focus-visible {
      outline: 3px solid #2563eb !important;
      outline-offset: 2px !important;
      box-shadow: 0 0 0 5px #ffffff, 0 0 0 7px #1d4ed8 !important;
    }
  `;
  (doc.head ?? doc.documentElement)?.appendChild(style);
}

export const missingFocusIndicatorRule: AccessibilityRule = {
  id: 'missing-focus-indicator',
  name: 'Missing Focus Indicator',
  description:
    'Detects interactive elements that explicitly suppress keyboard focus outlines and restores a focus-only visible focus indicator.',
  category: 'keyboard',
  wcagCriteria: ['2.4.7', '2.4.11'],
  wcagLevel: 'AA',
  defaultRepairCategory: 'automatic',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];
    const elements =
      context.buckets?.styledFocusables ?? selectTargetElements(context, FOCUSABLE_SELECTOR);

    for (const el of elements) {
      if ((el as HTMLElement).dataset?.accessifyFocusRepaired === 'true') continue;
      const inlineStyle = (el.getAttribute('style') ?? '').toLowerCase();
      const suppressesInline =
        /outline\s*:\s*(none|0(?:px)?)\b/.test(inlineStyle) ||
        /outline-style\s*:\s*none\b/.test(inlineStyle);

      if (!suppressesInline) continue;
      if (!isEligibleForStyleRepair(el, context) || isCachedHiddenFromAT(el, context)) continue;

      results.push({
        ruleId: 'missing-focus-indicator',
        element: el,
        selector: buildCssSelector(el),
        severity: 'serious',
        category: 'keyboard',
        wcagCriteria: ['2.4.7', '2.4.11'],
        wcagLevel: 'AA',
        description:
          'Interactive control suppresses its keyboard focus outline via outline: none/0.',
        recommendation:
          'Restore a clear :focus-visible outline so keyboard users can always tell which control is focused.',
        suggestedCategory: 'automatic',
        confidence: 0.92,
      });
    }

    return results;
  },

  planRepair(detection: DetectionResult, context: InspectionContext): RepairPlanItem {
    ensureFocusRepairStylesheet(context.document);
    const htmlEl = detection.element as HTMLElement;
    const styles: Record<string, string> = {};
    // Remove inline outline suppression cleanly so focus-only outline renders without boxing unfocused controls
    if (htmlEl.style.getPropertyValue('outline')) {
      styles.outline = '';
    }
    if (htmlEl.style.getPropertyValue('outline-style')) {
      styles['outline-style'] = '';
    }
    if (Object.keys(styles).length === 0) {
      styles.outline = '';
    }

    return {
      id: generateId('rep'),
      ruleId: 'missing-focus-indicator',
      detection,
      category: 'automatic',
      confidence: 0.92,
      proposedState: {
        attributes: { 'data-accessify-focus-repaired': 'true' },
        styles,
        classes: [],
      },
      reason: 'Element explicitly suppressed focus outline with inline style.',
      description: 'Restore focus-only visible focus indicator',
      approved: true,
    };
  },

  verifyRepair(element: Element, _plan: RepairPlanItem, context: InspectionContext) {
    ensureFocusRepairStylesheet(context.document);
    const htmlEl = element as HTMLElement;
    const hasMarker = htmlEl.dataset?.accessifyFocusRepaired === 'true';
    const inlineStyle = (element.getAttribute('style') ?? '').toLowerCase();
    const stillSuppressedInline =
      /outline\s*:\s*(none|0(?:px)?)\b/.test(inlineStyle) ||
      /outline-style\s*:\s*none\b/.test(inlineStyle);
    const hasFocusStyle = context.document.getElementById(FOCUS_REPAIR_STYLE_ID) !== null;
    const passed = hasMarker && !stillSuppressedInline && hasFocusStyle;
    return {
      passed,
      reason: passed
        ? 'Focus-only visible focus indicator restored and verified.'
        : 'Inline focus outline suppression was not removed.',
    };
  },
};
