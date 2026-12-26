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

const FORM_CONTROL_SELECTOR =
  'input:not([type="hidden"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="image"]), select, textarea';

function inferSafeFieldLabel(control: Element): {
  label: string;
  category: 'automatic' | 'assisted';
  confidence: number;
  source: string;
} | null {
  const placeholder = control.getAttribute('placeholder')?.trim();
  if (placeholder && placeholder.length >= 2) {
    return {
      label: sanitizeText(placeholder, 80),
      category: 'automatic',
      confidence: 0.86,
      source: 'placeholder text',
    };
  }

  // Check immediate preceding sibling text label (e.g., <span>Email</span><input>)
  const prev = control.previousElementSibling;
  if (
    prev &&
    ['SPAN', 'DIV', 'P', 'STRONG', 'B'].includes(prev.tagName) &&
    prev.childElementCount === 0
  ) {
    let rawText = (prev.textContent ?? '').trim();
    while (rawText.endsWith(':') || rawText.endsWith('*')) {
      rawText = rawText.slice(0, -1);
    }
    const siblingText = rawText.trim();
    if (siblingText.length >= 2 && siblingText.length <= 60) {
      return {
        label: sanitizeText(siblingText, 80),
        category: 'automatic',
        confidence: 0.85,
        source: 'adjacent label text',
      };
    }
  }

  const nameAttr = control.getAttribute('name');
  if (nameAttr) {
    const humanized = humanizeIdentifier(nameAttr);
    if (humanized) {
      return {
        label: humanized,
        category: 'assisted',
        confidence: 0.74,
        source: 'field name attribute',
      };
    }
  }

  return null;
}

export const missingFormLabelRule: AccessibilityRule = {
  id: 'missing-form-label',
  name: 'Missing Form Control Label',
  description:
    'Detects unlabeled inputs, selects, and textareas. Conservatively applies aria-label only when clear placeholder or adjacent label text is present.',
  category: 'forms',
  wcagCriteria: ['1.3.1', '3.3.2', '4.1.2'],
  wcagLevel: 'A',
  defaultRepairCategory: 'automatic',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];
    const controls =
      context.buckets?.formControls ?? selectTargetElements(context, FORM_CONTROL_SELECTOR);

    for (const control of controls) {
      // Never override an existing accessible label
      if (computeAccessibleName(control, context.document).length > 0) continue;
      if (isCachedHiddenFromAT(control, context)) continue;

      const inferred = inferSafeFieldLabel(control);
      results.push({
        ruleId: 'missing-form-label',
        element: control,
        selector: buildCssSelector(control),
        severity: 'serious',
        category: 'forms',
        wcagCriteria: ['1.3.1', '3.3.2', '4.1.2'],
        wcagLevel: 'A',
        description: 'Form control has no associated accessible label.',
        recommendation: inferred
          ? `Associate a visible <label> (or aria-label="${inferred.label}") with this form control.`
          : 'Associate a visible <label for="..."> element with this form field.',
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
        ruleId: 'missing-form-label',
        detection,
        category: 'manual',
        confidence: detection.confidence,
        proposedState: { attributes: {}, styles: {}, classes: [] },
        reason:
          'Unable to safely infer label without placeholder, adjacent text, or descriptive name.',
        description: 'Manual form label required',
        approved: false,
      };
    }

    return {
      id: generateId('rep'),
      ruleId: 'missing-form-label',
      detection,
      category: detection.suggestedCategory,
      confidence: detection.confidence,
      proposedState: {
        attributes: { 'aria-label': label },
        styles: {},
        classes: [],
      },
      reason: `Added aria-label="${label}" based on ${source ?? 'control context'}.`,
      description: `Add aria-label="${label}" to unlabeled form control`,
      approved: detection.suggestedCategory === 'automatic',
    };
  },

  verifyRepair(element: Element, _plan: RepairPlanItem, context: InspectionContext) {
    const name = computeAccessibleName(element, context.document);
    return {
      passed: name.length > 0,
      reason:
        name.length > 0
          ? `Form control now has accessible label "${name}".`
          : 'Form control still has no accessible label.',
    };
  },
};
