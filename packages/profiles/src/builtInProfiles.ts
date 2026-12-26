import type { AccessibilityProfile } from '@accessify/core';

/**
 * Built-in accessibility profiles.
 * Profiles are configurable presets designed for everyday usability preferences
 * and are NOT medical diagnoses or prescriptions.
 */
export const BUILT_IN_PROFILES: readonly AccessibilityProfile[] = [
  {
    id: 'general',
    name: 'General',
    description:
      'Balanced everyday preset with visible keyboard focus, skip links, and safe automatic accessibility repairs.',
    isBuiltIn: true,
    icon: 'sparkles',
    settings: {
      visual: {
        fontSizeScale: 100,
        fontFamily: 'default',
        lineHeight: 1.5,
        letterSpacing: 0,
        wordSpacing: 0,
        theme: 'default',
        grayscale: 0,
        colorFilter: 'none',
        highlightLinks: false,
        highlightButtons: false,
        focusIndicators: true,
        largerCursor: false,
        readingWidthCh: 0,
        simplifyBackground: false,
      },
      reading: {
        readingRuler: false,
        readingProgress: false,
        readingMode: false,
      },
      keyboard: {
        enhancedFocus: true,
        skipToMain: true,
        keyboardAssistance: true,
        highlightFocusable: false,
      },
      cognitive: {
        reduceDistractions: false,
        reduceAnimations: false,
        highlightImportantContent: false,
        readingFocusMode: false,
        breakLongText: false,
      },
      motor: {
        largerTargets: false,
        increasedSpacing: false,
        clickTargetHighlight: false,
        dwellClickEnabled: false,
      },
    },
  },
  {
    id: 'low-vision',
    name: 'Low Vision',
    description:
      'Larger typography, high contrast palette, highlighted links and buttons, stronger focus rings, and a larger pointer.',
    isBuiltIn: true,
    icon: 'eye',
    settings: {
      visual: {
        fontSizeScale: 130,
        fontFamily: 'atkinson',
        lineHeight: 1.75,
        letterSpacing: 0.04,
        wordSpacing: 0.08,
        theme: 'high-contrast',
        highlightLinks: true,
        highlightButtons: true,
        focusIndicators: true,
        largerCursor: true,
        simplifyBackground: true,
      },
      keyboard: {
        enhancedFocus: true,
        skipToMain: true,
      },
      motor: {
        largerTargets: true,
        targetMinSize: 48,
      },
    },
  },
  {
    id: 'reading',
    name: 'Reading',
    description:
      'Comfortable text scaling, generous line spacing, optimal line width, reading ruler, and reading progress indicator.',
    isBuiltIn: true,
    icon: 'book-open',
    settings: {
      visual: {
        fontSizeScale: 115,
        fontFamily: 'georgia',
        lineHeight: 1.8,
        letterSpacing: 0.02,
        wordSpacing: 0.05,
        readingWidthCh: 70,
        simplifyBackground: true,
      },
      reading: {
        readingRuler: true,
        readingProgress: true,
        readableTypography: true,
        textWidthCh: 70,
      },
      cognitive: {
        reduceAnimations: true,
        reduceDistractions: true,
      },
    },
  },
  {
    id: 'dyslexia-friendly',
    name: 'Dyslexia-Friendly',
    description:
      'Distinct character spacing, wider word and line spacing, dyslexia-friendly font stack, reading ruler, and calm surfaces.',
    isBuiltIn: true,
    icon: 'type',
    settings: {
      visual: {
        fontSizeScale: 115,
        fontFamily: 'opendyslexic',
        lineHeight: 1.85,
        letterSpacing: 0.08,
        wordSpacing: 0.16,
        readingWidthCh: 68,
        simplifyBackground: true,
        highlightLinks: true,
      },
      reading: {
        readingRuler: true,
        readingRulerHeight: 48,
        highlightSentence: true,
        highlightParagraph: true,
      },
      cognitive: {
        reduceAnimations: true,
        breakLongText: true,
        terminologyHelper: true,
      },
    },
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'Minimizes visual clutter, pauses animations, highlights primary content sections, and activates reading focus cues.',
    isBuiltIn: true,
    icon: 'target',
    settings: {
      visual: {
        simplifyBackground: true,
        readingWidthCh: 72,
      },
      reading: {
        readingRuler: true,
        readingProgress: true,
      },
      cognitive: {
        reduceDistractions: true,
        reduceAnimations: true,
        hideDecorativeElements: true,
        highlightImportantContent: true,
        readingFocusMode: true,
        breakLongText: true,
      },
    },
  },
  {
    id: 'motor-support',
    name: 'Motor Support',
    description:
      'Larger interactive targets, extra spacing between controls, click target highlights, and strong keyboard navigation.',
    isBuiltIn: true,
    icon: 'hand',
    settings: {
      visual: {
        highlightButtons: true,
        highlightLinks: true,
        focusIndicators: true,
        largerCursor: true,
      },
      keyboard: {
        enhancedFocus: true,
        keyboardAssistance: true,
        skipToMain: true,
        highlightFocusable: true,
        improvePoorStructure: true,
      },
      motor: {
        largerTargets: true,
        targetMinSize: 48,
        increasedSpacing: true,
        clickTargetHighlight: true,
        pointerAssistance: true,
        extendedTimingHints: true,
      },
    },
  },
  {
    id: 'custom',
    name: 'Custom',
    description:
      'Your personal workspace preset. Customize any combination of visual, reading, keyboard, cognitive, and motor settings.',
    isBuiltIn: true,
    icon: 'sliders',
    settings: {},
  },
];

export function getBuiltInProfiles(): AccessibilityProfile[] {
  return BUILT_IN_PROFILES.map((profile) => structuredClone(profile));
}

export function isBuiltInProfileId(profileId: string): boolean {
  return BUILT_IN_PROFILES.some((profile) => profile.id === profileId);
}
