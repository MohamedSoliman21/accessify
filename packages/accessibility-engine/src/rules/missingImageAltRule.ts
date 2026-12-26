import {
  buildCssSelector,
  generateId,
  type AccessibilityRule,
  type DetectionResult,
  type InspectionContext,
  type RepairPlanItem,
} from '@accessify/core';
import { isLikelyDecorativeImage } from '@accessify/screen-reader-assistant';
import { isCachedHiddenFromAT, selectTargetElements } from './helpers.js';

function buildMissingAltResult(img: HTMLImageElement): DetectionResult {
  const decorative = isLikelyDecorativeImage(img);
  return {
    ruleId: 'missing-image-alt',
    element: img,
    selector: buildCssSelector(img),
    severity: decorative ? 'moderate' : 'critical',
    category: 'images',
    wcagCriteria: ['1.1.1'],
    wcagLevel: 'A',
    description: decorative
      ? 'Decorative image lacks alt="", causing screen readers to announce noisy URLs.'
      : 'Content image is missing an alt text description.',
    recommendation: decorative
      ? 'Add alt="" to mark this decorative image cleanly for screen readers.'
      : 'Author a meaningful alt attribute describing the image content. Never rely on opaque filenames.',
    suggestedCategory: decorative ? 'automatic' : 'manual',
    confidence: decorative ? 0.9 : 0.4,
    metadata: { decorative },
  };
}

export const missingImageAltRule: AccessibilityRule = {
  id: 'missing-image-alt',
  name: 'Missing Image Alternative Text',
  description:
    'Detects images missing alt attributes. Automatically marks clearly decorative spacers/icons with alt="", and flags meaningful images for manual description without guessing from filenames.',
  category: 'images',
  wcagCriteria: ['1.1.1'],
  wcagLevel: 'A',
  defaultRepairCategory: 'manual',

  detect(context: InspectionContext): DetectionResult[] {
    const results: DetectionResult[] = [];
    const images = context.buckets?.images ?? selectTargetElements(context, 'img');

    for (const node of images) {
      const img = node as HTMLImageElement;
      if (isCachedHiddenFromAT(img, context)) continue;
      if (img.hasAttribute('alt')) continue;
      const role = img.getAttribute('role')?.toLowerCase();
      if (role === 'presentation' || role === 'none') continue;

      results.push(buildMissingAltResult(img));
    }

    return results;
  },

  planRepair(detection: DetectionResult): RepairPlanItem | null {
    const decorative = Boolean(detection.metadata?.decorative);
    if (!decorative) {
      return {
        id: generateId('rep'),
        ruleId: 'missing-image-alt',
        detection,
        category: 'manual',
        confidence: detection.confidence,
        proposedState: { attributes: {}, styles: {}, classes: [] },
        reason: 'Meaningful image requires human-authored alt text; filename inference is unsafe.',
        description: 'Manual alt text required for content image',
        approved: false,
      };
    }

    return {
      id: generateId('rep'),
      ruleId: 'missing-image-alt',
      detection,
      category: 'automatic',
      confidence: 0.9,
      proposedState: {
        attributes: { alt: '' },
        styles: {},
        classes: [],
      },
      reason: 'Image matches conservative decorative icon/spacer criteria inside labeled context.',
      description: 'Set alt="" on decorative image',
      approved: true,
    };
  },

  verifyRepair(element: Element): { passed: boolean; reason: string } {
    const ok = element.hasAttribute('alt') && element.getAttribute('alt') === '';
    return {
      passed: ok,
      reason: ok ? 'Decorative image now carries alt="".' : 'alt="" attribute was not preserved.',
    };
  },
};
