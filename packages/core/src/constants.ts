export const SCHEMA_VERSION = 1 as const;

export const ACCESSIFY_ROOT_ATTR = 'data-accessify-root';
export const ACCESSIFY_STYLE_ATTR = 'data-accessify-style';
export const ACCESSIFY_REPAIR_ATTR = 'data-accessify-repair';
export const ACCESSIFY_OWNED_ATTR = 'data-accessify-owned';

export const STORAGE_KEYS = {
  settings: 'accessify_settings_v1',
  customProfiles: 'accessify_custom_profiles_v1',
  websitePreferences: 'accessify_website_preferences_v1',
  reports: 'accessify_reports_v1',
  onboardingCompleted: 'accessify_onboarding_completed_v1',
  locale: 'accessify_locale_v1',
} as const;

export const BUILT_IN_PROFILE_IDS = [
  'general',
  'low-vision',
  'reading',
  'dyslexia-friendly',
  'focus',
  'motor-support',
  'custom',
] as const;

export const REPAIR_RULE_IDS = [
  'missing-image-alt',
  'empty-button',
  'missing-form-label',
  'low-contrast',
  'missing-focus-indicator',
  'inadequate-text-size',
  'missing-document-lang',
  'heading-hierarchy',
  'unclear-interactive-element',
  'reduced-motion',
  'target-size-minimum',
] as const;

export const SENSITIVE_EXCLUSION_SELECTORS = [
  `[${ACCESSIFY_ROOT_ATTR}]`,
  'code',
  'pre',
  'kbd',
  'samp',
  'var',
  'math',
  '.katex',
  '.MathJax',
  '.mjx-container',
  '.monaco-editor',
  '.CodeMirror',
  '.cm-editor',
  '.ace_editor',
  '.prism-code',
  'canvas',
  'svg',
  'video',
  'audio',
  '[contenteditable="true"]',
  '[contenteditable=""]',
] as const;

export const SENSITIVE_EXCLUSION_SELECTOR = SENSITIVE_EXCLUSION_SELECTORS.join(', ');

export const AUTOMATED_SCAN_DISCLAIMER =
  'Automated checks detect common accessibility barriers aligned with WCAG 2.2 criteria, ' +
  'but cannot verify all human usability requirements and do NOT constitute official WCAG compliance certification. ' +
  'Manual keyboard, screen-reader, and cognitive reviews remain essential.';

export const KEY_COMMANDS = {
  toggleToolbar: 'toggle-toolbar',
  toggleExtension: 'toggle-extension',
  runScan: 'run-scan',
  toggleTts: 'toggle-tts',
} as const;
