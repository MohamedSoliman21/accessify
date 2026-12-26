import {
  buildCssSelector,
  generateId,
  type AccessibilityRule,
  type DetectionResult,
  type InspectionContext,
  type RepairPlanItem,
} from '@accessify/core';
import {
  getCachedComputedStyle,
  isCachedHiddenFromAT,
  isEligibleForStyleRepair,
  selectTargetElements,
} from './helpers.js';

const TARGET_MIN_PX = 24;
const TARGET_SELECTOR =
  'button, a[href], input:not([type="hidden"]), select, [role="button"], [role="link"]';

function isExemptInlineLink(el: Element): boolean {
  if (el.tagName !== 'A') return false;
  if (el.closest('p, dd, blockquote')) {
    return true;
  }
  const listItem = el.closest('li');
  if (listItem && !el.closest('nav, [role="navigation"]')) {
    const listText = (listItem.textContent ?? '').trim();
    const linkText = (el.textContent ?? '').trim();
    if (listText.length > linkText.length + 10) {
      return true;
    }
  }
  return false;
}

/**
 * WCAG 2.2 SC 2.5.8 Target Size (Minimum): conservatively detects undersized standalone
 * interactive controls (< 24×24 CSS px) and offers an ASSISTED-ONLY reversible enlargement
 * (`min-width: 24px; min-height: 24px; box-sizing: border-box`) to avoid unexpected layout
 * shifts in dense toolbars without explicit user approval.
 */
export const targetSizeMinimumRule: AccessibilityRule = {
  id: 'target-size-minimum',
  name: 'Minimum Interactive Target Size (Assisted)',
  description:
    'Detects standalone interactive controls smaller than 24×24 CSS pixels and offers an opt-in assisted target padding enlargement while exempting inline prose links.',
  category: 'motor',
  wcagCriteria: ['2.5.8'],
  wcagLevel: 'AA',
  defaultRepairCategory: 'assisted',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];
    const candidates =
      context.buckets?.interactiveTargets ?? selectTargetElements(context, TARGET_SELECTOR);

    for (const el of candidates) {
      if ((el as HTMLElement).dataset?.accessifyTargetRepaired === 'true') continue;
      if (!isEligibleForStyleRepair(el, context) || isCachedHiddenFromAT(el, context)) continue;
      if (isExemptInlineLink(el)) continue;
      if (typeof el.getBoundingClientRect !== 'function') continue;

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.width >= TARGET_MIN_PX && rect.height >= TARGET_MIN_PX) continue;

      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      results.push({
        ruleId: 'target-size-minimum',
        element: el,
        selector: buildCssSelector(el),
        severity: 'moderate',
        category: 'motor',
        wcagCriteria: ['2.5.8'],
        wcagLevel: 'AA',
        description: `Standalone interactive control renders at ${width}×${height}px, below the WCAG 2.2 SC 2.5.8 minimum 24×24px target size.`,
        recommendation:
          'Increase target dimensions or padding to at least 24×24 CSS pixels (44×44px recommended for motor comfort).',
        suggestedCategory: 'assisted',
        confidence: 0.84,
        metadata: { width, height },
      });
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem {
    const width = (detection.metadata?.width as number | undefined) ?? 0;
    const height = (detection.metadata?.height as number | undefined) ?? 0;
    return {
      id: generateId('rep'),
      ruleId: 'target-size-minimum',
      detection,
      category: 'assisted',
      confidence: detection.confidence,
      proposedState: {
        attributes: { 'data-accessify-target-repaired': 'true' },
        styles: {
          'min-width': `${TARGET_MIN_PX}px`,
          'min-height': `${TARGET_MIN_PX}px`,
          'box-sizing': 'border-box',
        },
        classes: [],
      },
      reason: `Control rendered at ${width}×${height}px; assisted enlargement sets 24×24px minimum hit area without altering inline prose links.`,
      description: `Expand small interactive target (${width}×${height}px) to ≥24×24px`,
      approved: false,
    };
  },

  verifyRepair(element: Element, _plan: RepairPlanItem, context: InspectionContext) {
    const htmlEl = element as HTMLElement;
    const hasMarker = htmlEl.dataset?.accessifyTargetRepaired === 'true';
    if (!hasMarker) {
      return { passed: false, reason: 'Target repair marker was not applied.' };
    }

    const rect =
      typeof element.getBoundingClientRect === 'function' ? element.getBoundingClientRect() : null;
    if (rect && rect.width >= TARGET_MIN_PX && rect.height >= TARGET_MIN_PX) {
      return {
        passed: true,
        reason: `Verified expanded target dimensions (${Math.round(rect.width)}×${Math.round(rect.height)}px).`,
      };
    }

    const computed = getCachedComputedStyle(element, context);
    const minW = Number.parseFloat(computed?.minWidth || htmlEl.style.minWidth || '0');
    const minH = Number.parseFloat(computed?.minHeight || htmlEl.style.minHeight || '0');
    const passed = minW >= TARGET_MIN_PX && minH >= TARGET_MIN_PX;
    return {
      passed,
      reason: passed
        ? `Verified minimum target size styles (${minW}×${minH}px).`
        : 'Minimum 24×24px target styles were overridden or not applied.',
    };
  },
};
