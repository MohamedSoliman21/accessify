import { SCHEMA_VERSION } from './constants.js';
import type { AccessifySettings, SettingsPatch } from './schemas.js';

export const DEFAULT_SETTINGS: AccessifySettings = {
  schemaVersion: SCHEMA_VERSION,
  enabled: true,
  activeProfileId: 'general',
  visual: {
    fontSizeScale: 100,
    fontFamily: 'default',
    lineHeight: 1.5,
    letterSpacing: 0,
    wordSpacing: 0,
    paragraphSpacingEm: 0,
    forceLeftAlign: false,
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
    ttsEnabled: true,
    ttsClickToRead: false,
    speechRate: 1.0,
    voiceURI: '',
    highlightSentence: true,
    highlightParagraph: true,
    readingRuler: false,
    readingRulerMode: 'highlight',
    readingRulerHeight: 44,
    readingRulerOpacity: 0.22,
    readingMode: false,
    readingProgress: false,
    textWidthCh: 70,
    readableTypography: true,
  },
  keyboard: {
    enhancedFocus: true,
    focusNotObscured: true,
    keyboardAssistance: true,
    skipToMain: true,
    highlightFocusable: false,
    shortcutsEnabled: true,
    customShortcuts: {
      jumpToMain: 'Alt+Shift+M',
      nextHeading: 'Alt+Shift+H',
      nextLandmark: 'Alt+Shift+L',
      quickJumpDialog: 'Alt+Shift+J',
    },
    improvePoorStructure: true,
  },
  screenReader: {
    detectMissingAlt: true,
    detectEmptyButtons: true,
    detectUnlabeledControls: true,
    detectHeadingIssues: true,
    detectMissingLang: true,
    detectMissingLandmarks: true,
    detectAriaIssues: true,
    liveAnnouncements: true,
    announcementVerbosity: 'standard',
    accessibleNameInspector: false,
    safeAriaEnhancements: true,
  },
  cognitive: {
    simplifiedReading: false,
    reduceDistractions: false,
    reduceAnimations: false,
    hideDecorativeElements: false,
    highlightImportantContent: false,
    readingFocusMode: false,
    breakLongText: false,
    terminologyHelper: false,
  },
  motor: {
    largerTargets: false,
    targetMinSize: 44,
    increasedSpacing: false,
    clickTargetHighlight: false,
    dwellClickEnabled: false,
    dwellClickDelayMs: 1000,
    pointerAssistance: false,
    extendedTimingHints: false,
  },
  repairs: {
    enabled: true,
    autoApplySafeRepairs: true,
    showAssistedSuggestions: true,
    minConfidence: 0.8,
    enabledRules: {
      'missing-image-alt': true,
      'empty-button': true,
      'missing-form-label': true,
      'low-contrast': true,
      'missing-focus-indicator': true,
      'inadequate-text-size': true,
      'missing-document-lang': true,
      'heading-hierarchy': true,
      'unclear-interactive-element': true,
      'reduced-motion': true,
      'target-size-minimum': true,
    },
  },
  toolbar: {
    visible: true,
    position: 'bottom-right',
    minimized: true,
  },
  privacy: {
    storeReportsLocally: true,
    maxStoredReports: 20,
    originOnlyPreferences: true,
  },
};

export function createDefaultSettings(): AccessifySettings {
  return structuredClone(DEFAULT_SETTINGS);
}

export function mergeSettings(base: AccessifySettings, patch?: SettingsPatch): AccessifySettings {
  if (!patch) {
    return structuredClone(base);
  }

  return {
    ...base,
    visual: { ...base.visual, ...patch.visual },
    reading: { ...base.reading, ...patch.reading },
    keyboard: {
      ...base.keyboard,
      ...patch.keyboard,
      customShortcuts: {
        ...base.keyboard.customShortcuts,
        ...patch.keyboard?.customShortcuts,
      },
    },
    screenReader: { ...base.screenReader, ...patch.screenReader },
    cognitive: { ...base.cognitive, ...patch.cognitive },
    motor: { ...base.motor, ...patch.motor },
    repairs: {
      ...base.repairs,
      ...patch.repairs,
      enabledRules: {
        ...base.repairs.enabledRules,
        ...patch.repairs?.enabledRules,
      },
    },
    toolbar: { ...base.toolbar, ...patch.toolbar },
    privacy: {
      ...base.privacy,
      ...patch.privacy,
      originOnlyPreferences: true,
    },
  };
}
