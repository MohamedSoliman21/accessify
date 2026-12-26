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

export const reducedMotionRule: AccessibilityRule = {
  id: 'reduced-motion',
  name: 'Reduced Motion Improvement',
  description:
    'Detects continuously animated elements or scrolling <marquee> nodes and pauses motion safely and reversibly without freezing active loading indicators.',
  category: 'motion',
  wcagCriteria: ['2.2.2', '2.3.3'],
  wcagLevel: 'A',
  defaultRepairCategory: 'automatic',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];

    const candidates =
      context.buckets?.animatedCandidates ??
      selectTargetElements(context, 'marquee, [style*="animation"], [data-animate="true"]');

    for (const el of candidates) {
      if (!isEligibleForStyleRepair(el, context) || isCachedHiddenFromAT(el, context)) continue;

      const isMarquee = el.tagName.toLowerCase() === 'marquee';
      const role = el.getAttribute('role')?.toLowerCase();
      // Preserve explicit accessibility progress/loading indicators unless user enabled global reduceAnimations
      if (
        !isMarquee &&
        !context.settings.cognitive.reduceAnimations &&
        (role === 'progressbar' || role === 'status' || el.getAttribute('aria-busy') === 'true')
      ) {
        continue;
      }

      const inline = (el.getAttribute('style') ?? '').toLowerCase();
      const computed = getCachedComputedStyle(el, context);

      const alreadyPaused =
        computed?.animationPlayState === 'paused' ||
        (el as HTMLElement).style?.animationPlayState === 'paused';
      if (alreadyPaused) continue;

      const isInfiniteAnimation =
        computed?.animationIterationCount === 'infinite' ||
        /animation[^;]*infinite/.test(inline) ||
        (el as HTMLElement).dataset?.animate === 'true';

      if (!isMarquee && !isInfiniteAnimation) continue;

      results.push({
        ruleId: 'reduced-motion',
        element: el,
        selector: buildCssSelector(el),
        severity: isMarquee ? 'serious' : 'moderate',
        category: 'motion',
        wcagCriteria: ['2.2.2', '2.3.3'],
        wcagLevel: 'A',
        description: isMarquee
          ? 'Continuously scrolling <marquee> causes uncontrollable motion.'
          : 'Element runs a continuous animation without honoring reduced motion.',
        recommendation:
          'Pause continuous animations when reduced motion is active and honor prefers-reduced-motion.',
        suggestedCategory: 'automatic',
        confidence: 0.91,
        metadata: { isMarquee },
      });
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem {
    return {
      id: generateId('rep'),
      ruleId: 'reduced-motion',
      detection,
      category: 'automatic',
      confidence: 0.91,
      proposedState: {
        attributes: { 'data-accessify-motion-paused': 'true' },
        styles: {
          'animation-play-state': 'paused',
          'animation-duration': '0.001ms',
        },
        classes: [],
      },
      reason: 'Element runs continuous motion that can be safely paused via reversible styles.',
      description: 'Pause continuous CSS animation',
      approved: true,
    };
  },

  verifyRepair(element: Element) {
    const htmlEl = element as HTMLElement;
    const ok = htmlEl.style.animationPlayState === 'paused';
    return {
      passed: ok,
      reason: ok
        ? 'Continuous motion successfully paused.'
        : 'Animation play state was not paused.',
    };
  },
};
