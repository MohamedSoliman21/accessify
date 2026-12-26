import {
  buildCssSelector,
  findAccessibleForeground,
  generateId,
  getContrastRatio,
  meetsWcagContrast,
  parseColor,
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
  resolveEffectiveBackgroundColor,
  selectTargetElements,
} from './helpers.js';

const TEXT_ELEMENTS_SELECTOR =
  'p, span, a, button, label, li, td, th, h1, h2, h3, h4, h5, h6, small, strong, em, blockquote, figcaption';

function hasDirectReadableText(element: Element): boolean {
  for (const node of element.childNodes) {
    if (node.nodeType === 3 && (node.textContent?.trim().length ?? 0) >= 2) {
      return true;
    }
  }
  return false;
}

function isLargeText(fontSizePx: number, fontWeight: string): boolean {
  const numericWeight = fontWeight === 'bold' ? 700 : Number.parseInt(fontWeight, 10) || 400;
  return fontSizePx >= 24 || (fontSizePx >= 18.66 && numericWeight >= 700);
}

function evaluateContrastForElement(
  el: Element,
  context: InspectionContext
): DetectionResult | null {
  if (!hasPotentialCustomStyle(el, context)) return null;
  if (!hasDirectReadableText(el)) return null;
  if (!isEligibleForStyleRepair(el, context) || isCachedHiddenFromAT(el, context)) return null;

  const style = getCachedComputedStyle(el, context);
  if (!style) return null;
  const fg = parseColor(style.color);
  if (!fg) return null;

  const { color: bg, hasComplexBackground } = resolveEffectiveBackgroundColor(el, context);
  if (hasComplexBackground) return null;

  const fontSizePx = Number.parseFloat(style.fontSize) || 16;
  const large = isLargeText(fontSizePx, style.fontWeight);
  const minRatio = large ? 3.0 : 4.5;
  const currentRatio = getContrastRatio(fg, bg);

  if (meetsWcagContrast(currentRatio, 'AA', large)) return null;

  const suggestion = findAccessibleForeground(fg, bg, minRatio);
  return {
    ruleId: 'low-contrast',
    element: el,
    selector: buildCssSelector(el),
    severity: currentRatio < 2.5 ? 'serious' : 'moderate',
    category: 'contrast',
    wcagCriteria: ['1.4.3'],
    wcagLevel: 'AA',
    description: `Text contrast ratio is ${currentRatio}:1, below the WCAG 2.2 AA minimum of ${minRatio}:1.`,
    recommendation: suggestion
      ? `Adjust text color to ${suggestion.hex} (achieves ${suggestion.ratio}:1 contrast).`
      : 'Increase contrast between foreground text and background surface.',
    suggestedCategory: suggestion ? 'automatic' : 'manual',
    confidence: suggestion ? 0.9 : 0.4,
    metadata: {
      currentRatio,
      minRatio,
      suggestedHex: suggestion?.hex,
      suggestedRatio: suggestion?.ratio,
      isLargeText: large,
    },
  };
}

export const lowContrastRule: AccessibilityRule = {
  id: 'low-contrast',
  name: 'Low Text Color Contrast',
  description:
    'Detects readable text falling below WCAG 2.2 AA contrast ratios against solid backgrounds and adjusts foreground color minimally to restore legibility.',
  category: 'contrast',
  wcagCriteria: ['1.4.3'],
  wcagLevel: 'AA',
  defaultRepairCategory: 'automatic',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];
    const elements =
      context.buckets?.contrastText ?? selectTargetElements(context, TEXT_ELEMENTS_SELECTOR);

    for (const el of elements) {
      const result = evaluateContrastForElement(el, context);
      if (result) {
        results.push(result);
      }
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem | null {
    const suggestedHex = detection.metadata?.suggestedHex as string | undefined;
    const suggestedRatio = detection.metadata?.suggestedRatio as number | undefined;
    const currentRatio = detection.metadata?.currentRatio as number | undefined;

    if (!suggestedHex) {
      return {
        id: generateId('rep'),
        ruleId: 'low-contrast',
        detection,
        category: 'manual',
        confidence: detection.confidence,
        proposedState: { attributes: {}, styles: {}, classes: [] },
        reason: 'Could not compute a reliable solid-background foreground color fix.',
        description: 'Manual contrast review required',
        approved: false,
      };
    }

    return {
      id: generateId('rep'),
      ruleId: 'low-contrast',
      detection,
      category: 'automatic',
      confidence: 0.9,
      proposedState: {
        attributes: {},
        styles: { color: suggestedHex },
        classes: [],
      },
      reason: `Raised contrast from ${currentRatio}:1 to ${suggestedRatio}:1 using ${suggestedHex}.`,
      description: `Adjust text color to ${suggestedHex} (${suggestedRatio}:1 contrast)`,
      approved: true,
    };
  },

  verifyRepair(element: Element, plan: RepairPlanItem, context: InspectionContext) {
    const htmlEl = element as HTMLElement;
    const win = context.document.defaultView;
    // Always read fresh post-repair computed style so !important page overrides fail verification
    const freshComputedColor =
      win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(element).color : '';
    const appliedColor = parseColor(freshComputedColor || htmlEl.style.color || '');
    if (!appliedColor) {
      return { passed: false, reason: 'Unable to read updated foreground color.' };
    }
    const { color: bg } = resolveEffectiveBackgroundColor(element, context);
    const ratio = getContrastRatio(appliedColor, bg);
    const large = Boolean(plan.detection.metadata?.isLargeText);
    const passed = meetsWcagContrast(ratio, 'AA', large);
    return {
      passed,
      reason: passed
        ? `Verified post-repair contrast ratio of ${ratio}:1.`
        : `Post-repair contrast (${ratio}:1) still below threshold.`,
    };
  },
};
