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
  hasPotentialCustomStyle,
  isCachedHiddenFromAT,
  isEligibleForStyleRepair,
  selectTargetElements,
} from './helpers.js';

const READABLE_TEXT_SELECTOR = 'p, li, dd, dt, td, th, blockquote, span, a';
const MIN_READABLE_PX = 12;
const TARGET_READABLE_PX = 14;

function hasEnoughDirectText(el: Element, minLen = 12): boolean {
  let directLen = 0;
  for (const node of el.childNodes) {
    if (node.nodeType === 3) {
      directLen += node.textContent?.trim().length ?? 0;
      if (directLen >= minLen) return true;
    }
  }
  return false;
}

export const inadequateTextSizeRule: AccessibilityRule = {
  id: 'inadequate-text-size',
  name: 'Inadequate Text Sizing Assistance',
  description:
    'Detects readable body text sized below 12px and conservatively increases legibility to 14px without modifying code blocks or superscripts.',
  category: 'visual',
  wcagCriteria: ['1.4.4'],
  wcagLevel: 'AA',
  defaultRepairCategory: 'automatic',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];
    const elements =
      context.buckets?.readableText ?? selectTargetElements(context, READABLE_TEXT_SELECTOR);

    for (const el of elements) {
      if (!hasPotentialCustomStyle(el, context)) continue;
      if (!hasEnoughDirectText(el, 12)) continue;
      if (!isEligibleForStyleRepair(el, context) || isCachedHiddenFromAT(el, context)) continue;
      if (el.closest('sup, sub')) continue;

      const style = getCachedComputedStyle(el, context);
      if (!style) continue;
      const fontSizePx = Number.parseFloat(style.fontSize);
      if (Number.isNaN(fontSizePx) || fontSizePx <= 0 || fontSizePx >= MIN_READABLE_PX) {
        continue;
      }

      results.push({
        ruleId: 'inadequate-text-size',
        element: el,
        selector: buildCssSelector(el),
        severity: 'moderate',
        category: 'visual',
        wcagCriteria: ['1.4.4'],
        wcagLevel: 'AA',
        description: `Readable text is rendered at ${fontSizePx}px, which is smaller than ${MIN_READABLE_PX}px.`,
        recommendation: `Increase body text size to at least ${TARGET_READABLE_PX}px for comfortable reading.`,
        suggestedCategory: 'automatic',
        confidence: 0.85,
        metadata: { currentSizePx: fontSizePx, targetSizePx: TARGET_READABLE_PX },
      });
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem {
    const targetPx = (detection.metadata?.targetSizePx as number | undefined) ?? TARGET_READABLE_PX;
    const currentPx = detection.metadata?.currentSizePx as number | undefined;

    return {
      id: generateId('rep'),
      ruleId: 'inadequate-text-size',
      detection,
      category: 'automatic',
      confidence: 0.85,
      proposedState: {
        attributes: {},
        styles: { 'font-size': `${targetPx}px` },
        classes: [],
      },
      reason: `Increased tiny text (${currentPx ?? '<12'}px) to readable ${targetPx}px.`,
      description: `Scale small text to ${targetPx}px`,
      approved: true,
    };
  },

  verifyRepair(element: Element, _plan: RepairPlanItem, context: InspectionContext) {
    const win = context.document.defaultView;
    const htmlEl = element as HTMLElement;
    // Verify against fresh computed fontSize so !important page overrides are detected
    const computedSize =
      win && typeof win.getComputedStyle === 'function'
        ? win.getComputedStyle(element).fontSize
        : '';
    const rawSize = computedSize || htmlEl.style.fontSize;
    const parsed = Number.parseFloat(rawSize);
    const passed = !Number.isNaN(parsed) && parsed >= MIN_READABLE_PX;
    return {
      passed,
      reason: passed
        ? `Text size verified at ${parsed}px.`
        : `Text size (${rawSize}) remains below ${MIN_READABLE_PX}px.`,
    };
  },
};
