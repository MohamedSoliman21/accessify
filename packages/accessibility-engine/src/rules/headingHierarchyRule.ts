import {
  buildCssSelector,
  generateId,
  type AccessibilityRule,
  type DetectionResult,
  type InspectionContext,
  type RepairPlanItem,
} from '@accessify/core';
import { isCachedHiddenFromAT, selectTargetElements } from './helpers.js';

function getEffectiveHeadingLevel(heading: Element): number {
  const ariaLevel = Number.parseInt(heading.getAttribute('aria-level') ?? '', 10);
  if (!Number.isNaN(ariaLevel) && ariaLevel >= 1 && ariaLevel <= 6) {
    return ariaLevel;
  }
  const tag = heading.tagName.toLowerCase();
  if (/^h[1-6]$/.test(tag)) {
    return Number(tag.slice(1));
  }
  return 2;
}

export const headingHierarchyRule: AccessibilityRule = {
  id: 'heading-hierarchy',
  name: 'Heading Hierarchy Detection',
  description:
    'Detects missing primary <h1> headings and skipped heading levels. Never destructively replaces HTML heading tags.',
  category: 'headings',
  wcagCriteria: ['1.3.1', '2.4.6'],
  wcagLevel: 'AA',
  defaultRepairCategory: 'manual',

  detect(context: InspectionContext): DetectionResult[] {
    const headings = (
      context.buckets?.headings ??
      selectTargetElements(context, 'h1, h2, h3, h4, h5, h6, [role="heading"]')
    ).filter((h) => !isCachedHiddenFromAT(h, context));
    if (headings.length === 0) return [];

    const results: DetectionResult[] = [];
    const hasH1 = headings.some((h) => getEffectiveHeadingLevel(h) === 1);

    // Only report missing h1 during full-root pass so incremental fragments don't false-positive
    if (!hasH1 && (!context.elements || context.elements.length === 0)) {
      const first = headings[0]!;
      results.push({
        ruleId: 'heading-hierarchy',
        element: first,
        selector: buildCssSelector(first),
        severity: 'moderate',
        category: 'headings',
        wcagCriteria: ['1.3.1', '2.4.6'],
        wcagLevel: 'AA',
        description: 'Document contains headings but lacks a primary <h1> heading.',
        recommendation:
          'Update page markup to include a single descriptive <h1> representing the main content title.',
        suggestedCategory: 'manual',
        confidence: 0.85,
        metadata: { issueKind: 'missing-h1' },
      });
    }

    let previousLevel = 0;
    for (const heading of headings) {
      const level = getEffectiveHeadingLevel(heading);
      if (previousLevel > 0 && level > previousLevel + 1) {
        const expectedLevel = previousLevel + 1;
        results.push({
          ruleId: 'heading-hierarchy',
          element: heading,
          selector: buildCssSelector(heading),
          severity: 'minor',
          category: 'headings',
          wcagCriteria: ['1.3.1'],
          wcagLevel: 'AA',
          description: `Heading level skips from <h${previousLevel}> to <h${level}>.`,
          recommendation: `Use sequential heading levels (<h${expectedLevel}> after <h${previousLevel}>) in source HTML.`,
          suggestedCategory: 'assisted',
          confidence: 0.78,
          metadata: {
            issueKind: 'skipped-level',
            previousLevel,
            actualLevel: level,
            expectedLevel,
          },
        });
      }
      previousLevel = level;
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem {
    const issueKind = detection.metadata?.issueKind as string | undefined;
    const expectedLevel = detection.metadata?.expectedLevel as number | undefined;

    if (issueKind === 'skipped-level' && expectedLevel) {
      return {
        id: generateId('rep'),
        ruleId: 'heading-hierarchy',
        detection,
        category: 'assisted',
        confidence: 0.78,
        proposedState: {
          attributes: {
            role: 'heading',
            'aria-level': String(expectedLevel),
          },
          styles: {},
          classes: [],
        },
        reason:
          'Non-destructively adjusts assistive-technology heading level via aria-level without altering HTML tags.',
        description: `Set aria-level="${expectedLevel}" on skipped heading (assisted)`,
        approved: false,
      };
    }

    return {
      id: generateId('rep'),
      ruleId: 'heading-hierarchy',
      detection,
      category: 'manual',
      confidence: 0.85,
      proposedState: { attributes: {}, styles: {}, classes: [] },
      reason:
        'Missing <h1> requires developer structural revision rather than automatic DOM mutation.',
      description: 'Manual heading structure fix recommended',
      approved: false,
    };
  },

  verifyRepair(element: Element, plan: RepairPlanItem) {
    const expected = plan.proposedState.attributes['aria-level'];
    if (!expected) {
      return { passed: true, reason: 'Manual guidance item recorded.' };
    }
    const ok = element.getAttribute('aria-level') === expected;
    return {
      passed: ok,
      reason: ok
        ? `Heading aria-level="${expected}" verified.`
        : 'Heading aria-level attribute was not preserved.',
    };
  },
};
