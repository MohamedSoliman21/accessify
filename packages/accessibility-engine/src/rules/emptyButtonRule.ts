import {
  buildCssSelector,
  generateId,
  sanitizeText,
  type AccessibilityRule,
  type DetectionResult,
  type InspectionContext,
  type RepairPlanItem,
} from '@accessify/core';
import { computeAccessibleName } from '@accessify/screen-reader-assistant';
import { humanizeIdentifier, isCachedHiddenFromAT, selectTargetElements } from './helpers.js';

const ICON_CLASS_LABELS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(?:icon-close|fa-times|fa-xmark|close-icon|btn-close)\b/i, label: 'Close' },
  { pattern: /\b(?:icon-search|fa-search|search-icon)\b/i, label: 'Search' },
  { pattern: /\b(?:icon-menu|fa-bars|hamburger|menu-icon)\b/i, label: 'Open menu' },
  { pattern: /\b(?:icon-next|fa-chevron-right|fa-arrow-right)\b/i, label: 'Next' },
  { pattern: /\b(?:icon-prev|icon-back|fa-chevron-left|fa-arrow-left)\b/i, label: 'Previous' },
  { pattern: /\b(?:icon-settings|fa-cog|fa-gear)\b/i, label: 'Settings' },
];

function inferSafeButtonLabel(button: Element): {
  label: string;
  category: 'automatic' | 'assisted';
  confidence: number;
  source: string;
} | null {
  const explicitHint =
    (button as HTMLElement).dataset?.tooltip?.trim() ||
    (button as HTMLElement).dataset?.label?.trim() ||
    (button as HTMLElement).dataset?.ariaLabel?.trim();
  if (explicitHint && explicitHint.length >= 2) {
    return {
      label: sanitizeText(explicitHint, 80),
      category: 'automatic',
      confidence: 0.9,
      source: 'explicit data-tooltip/data-label attribute',
    };
  }

  const classSignals = [
    button.getAttribute('class') ?? '',
    ...Array.from(button.querySelectorAll('i, span, svg')).map(
      (child) => child.getAttribute('class') ?? ''
    ),
  ].join(' ');

  for (const matcher of ICON_CLASS_LABELS) {
    if (matcher.pattern.test(classSignals)) {
      return {
        label: matcher.label,
        category: 'automatic',
        confidence: 0.86,
        source: `recognized icon class (${matcher.label})`,
      };
    }
  }

  const rawName = button.getAttribute('name');
  if (rawName) {
    const humanized = humanizeIdentifier(rawName);
    if (humanized) {
      return {
        label: humanized,
        category: 'assisted',
        confidence: 0.74,
        source: 'button name attribute',
      };
    }
  }

  return null;
}

export const emptyButtonRule: AccessibilityRule = {
  id: 'empty-button',
  name: 'Empty Button Accessible Name',
  description:
    'Detects buttons lacking an accessible name and only suggests or applies labels when clear contextual evidence exists.',
  category: 'aria',
  wcagCriteria: ['4.1.2', '1.1.1'],
  wcagLevel: 'A',
  defaultRepairCategory: 'assisted',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];
    const buttons =
      context.buckets?.buttons ?? selectTargetElements(context, 'button, [role="button"]');

    for (const button of buttons) {
      if (computeAccessibleName(button, context.document).length > 0) continue;
      if (isCachedHiddenFromAT(button, context)) continue;

      const inferred = inferSafeButtonLabel(button);
      results.push({
        ruleId: 'empty-button',
        element: button,
        selector: buildCssSelector(button),
        severity: 'critical',
        category: 'aria',
        wcagCriteria: ['4.1.2', '1.1.1'],
        wcagLevel: 'A',
        description: 'Button has no accessible name for screen-reader users.',
        recommendation: inferred
          ? `Add aria-label="${inferred.label}" or visible text inside this button.`
          : 'Add descriptive visible text or an aria-label attribute to this button.',
        suggestedCategory: inferred?.category ?? 'manual',
        confidence: inferred?.confidence ?? 0.35,
        metadata: inferred ? { ...inferred } : undefined,
      });
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem | null {
    const label = detection.metadata?.label as string | undefined;
    const source = detection.metadata?.source as string | undefined;

    if (!label) {
      return {
        id: generateId('rep'),
        ruleId: 'empty-button',
        detection,
        category: 'manual',
        confidence: detection.confidence,
        proposedState: { attributes: {}, styles: {}, classes: [] },
        reason: 'No unambiguous contextual hint available to infer button purpose safely.',
        description: 'Manual label required for unlabeled button',
        approved: false,
      };
    }

    return {
      id: generateId('rep'),
      ruleId: 'empty-button',
      detection,
      category: detection.suggestedCategory,
      confidence: detection.confidence,
      proposedState: {
        attributes: { 'aria-label': label },
        styles: {},
        classes: [],
      },
      reason: `Derived accessible name "${label}" from ${source ?? 'contextual metadata'}.`,
      description: `Add aria-label="${label}" to empty button`,
      approved: detection.suggestedCategory === 'automatic',
    };
  },

  verifyRepair(element: Element, _plan: RepairPlanItem, context: InspectionContext) {
    const name = computeAccessibleName(element, context.document);
    return {
      passed: name.length > 0,
      reason:
        name.length > 0
          ? `Button now exposes accessible name "${name}".`
          : 'Button still lacks an accessible name.',
    };
  },
};
