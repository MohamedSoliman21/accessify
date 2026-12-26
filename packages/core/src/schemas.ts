import { z } from 'zod';
import { REPAIR_RULE_IDS, SCHEMA_VERSION } from './constants.js';

export const FontFamilyOptionSchema = z.enum([
  'default',
  'system-sans',
  'atkinson',
  'lexend',
  'verdana',
  'georgia',
  'opendyslexic',
]);
export type FontFamilyOption = z.infer<typeof FontFamilyOptionSchema>;

export const ThemeModeSchema = z.enum([
  'default',
  'high-contrast',
  'dark',
  'light',
  'sepia',
  'warm-dark',
  'system',
]);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const ColorVisionFilterSchema = z.enum(['none', 'protanopia', 'deuteranopia', 'tritanopia']);
export type ColorVisionFilter = z.infer<typeof ColorVisionFilterSchema>;

export const VisualSettingsSchema = z.object({
  fontSizeScale: z.number().min(80).max(200),
  fontFamily: FontFamilyOptionSchema,
  lineHeight: z.number().min(1.0).max(2.4),
  letterSpacing: z.number().min(0).max(0.25),
  wordSpacing: z.number().min(0).max(0.5),
  paragraphSpacingEm: z.number().min(0).max(2.5).default(0),
  forceLeftAlign: z.boolean().default(false),
  theme: ThemeModeSchema,
  grayscale: z.number().min(0).max(100),
  colorFilter: ColorVisionFilterSchema,
  highlightLinks: z.boolean(),
  highlightButtons: z.boolean(),
  focusIndicators: z.boolean(),
  largerCursor: z.boolean(),
  readingWidthCh: z.number().min(0).max(100),
  simplifyBackground: z.boolean(),
});
export type VisualSettings = z.infer<typeof VisualSettingsSchema>;

export const ReadingRulerModeSchema = z.enum(['highlight', 'mask']);
export type ReadingRulerMode = z.infer<typeof ReadingRulerModeSchema>;

export const ReadingSettingsSchema = z.object({
  ttsEnabled: z.boolean(),
  ttsClickToRead: z.boolean().default(false),
  speechRate: z.number().min(0.5).max(2.5),
  voiceURI: z.string().max(200),
  highlightSentence: z.boolean(),
  highlightParagraph: z.boolean(),
  readingRuler: z.boolean(),
  readingRulerMode: ReadingRulerModeSchema.default('highlight'),
  readingRulerHeight: z.number().min(24).max(120),
  readingRulerOpacity: z.number().min(0.1).max(0.6),
  readingMode: z.boolean(),
  readingProgress: z.boolean(),
  textWidthCh: z.number().min(50).max(95),
  readableTypography: z.boolean(),
});
export type ReadingSettings = z.infer<typeof ReadingSettingsSchema>;

export const KeyboardShortcutsConfigSchema = z.object({
  jumpToMain: z.string().min(1).max(32).default('Alt+Shift+M'),
  nextHeading: z.string().min(1).max(32).default('Alt+Shift+H'),
  nextLandmark: z.string().min(1).max(32).default('Alt+Shift+L'),
  quickJumpDialog: z.string().min(1).max(32).default('Alt+Shift+J'),
});
export type KeyboardShortcutsConfig = z.infer<typeof KeyboardShortcutsConfigSchema>;

export const KeyboardSettingsSchema = z.object({
  enhancedFocus: z.boolean(),
  focusNotObscured: z.boolean().default(true),
  keyboardAssistance: z.boolean(),
  skipToMain: z.boolean(),
  highlightFocusable: z.boolean(),
  shortcutsEnabled: z.boolean(),
  customShortcuts: KeyboardShortcutsConfigSchema.default({
    jumpToMain: 'Alt+Shift+M',
    nextHeading: 'Alt+Shift+H',
    nextLandmark: 'Alt+Shift+L',
    quickJumpDialog: 'Alt+Shift+J',
  }),
  improvePoorStructure: z.boolean(),
});
export type KeyboardSettings = z.infer<typeof KeyboardSettingsSchema>;

export const AnnouncementVerbositySchema = z.enum(['minimal', 'standard', 'detailed']);
export type AnnouncementVerbosity = z.infer<typeof AnnouncementVerbositySchema>;

export const ScreenReaderSettingsSchema = z.object({
  detectMissingAlt: z.boolean(),
  detectEmptyButtons: z.boolean(),
  detectUnlabeledControls: z.boolean(),
  detectHeadingIssues: z.boolean(),
  detectMissingLang: z.boolean(),
  detectMissingLandmarks: z.boolean(),
  detectAriaIssues: z.boolean(),
  liveAnnouncements: z.boolean(),
  announcementVerbosity: AnnouncementVerbositySchema.default('standard'),
  accessibleNameInspector: z.boolean().default(false),
  safeAriaEnhancements: z.boolean(),
});
export type ScreenReaderSettings = z.infer<typeof ScreenReaderSettingsSchema>;

export const CognitiveSettingsSchema = z.object({
  simplifiedReading: z.boolean(),
  reduceDistractions: z.boolean(),
  reduceAnimations: z.boolean(),
  hideDecorativeElements: z.boolean(),
  highlightImportantContent: z.boolean(),
  readingFocusMode: z.boolean(),
  breakLongText: z.boolean(),
  terminologyHelper: z.boolean(),
});
export type CognitiveSettings = z.infer<typeof CognitiveSettingsSchema>;

export const MotorSettingsSchema = z.object({
  largerTargets: z.boolean(),
  targetMinSize: z.number().min(36).max(64),
  increasedSpacing: z.boolean(),
  clickTargetHighlight: z.boolean(),
  dwellClickEnabled: z.boolean(),
  dwellClickDelayMs: z.number().min(400).max(2500),
  pointerAssistance: z.boolean(),
  extendedTimingHints: z.boolean(),
});
export type MotorSettings = z.infer<typeof MotorSettingsSchema>;

export const RepairRuleIdSchema = z.enum(REPAIR_RULE_IDS);
export type RepairRuleId = z.infer<typeof RepairRuleIdSchema>;

export const RepairCategorySchema = z.enum(['automatic', 'assisted', 'manual']);
export type RepairCategory = z.infer<typeof RepairCategorySchema>;

export const RepairStatusSchema = z.enum([
  'pending',
  'applied',
  'verified',
  'rolled_back',
  'failed',
  'skipped',
]);
export type RepairStatus = z.infer<typeof RepairStatusSchema>;

export const EnabledRulesMapSchema = z.object({
  'missing-image-alt': z.boolean(),
  'empty-button': z.boolean(),
  'missing-form-label': z.boolean(),
  'low-contrast': z.boolean(),
  'missing-focus-indicator': z.boolean(),
  'inadequate-text-size': z.boolean(),
  'missing-document-lang': z.boolean(),
  'heading-hierarchy': z.boolean(),
  'unclear-interactive-element': z.boolean(),
  'reduced-motion': z.boolean(),
  'target-size-minimum': z.boolean().default(true),
});
export type EnabledRulesMap = z.infer<typeof EnabledRulesMapSchema>;

export const RepairSettingsSchema = z.object({
  enabled: z.boolean(),
  autoApplySafeRepairs: z.boolean(),
  showAssistedSuggestions: z.boolean(),
  minConfidence: z.number().min(0.5).max(1.0),
  enabledRules: EnabledRulesMapSchema,
});
export type RepairSettings = z.infer<typeof RepairSettingsSchema>;

export const ToolbarPositionSchema = z.enum([
  'bottom-right',
  'bottom-left',
  'top-right',
  'top-left',
]);
export type ToolbarPosition = z.infer<typeof ToolbarPositionSchema>;

export const ToolbarSettingsSchema = z.object({
  visible: z.boolean(),
  position: ToolbarPositionSchema,
  minimized: z.boolean(),
});
export type ToolbarSettings = z.infer<typeof ToolbarSettingsSchema>;

export const PrivacySettingsSchema = z.object({
  storeReportsLocally: z.boolean(),
  maxStoredReports: z.number().int().min(1).max(50),
  originOnlyPreferences: z.literal(true),
});
export type PrivacySettings = z.infer<typeof PrivacySettingsSchema>;

export const AccessifySettingsSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  enabled: z.boolean(),
  activeProfileId: z.string().min(1).max(64),
  visual: VisualSettingsSchema,
  reading: ReadingSettingsSchema,
  keyboard: KeyboardSettingsSchema,
  screenReader: ScreenReaderSettingsSchema,
  cognitive: CognitiveSettingsSchema,
  motor: MotorSettingsSchema,
  repairs: RepairSettingsSchema,
  toolbar: ToolbarSettingsSchema,
  privacy: PrivacySettingsSchema,
});
export type AccessifySettings = z.infer<typeof AccessifySettingsSchema>;

export const SettingsPatchSchema = z.object({
  visual: VisualSettingsSchema.partial().optional(),
  reading: ReadingSettingsSchema.partial().optional(),
  keyboard: KeyboardSettingsSchema.partial()
    .extend({
      customShortcuts: KeyboardShortcutsConfigSchema.partial().optional(),
    })
    .optional(),
  screenReader: ScreenReaderSettingsSchema.partial().optional(),
  cognitive: CognitiveSettingsSchema.partial().optional(),
  motor: MotorSettingsSchema.partial().optional(),
  repairs: RepairSettingsSchema.partial()
    .extend({
      enabledRules: EnabledRulesMapSchema.partial().optional(),
    })
    .optional(),
  toolbar: ToolbarSettingsSchema.partial().optional(),
  privacy: PrivacySettingsSchema.pick({
    storeReportsLocally: true,
    maxStoredReports: true,
  })
    .partial()
    .optional(),
});
export type SettingsPatch = z.infer<typeof SettingsPatchSchema>;

export const AccessibilityProfileSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(80),
  description: z.string().min(1).max(300),
  isBuiltIn: z.boolean(),
  icon: z.string().min(1).max(40),
  settings: SettingsPatchSchema,
});
export type AccessibilityProfile = z.infer<typeof AccessibilityProfileSchema>;

export const OriginStringSchema = z
  .string()
  .min(1)
  .max(255)
  .refine(
    (val) => {
      if (val === 'file://local') return true;
      try {
        const parsed = new URL(val);
        return (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.origin === val
        );
      } catch {
        return false;
      }
    },
    { message: 'Origin must be a valid http(s) origin without path, query, or hash' }
  );

export const WebsitePreferenceSchema = z.object({
  origin: OriginStringSchema,
  enabled: z.boolean(),
  profileId: z.string().min(1).max(64).optional(),
  overrides: SettingsPatchSchema.optional(),
  disabledRules: z.array(RepairRuleIdSchema).default([]),
  updatedAt: z.iso.datetime(),
});
export type WebsitePreference = z.infer<typeof WebsitePreferenceSchema>;

export const IssueSeveritySchema = z.enum(['critical', 'serious', 'moderate', 'minor']);
export type IssueSeverity = z.infer<typeof IssueSeveritySchema>;

export const WcagLevelSchema = z.enum(['A', 'AA', 'AAA', 'best-practice']);
export type WcagLevel = z.infer<typeof WcagLevelSchema>;

export const IssueCategorySchema = z.enum([
  'visual',
  'contrast',
  'images',
  'forms',
  'keyboard',
  'aria',
  'headings',
  'landmarks',
  'language',
  'motion',
  'motor',
  'semantics',
]);
export type IssueCategory = z.infer<typeof IssueCategorySchema>;

export const AccessibilityIssueSchema = z.object({
  id: z.string().min(1),
  ruleId: z.string().min(1),
  wcagCriteria: z.array(z.string()),
  wcagLevel: WcagLevelSchema,
  severity: IssueSeveritySchema,
  category: IssueCategorySchema,
  title: z.string().min(1),
  description: z.string().min(1),
  recommendation: z.string().min(1),
  selector: z.string(),
  htmlSnippet: z.string().max(400),
  repairability: RepairCategorySchema,
  source: z.enum(['axe-core', 'custom']),
  manualVerificationRequired: z.boolean(),
  repaired: z.boolean().default(false),
});
export type AccessibilityIssue = z.infer<typeof AccessibilityIssueSchema>;

export const ManualCheckItemSchema = z.object({
  id: z.string(),
  wcagCriterion: z.string(),
  title: z.string(),
  guidance: z.string(),
});
export type ManualCheckItem = z.infer<typeof ManualCheckItemSchema>;

export const InspectionLimitationsSchema = z.object({
  closedShadowRootsDetected: z.number().int().min(0),
  crossOriginFramesDetected: z.number().int().min(0),
  notes: z.array(z.string()),
});
export type InspectionLimitations = z.infer<typeof InspectionLimitationsSchema>;

export const AccessibilityReportSchema = z.object({
  id: z.string().min(1),
  origin: OriginStringSchema,
  pageTitle: z.string().max(200),
  timestamp: z.iso.datetime(),
  durationMs: z.number().min(0),
  totalIssues: z.number().int().min(0),
  issuesBySeverity: z.object({
    critical: z.number().int().min(0),
    serious: z.number().int().min(0),
    moderate: z.number().int().min(0),
    minor: z.number().int().min(0),
  }),
  issues: z.array(AccessibilityIssueSchema),
  needsReviewCount: z.number().int().min(0).default(0),
  needsReviewIssues: z.array(AccessibilityIssueSchema).default([]),
  passedChecksCount: z.number().int().min(0).default(0),
  fixedCount: z.number().int().min(0),
  unresolvedCount: z.number().int().min(0),
  manualVerificationItems: z.array(ManualCheckItemSchema),
  limitations: InspectionLimitationsSchema,
  disclaimer: z.string().min(1),
});
export type AccessibilityReport = z.infer<typeof AccessibilityReportSchema>;

export const RepairStateSnapshotSchema = z.object({
  attributes: z.record(z.string(), z.string().nullable()),
  styles: z.record(z.string(), z.string()),
  classes: z.array(z.string()),
});
export type RepairStateSnapshot = z.infer<typeof RepairStateSnapshotSchema>;

export const RepairRecordSchema = z.object({
  id: z.string().min(1),
  ruleId: RepairRuleIdSchema,
  targetSelector: z.string(),
  originalState: RepairStateSnapshotSchema,
  appliedState: RepairStateSnapshotSchema,
  confidence: z.number().min(0).max(1),
  category: RepairCategorySchema,
  status: RepairStatusSchema,
  ownerToken: z.string().min(1),
  timestamp: z.iso.datetime(),
  reason: z.string(),
  description: z.string(),
});
export type RepairRecord = z.infer<typeof RepairRecordSchema>;

export const RepairResultSchema = z.object({
  totalDetected: z.number().int().min(0),
  appliedCount: z.number().int().min(0),
  verifiedCount: z.number().int().min(0),
  assistedCount: z.number().int().min(0),
  manualCount: z.number().int().min(0),
  rolledBackCount: z.number().int().min(0),
  failedCount: z.number().int().min(0),
  records: z.array(RepairRecordSchema),
  durationMs: z.number().min(0),
});
export type RepairResult = z.infer<typeof RepairResultSchema>;

export const TtsPlaybackStateSchema = z.object({
  supported: z.boolean(),
  status: z.enum(['idle', 'playing', 'paused', 'unsupported', 'error']),
  progressPercent: z.number().min(0).max(100),
  currentSentence: z.string().max(300),
  errorMessage: z.string().optional(),
});
export type TtsPlaybackState = z.infer<typeof TtsPlaybackStateSchema>;

export const PageRuntimeStatusSchema = z.object({
  origin: z.string(),
  inspectable: z.boolean(),
  enabled: z.boolean(),
  siteDisabled: z.boolean(),
  activeProfileId: z.string(),
  appliedRepairsCount: z.number().int().min(0),
  assistedSuggestionsCount: z.number().int().min(0),
  lastScanReport: AccessibilityReportSchema.nullable(),
  ttsState: TtsPlaybackStateSchema,
  readingModeActive: z.boolean(),
  toolbarVisible: z.boolean(),
});
export type PageRuntimeStatus = z.infer<typeof PageRuntimeStatusSchema>;

export const OptionsSectionIdSchema = z.enum([
  'overview',
  'visual',
  'reading',
  'keyboard',
  'screen-reader',
  'cognitive',
  'motor',
  'repairs',
  'reports',
  'profiles',
  'exceptions',
  'privacy',
]);
export type OptionsSectionId = z.infer<typeof OptionsSectionIdSchema>;

export const SupportedLocaleSchema = z.enum(['en', 'de', 'es', 'fr', 'ar', 'zh', 'ja', 'ko', 'hi']);
export type SupportedLocaleCode = z.infer<typeof SupportedLocaleSchema>;

export const ExtensionMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('GET_SETTINGS') }),
  z.object({
    type: z.literal('UPDATE_SETTINGS'),
    payload: z.object({
      settings: AccessifySettingsSchema,
    }),
  }),
  z.object({
    type: z.literal('PATCH_SETTINGS'),
    payload: z.object({
      patch: SettingsPatchSchema,
      enabled: z.boolean().optional(),
      activeProfileId: z.string().min(1).max(64).optional(),
    }),
  }),
  z.object({
    type: z.literal('APPLY_PROFILE'),
    payload: z.object({
      profileId: z.string().min(1).max(64),
      origin: OriginStringSchema.optional(),
    }),
  }),
  z.object({
    type: z.literal('GET_PAGE_STATUS'),
    payload: z.object({ tabId: z.number().int().optional() }).optional(),
  }),
  z.object({
    type: z.literal('RUN_SCAN'),
    payload: z.object({ tabId: z.number().int().optional() }).optional(),
  }),
  z.object({
    type: z.literal('SAVE_SCAN_REPORT'),
    payload: z.object({
      report: AccessibilityReportSchema,
    }),
  }),
  z.object({
    type: z.literal('RUN_REPAIRS'),
    payload: z.object({ tabId: z.number().int().optional() }).optional(),
  }),
  z.object({
    type: z.literal('APPROVE_ASSISTED_REPAIR'),
    payload: z.object({
      repairId: z.string().min(1).max(128),
      tabId: z.number().int().optional(),
    }),
  }),
  z.object({
    type: z.literal('ROLLBACK_REPAIR'),
    payload: z.object({
      repairId: z.string().min(1).max(128),
      tabId: z.number().int().optional(),
    }),
  }),
  z.object({
    type: z.literal('RESET_PAGE_MODIFICATIONS'),
    payload: z.object({ tabId: z.number().int().optional() }).optional(),
  }),
  z.object({
    type: z.literal('TOGGLE_SITE_ENABLED'),
    payload: z.object({
      origin: OriginStringSchema,
      enabled: z.boolean(),
    }),
  }),
  z.object({
    type: z.literal('TOGGLE_TOOLBAR'),
    payload: z
      .object({
        visible: z.boolean().optional(),
        tabId: z.number().int().optional(),
      })
      .optional(),
  }),
  z.object({
    type: z.literal('TTS_CONTROL'),
    payload: z.object({
      action: z.enum(['read-page', 'read-selection', 'pause', 'resume', 'stop']),
      tabId: z.number().int().optional(),
    }),
  }),
  z.object({
    type: z.literal('TOGGLE_READING_MODE'),
    payload: z
      .object({
        enabled: z.boolean().optional(),
        tabId: z.number().int().optional(),
      })
      .optional(),
  }),
  z.object({
    type: z.literal('GET_REPAIR_RECORDS'),
    payload: z.object({ tabId: z.number().int().optional() }).optional(),
  }),
  z.object({
    type: z.literal('OPEN_OPTIONS_PAGE'),
    payload: z.object({ section: OptionsSectionIdSchema.optional() }).optional(),
  }),
  z.object({
    type: z.literal('GET_LOCALE_MESSAGES'),
    payload: z.object({ locale: SupportedLocaleSchema }),
  }),
  z.object({
    type: z.literal('HIGHLIGHT_ELEMENT'),
    payload: z.object({
      selector: z.string().min(1).max(512),
      origin: OriginStringSchema.optional(),
      tabId: z.number().int().optional(),
    }),
  }),
  z.object({
    type: z.literal('OPEN_QUICK_JUMP_DIALOG'),
    payload: z.object({ tabId: z.number().int().optional() }).optional(),
  }),
  z.object({
    type: z.literal('SETTINGS_UPDATED_BROADCAST'),
    payload: z.object({
      settings: AccessifySettingsSchema,
      websitePreference: WebsitePreferenceSchema.nullable(),
    }),
  }),
]);
export type ExtensionMessage = z.infer<typeof ExtensionMessageSchema>;

export interface MessageResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export const MessageResponseSchema = z.object({
  ok: z.boolean(),
  data: z.unknown().optional(),
  error: z.string().optional(),
});
