import type { AccessibilityRule } from '@accessify/core';
import { emptyButtonRule } from './emptyButtonRule.js';
import { headingHierarchyRule } from './headingHierarchyRule.js';
import { inadequateTextSizeRule } from './inadequateTextSizeRule.js';
import { lowContrastRule } from './lowContrastRule.js';
import { missingDocumentLangRule } from './missingDocumentLangRule.js';
import { missingFocusIndicatorRule } from './missingFocusIndicatorRule.js';
import { missingFormLabelRule } from './missingFormLabelRule.js';
import { missingImageAltRule } from './missingImageAltRule.js';
import { reducedMotionRule } from './reducedMotionRule.js';
import { targetSizeMinimumRule } from './targetSizeMinimumRule.js';
import { unclearInteractiveElementRule } from './unclearInteractiveElementRule.js';

export const DEFAULT_ACCESSIBILITY_RULES: readonly AccessibilityRule[] = [
  missingImageAltRule,
  emptyButtonRule,
  missingFormLabelRule,
  lowContrastRule,
  missingFocusIndicatorRule,
  inadequateTextSizeRule,
  missingDocumentLangRule,
  headingHierarchyRule,
  unclearInteractiveElementRule,
  reducedMotionRule,
  targetSizeMinimumRule,
];

export {
  missingImageAltRule,
  emptyButtonRule,
  missingFormLabelRule,
  lowContrastRule,
  missingFocusIndicatorRule,
  inadequateTextSizeRule,
  missingDocumentLangRule,
  headingHierarchyRule,
  unclearInteractiveElementRule,
  reducedMotionRule,
  targetSizeMinimumRule,
};
