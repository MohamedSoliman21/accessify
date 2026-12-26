import React from 'react';
import type {
  AccessifySettings,
  AnnouncementVerbosity,
  ColorVisionFilter,
  FontFamilyOption,
  KeyboardShortcutsConfig,
  ReadingRulerMode,
  SettingsPatch,
  ThemeMode,
} from '@accessify/core';
import { detectShortcutConflict, formatKeyboardEventCombo } from '@accessify/keyboard-engine';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  Slider,
  Switch,
} from '../../../components/ui';
import { useI18n } from '../../../i18n';

interface SectionProps {
  settings: AccessifySettings;
  onPatch: (patch: SettingsPatch) => Promise<void>;
}

const PREVIEW_FONT_STACKS: Record<FontFamilyOption, string | undefined> = {
  default: undefined,
  'system-sans': 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  atkinson: '"Atkinson Hyperlegible Next", "Atkinson Hyperlegible", system-ui, sans-serif',
  lexend: 'Lexend, system-ui, sans-serif',
  verdana: 'Verdana, Geneva, sans-serif',
  georgia: 'Georgia, Cambria, "Times New Roman", serif',
  opendyslexic: 'OpenDyslexic, "Comic Sans MS", Verdana, sans-serif',
};

const PREVIEW_THEME_STYLES: Record<
  ThemeMode,
  { backgroundColor?: string; color?: string; borderColor?: string; linkColor?: string }
> = {
  default: {},
  system: {},
  light: {
    backgroundColor: '#ffffff',
    color: '#0e171a',
    borderColor: '#d6e0dd',
    linkColor: '#086c68',
  },
  dark: {
    backgroundColor: '#0b1012',
    color: '#f2f7f6',
    borderColor: '#253439',
    linkColor: '#30dfcf',
  },
  'high-contrast': {
    backgroundColor: '#000000',
    color: '#ffffff',
    borderColor: '#ffff00',
    linkColor: '#ffff00',
  },
  sepia: {
    backgroundColor: '#f5ecd7',
    color: '#3b2f1e',
    borderColor: '#d8c7a3',
    linkColor: '#065552',
  },
  'warm-dark': {
    backgroundColor: '#1a1612',
    color: '#f2e8d5',
    borderColor: '#3b3228',
    linkColor: '#f6b847',
  },
};

export const VisualSection: React.FC<SectionProps> = ({ settings, onPatch }) => {
  const { visual } = settings;
  const { t } = useI18n();

  const fontOptions = [
    { value: 'default', label: t('fonts.default') },
    { value: 'system-sans', label: t('fonts.system-sans') },
    { value: 'atkinson', label: t('fonts.atkinson') },
    { value: 'lexend', label: t('fonts.lexend') },
    { value: 'verdana', label: t('fonts.verdana') },
    { value: 'georgia', label: t('fonts.georgia') },
    { value: 'opendyslexic', label: t('fonts.opendyslexic') },
  ] as const;

  const themeOptions = [
    { value: 'default', label: t('themes.default') },
    { value: 'high-contrast', label: t('themes.high-contrast') },
    { value: 'dark', label: t('themes.dark') },
    { value: 'light', label: t('themes.light') },
    { value: 'sepia', label: t('themes.sepia') },
    { value: 'warm-dark', label: t('themes.warm-dark') },
    { value: 'system', label: t('themes.followSystem') },
  ] as const;

  const colorFilterOptions = [
    { value: 'none', label: t('colorFilters.none') },
    { value: 'protanopia', label: t('colorFilters.protanopia') },
    { value: 'deuteranopia', label: t('colorFilters.deuteranopia') },
    { value: 'tritanopia', label: t('colorFilters.tritanopia') },
  ] as const;

  const previewTheme = PREVIEW_THEME_STYLES[visual.theme];
  const previewFontSize = `${((visual.fontSizeScale / 100) * 14).toFixed(1)}px`;
  const previewParagraphGap =
    visual.paragraphSpacingEm > 0 ? `${visual.paragraphSpacingEm}em` : '0.75em';

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Live Preview</CardTitle>
              <CardDescription>
                Shows how your visual settings appear on websites in real time.
              </CardDescription>
            </div>
            <Badge tone="info">{visual.fontSizeScale}%</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div
            className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all dark:border-[#253439] dark:bg-[#182226]"
            style={{
              ...previewTheme,
              fontFamily: PREVIEW_FONT_STACKS[visual.fontFamily],
              fontSize: previewFontSize,
              lineHeight: visual.lineHeight,
              letterSpacing: `${visual.letterSpacing}em`,
              wordSpacing: `${visual.wordSpacing}em`,
              textAlign: visual.forceLeftAlign ? 'start' : undefined,
              maxWidth: visual.readingWidthCh > 0 ? `${visual.readingWidthCh}ch` : undefined,
              filter: visual.grayscale > 0 ? `grayscale(${visual.grayscale}%)` : undefined,
            }}
          >
            <p style={{ marginBottom: previewParagraphGap }}>
              Accessify adapts typography, spacing, and contrast across websites without modifying
              their underlying code.{' '}
              <span
                className={
                  visual.highlightLinks
                    ? 'rounded px-1 underline decoration-2 outline outline-2 outline-amber-400'
                    : 'underline'
                }
                style={{ color: previewTheme.linkColor }}
              >
                Sample hyperlink
              </span>
            </p>
            <p style={{ marginBottom: 0 }}>
              Adjust font size, line height, letter spacing, word spacing, or theme below to see
              changes immediately.{' '}
              <span
                className={
                  visual.highlightButtons
                    ? 'ms-1 inline-block rounded-md border-2 border-amber-400 px-2 py-0.5 text-xs font-semibold'
                    : 'ms-1 inline-block rounded-md border border-current/30 px-2 py-0.5 text-xs font-semibold'
                }
              >
                Sample button
              </span>
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.visual.typographyTitle')}</CardTitle>
          <CardDescription>{t('options.visual.typographyDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Slider
            label={t('options.visual.fontSize')}
            description={t('options.visual.fontSizeDesc')}
            value={visual.fontSizeScale}
            min={80}
            max={200}
            step={5}
            formatValue={(v) => `${v}%`}
            onChange={(fontSizeScale) => void onPatch({ visual: { fontSizeScale } })}
          />
          <Select
            label={t('options.visual.fontFamily')}
            description={t('options.visual.fontFamilyDesc')}
            value={visual.fontFamily}
            options={fontOptions}
            onChange={(val) => void onPatch({ visual: { fontFamily: val as FontFamilyOption } })}
          />
          <Slider
            label={t('options.visual.lineHeight')}
            value={visual.lineHeight}
            min={1.0}
            max={2.4}
            step={0.05}
            formatValue={(v) => v.toFixed(2)}
            onChange={(lineHeight) => void onPatch({ visual: { lineHeight } })}
          />
          <Slider
            label={t('options.visual.letterSpacing')}
            value={visual.letterSpacing}
            min={0}
            max={0.25}
            step={0.01}
            formatValue={(v) => `${v.toFixed(2)} em`}
            onChange={(letterSpacing) => void onPatch({ visual: { letterSpacing } })}
          />
          <Slider
            label={t('options.visual.wordSpacing')}
            value={visual.wordSpacing}
            min={0}
            max={0.5}
            step={0.02}
            formatValue={(v) => `${v.toFixed(2)} em`}
            onChange={(wordSpacing) => void onPatch({ visual: { wordSpacing } })}
          />
          <Slider
            label={t('options.visual.paragraphSpacing')}
            description={t('options.visual.paragraphSpacingDesc')}
            value={visual.paragraphSpacingEm}
            min={0}
            max={2.5}
            step={0.25}
            formatValue={(v) => (v === 0 ? t('common.default') : `${v.toFixed(2)} em`)}
            onChange={(paragraphSpacingEm) => void onPatch({ visual: { paragraphSpacingEm } })}
          />
          <Switch
            label={t('options.visual.forceLeftAlign')}
            description={t('options.visual.forceLeftAlignDesc')}
            checked={visual.forceLeftAlign}
            onChange={(forceLeftAlign) => void onPatch({ visual: { forceLeftAlign } })}
          />
          <Slider
            label={t('options.visual.readingWidth')}
            description={t('options.visual.readingWidthDesc')}
            value={visual.readingWidthCh}
            min={0}
            max={100}
            step={5}
            formatValue={(v) => (v === 0 ? t('common.default') : `${v} ch`)}
            onChange={(readingWidthCh) => void onPatch({ visual: { readingWidthCh } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.visual.colorTitle')}</CardTitle>
          <CardDescription>{t('options.visual.colorDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Select
            label={t('options.visual.colorTheme')}
            value={visual.theme}
            options={themeOptions}
            onChange={(val) => void onPatch({ visual: { theme: val as ThemeMode } })}
          />
          <Slider
            label={t('options.visual.grayscale')}
            value={visual.grayscale}
            min={0}
            max={100}
            step={10}
            formatValue={(v) => `${v}%`}
            onChange={(grayscale) => void onPatch({ visual: { grayscale } })}
          />
          <Select
            label={t('options.visual.colorFilter')}
            value={visual.colorFilter}
            options={colorFilterOptions}
            onChange={(val) => void onPatch({ visual: { colorFilter: val as ColorVisionFilter } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.visual.highlightsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          <Switch
            label={t('options.visual.highlightLinks')}
            description={t('options.visual.highlightLinksDesc')}
            checked={visual.highlightLinks}
            onChange={(highlightLinks) => void onPatch({ visual: { highlightLinks } })}
          />
          <Switch
            label={t('options.visual.highlightButtons')}
            description={t('options.visual.highlightButtonsDesc')}
            checked={visual.highlightButtons}
            onChange={(highlightButtons) => void onPatch({ visual: { highlightButtons } })}
          />
          <Switch
            label={t('options.visual.focusIndicators')}
            description={t('options.visual.focusIndicatorsDesc')}
            checked={visual.focusIndicators}
            onChange={(focusIndicators) => void onPatch({ visual: { focusIndicators } })}
          />
          <Switch
            label={t('options.visual.largerCursor')}
            description={t('options.visual.largerCursorDesc')}
            checked={visual.largerCursor}
            onChange={(largerCursor) => void onPatch({ visual: { largerCursor } })}
          />
          <Switch
            label={t('options.visual.simplifyBackground')}
            description={t('options.visual.simplifyBackgroundDesc')}
            checked={visual.simplifyBackground}
            onChange={(simplifyBackground) => void onPatch({ visual: { simplifyBackground } })}
          />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          variant="outline"
          onClick={() =>
            void onPatch({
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
            })
          }
        >
          {t('options.visual.resetButton')}
        </Button>
      </div>
    </div>
  );
};

export const ReadingSection: React.FC<SectionProps> = ({ settings, onPatch }) => {
  const { reading } = settings;
  const { t } = useI18n();
  const [availableVoices, setAvailableVoices] = React.useState<
    Array<{ value: string; label: string }>
  >([]);
  const ttsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  React.useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = (): void => {
      const available = window.speechSynthesis.getVoices();
      setAvailableVoices(
        available.map((v) => ({
          value: v.voiceURI,
          label: `${v.name} (${v.lang})`,
        }))
      );
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
  }, [ttsSupported]);

  const voices = [{ value: '', label: t('options.reading.defaultVoice') }, ...availableVoices];

  return (
    <div className="space-y-6">
      {!ttsSupported && (
        <Alert tone="warning" title={t('options.reading.ttsUnavailableTitle')}>
          {t('options.reading.ttsUnavailableBody')}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('options.reading.ttsTitle')}</CardTitle>
          <CardDescription>{t('options.reading.ttsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Switch
            label={t('options.reading.ttsEnable')}
            checked={reading.ttsEnabled}
            onChange={(ttsEnabled) => void onPatch({ reading: { ttsEnabled } })}
          />
          <Switch
            label={t('options.reading.ttsClickToRead')}
            description={t('options.reading.ttsClickToReadDesc')}
            checked={reading.ttsClickToRead}
            onChange={(ttsClickToRead) => void onPatch({ reading: { ttsClickToRead } })}
          />
          <Slider
            label={t('options.reading.speechSpeed')}
            value={reading.speechRate}
            min={0.5}
            max={2.5}
            step={0.1}
            formatValue={(v) => `${v.toFixed(1)}×`}
            onChange={(speechRate) => void onPatch({ reading: { speechRate } })}
          />
          <Select
            label={t('options.reading.preferredVoice')}
            value={reading.voiceURI}
            options={voices}
            onChange={(voiceURI) => void onPatch({ reading: { voiceURI } })}
          />
          <Switch
            label={t('options.reading.highlightSentence')}
            checked={reading.highlightSentence}
            onChange={(highlightSentence) => void onPatch({ reading: { highlightSentence } })}
          />
          <Switch
            label={t('options.reading.highlightParagraph')}
            checked={reading.highlightParagraph}
            onChange={(highlightParagraph) => void onPatch({ reading: { highlightParagraph } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.reading.rulerSectionTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Switch
            label={t('options.reading.readingRuler')}
            description={t('options.reading.readingRulerDesc')}
            checked={reading.readingRuler}
            onChange={(readingRuler) => void onPatch({ reading: { readingRuler } })}
          />
          <Select
            label={t('options.reading.rulerMode')}
            description={t('options.reading.rulerModeDesc')}
            value={reading.readingRulerMode}
            options={[
              { value: 'highlight', label: t('options.reading.rulerModeHighlight') },
              { value: 'mask', label: t('options.reading.rulerModeMask') },
            ]}
            onChange={(val) =>
              void onPatch({ reading: { readingRulerMode: val as ReadingRulerMode } })
            }
          />
          <Slider
            label={t('options.reading.rulerHeight')}
            value={reading.readingRulerHeight}
            min={24}
            max={120}
            step={4}
            formatValue={(v) => `${v} px`}
            onChange={(readingRulerHeight) => void onPatch({ reading: { readingRulerHeight } })}
          />
          <Slider
            label={t('options.reading.rulerOpacity')}
            value={reading.readingRulerOpacity}
            min={0.1}
            max={0.6}
            step={0.05}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(readingRulerOpacity) => void onPatch({ reading: { readingRulerOpacity } })}
          />
          <Switch
            label={t('options.reading.readingProgress')}
            description={t('options.reading.readingProgressDesc')}
            checked={reading.readingProgress}
            onChange={(readingProgress) => void onPatch({ reading: { readingProgress } })}
          />
          <Switch
            label={t('options.reading.autoReadingMode')}
            description={t('options.reading.autoReadingModeDesc')}
            checked={reading.readingMode}
            onChange={(readingMode) => void onPatch({ reading: { readingMode } })}
          />
          <Slider
            label={t('options.reading.lineWidth')}
            value={reading.textWidthCh}
            min={50}
            max={95}
            step={5}
            formatValue={(v) => `${v} ch`}
            onChange={(textWidthCh) => void onPatch({ reading: { textWidthCh } })}
          />
        </CardContent>
      </Card>
    </div>
  );
};

export const KeyboardSection: React.FC<SectionProps> = ({ settings, onPatch }) => {
  const { t } = useI18n();
  const [recordingKey, setRecordingKey] = React.useState<keyof KeyboardShortcutsConfig | null>(
    null
  );

  const shortcutItems: ReadonlyArray<{
    key: keyof KeyboardShortcutsConfig;
    label: string;
  }> = [
    { key: 'jumpToMain', label: t('options.keyboard.shortcutJumpMain') },
    { key: 'nextHeading', label: t('options.keyboard.shortcutNextHeading') },
    { key: 'nextLandmark', label: t('options.keyboard.shortcutNextLandmark') },
    { key: 'quickJumpDialog', label: t('options.keyboard.shortcutQuickJump') },
  ];

  const handleShortcutKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
    actionKey: keyof KeyboardShortcutsConfig
  ): void => {
    if (event.key === 'Tab') {
      setRecordingKey(null);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setRecordingKey(null);
      return;
    }
    const combo = formatKeyboardEventCombo(event.nativeEvent);
    if (!combo) return;
    event.preventDefault();
    setRecordingKey(null);
    void onPatch({
      keyboard: {
        customShortcuts: {
          [actionKey]: combo,
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('options.keyboard.title')}</CardTitle>
          <CardDescription>{t('options.keyboard.desc')}</CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          <Switch
            label={t('options.keyboard.enhancedFocus')}
            description={t('options.keyboard.enhancedFocusDesc')}
            checked={settings.keyboard.enhancedFocus}
            onChange={(enhancedFocus) => void onPatch({ keyboard: { enhancedFocus } })}
          />
          <Switch
            label={t('options.keyboard.focusNotObscured')}
            description={t('options.keyboard.focusNotObscuredDesc')}
            checked={settings.keyboard.focusNotObscured}
            onChange={(focusNotObscured) => void onPatch({ keyboard: { focusNotObscured } })}
          />
          <Switch
            label={t('options.keyboard.skipToMain')}
            description={t('options.keyboard.skipToMainDesc')}
            checked={settings.keyboard.skipToMain}
            onChange={(skipToMain) => void onPatch({ keyboard: { skipToMain } })}
          />
          <Switch
            label={t('options.keyboard.highlightFocusable')}
            description={t('options.keyboard.highlightFocusableDesc')}
            checked={settings.keyboard.highlightFocusable}
            onChange={(highlightFocusable) => void onPatch({ keyboard: { highlightFocusable } })}
          />
          <Switch
            label={t('options.keyboard.shortcuts')}
            description={t('options.keyboard.shortcutsDesc')}
            checked={settings.keyboard.shortcutsEnabled}
            onChange={(shortcutsEnabled) => void onPatch({ keyboard: { shortcutsEnabled } })}
          />
          <Switch
            label={t('options.keyboard.improveStructure')}
            description={t('options.keyboard.improveStructureDesc')}
            checked={settings.keyboard.improvePoorStructure}
            onChange={(improvePoorStructure) =>
              void onPatch({ keyboard: { improvePoorStructure } })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{t('options.keyboard.customShortcutsTitle')}</CardTitle>
            <CardDescription>{t('options.keyboard.customShortcutsDesc')}</CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void onPatch({
                keyboard: {
                  customShortcuts: {
                    jumpToMain: 'Alt+Shift+M',
                    nextHeading: 'Alt+Shift+H',
                    nextLandmark: 'Alt+Shift+L',
                    quickJumpDialog: 'Alt+Shift+J',
                  },
                },
              })
            }
          >
            {t('options.keyboard.resetShortcuts')}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {shortcutItems.map((item) => {
            const currentCombo = settings.keyboard.customShortcuts[item.key];
            const conflict = detectShortcutConflict(
              item.key,
              currentCombo,
              settings.keyboard.customShortcuts
            );
            const isRecording = recordingKey === item.key;

            return (
              <div
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor={`shortcut-input-${item.key}`}
                    className="block text-sm font-medium text-slate-900"
                  >
                    {item.label}
                  </label>
                  {conflict && (
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge tone="warning">{t('options.keyboard.shortcutConflict')}</Badge>
                      <span className="text-xs text-amber-800">{conflict.detail}</span>
                    </div>
                  )}
                </div>
                <input
                  id={`shortcut-input-${item.key}`}
                  type="text"
                  dir="ltr"
                  readOnly
                  value={isRecording ? t('options.keyboard.shortcutPressKeys') : currentCombo}
                  onFocus={() => setRecordingKey(item.key)}
                  onBlur={() => setRecordingKey((prev) => (prev === item.key ? null : prev))}
                  onKeyDown={(e) => handleShortcutKeyDown(e, item.key)}
                  aria-label={item.label}
                  className="w-44 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-center font-mono text-xs font-semibold text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};

export const ScreenReaderSection: React.FC<SectionProps> = ({ settings, onPatch }) => {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <Alert tone="info" title={t('options.screenReader.policyTitle')}>
        {t('options.screenReader.policyBody')}
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>{t('options.screenReader.title')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          <Switch
            label={t('options.screenReader.liveAnnouncements')}
            description={t('options.screenReader.liveAnnouncementsDesc')}
            checked={settings.screenReader.liveAnnouncements}
            onChange={(liveAnnouncements) => void onPatch({ screenReader: { liveAnnouncements } })}
          />
          <div className="py-2">
            <Select
              label={t('options.screenReader.verbosity')}
              description={t('options.screenReader.verbosityDesc')}
              value={settings.screenReader.announcementVerbosity}
              options={[
                { value: 'minimal', label: t('options.screenReader.verbosityMinimal') },
                { value: 'standard', label: t('options.screenReader.verbosityStandard') },
                { value: 'detailed', label: t('options.screenReader.verbosityDetailed') },
              ]}
              onChange={(val) =>
                void onPatch({
                  screenReader: { announcementVerbosity: val as AnnouncementVerbosity },
                })
              }
            />
          </div>
          <Switch
            label={t('options.screenReader.accNameInspector')}
            description={t('options.screenReader.accNameInspectorDesc')}
            checked={settings.screenReader.accessibleNameInspector}
            onChange={(accessibleNameInspector) =>
              void onPatch({ screenReader: { accessibleNameInspector } })
            }
          />
          <Switch
            label={t('options.screenReader.safeAria')}
            description={t('options.screenReader.safeAriaDesc')}
            checked={settings.screenReader.safeAriaEnhancements}
            onChange={(safeAriaEnhancements) =>
              void onPatch({ screenReader: { safeAriaEnhancements } })
            }
          />
          <Switch
            label={t('options.screenReader.detectMissingAlt')}
            checked={settings.screenReader.detectMissingAlt}
            onChange={(detectMissingAlt) => void onPatch({ screenReader: { detectMissingAlt } })}
          />
          <Switch
            label={t('options.screenReader.detectEmptyButtons')}
            checked={settings.screenReader.detectEmptyButtons}
            onChange={(detectEmptyButtons) =>
              void onPatch({ screenReader: { detectEmptyButtons } })
            }
          />
          <Switch
            label={t('options.screenReader.detectUnlabeledControls')}
            checked={settings.screenReader.detectUnlabeledControls}
            onChange={(detectUnlabeledControls) =>
              void onPatch({ screenReader: { detectUnlabeledControls } })
            }
          />
          <Switch
            label={t('options.screenReader.detectHeadingIssues')}
            checked={settings.screenReader.detectHeadingIssues}
            onChange={(detectHeadingIssues) =>
              void onPatch({ screenReader: { detectHeadingIssues } })
            }
          />
          <Switch
            label={t('options.screenReader.detectMissingLang')}
            checked={settings.screenReader.detectMissingLang}
            onChange={(detectMissingLang) => void onPatch({ screenReader: { detectMissingLang } })}
          />
          <Switch
            label={t('options.screenReader.detectMissingLandmarks')}
            checked={settings.screenReader.detectMissingLandmarks}
            onChange={(detectMissingLandmarks) =>
              void onPatch({ screenReader: { detectMissingLandmarks } })
            }
          />
          <Switch
            label={t('options.screenReader.detectAriaIssues')}
            checked={settings.screenReader.detectAriaIssues}
            onChange={(detectAriaIssues) => void onPatch({ screenReader: { detectAriaIssues } })}
          />
        </CardContent>
      </Card>
    </div>
  );
};

export const CognitiveSection: React.FC<SectionProps> = ({ settings, onPatch }) => {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <Alert tone="info" title={t('options.cognitive.policyTitle')}>
        {t('options.cognitive.policyBody')}
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>{t('options.cognitive.title')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          <Switch
            label={t('options.cognitive.reduceAnimations')}
            description={t('options.cognitive.reduceAnimationsDesc')}
            checked={settings.cognitive.reduceAnimations}
            onChange={(reduceAnimations) => void onPatch({ cognitive: { reduceAnimations } })}
          />
          <Switch
            label={t('options.cognitive.reduceDistractions')}
            description={t('options.cognitive.reduceDistractionsDesc')}
            checked={settings.cognitive.reduceDistractions}
            onChange={(reduceDistractions) => void onPatch({ cognitive: { reduceDistractions } })}
          />
          <Switch
            label={t('options.cognitive.hideDecorative')}
            checked={settings.cognitive.hideDecorativeElements}
            onChange={(hideDecorativeElements) =>
              void onPatch({ cognitive: { hideDecorativeElements } })
            }
          />
          <Switch
            label={t('options.cognitive.highlightImportant')}
            description={t('options.cognitive.highlightImportantDesc')}
            checked={settings.cognitive.highlightImportantContent}
            onChange={(highlightImportantContent) =>
              void onPatch({ cognitive: { highlightImportantContent } })
            }
          />
          <Switch
            label={t('options.cognitive.readingFocus')}
            description={t('options.cognitive.readingFocusDesc')}
            checked={settings.cognitive.readingFocusMode}
            onChange={(readingFocusMode) => void onPatch({ cognitive: { readingFocusMode } })}
          />
          <Switch
            label={t('options.cognitive.breakLongText')}
            description={t('options.cognitive.breakLongTextDesc')}
            checked={settings.cognitive.breakLongText}
            onChange={(breakLongText) => void onPatch({ cognitive: { breakLongText } })}
          />
          <Switch
            label={t('options.cognitive.terminologyHelper')}
            description={t('options.cognitive.terminologyHelperDesc')}
            checked={settings.cognitive.terminologyHelper}
            onChange={(terminologyHelper) => void onPatch({ cognitive: { terminologyHelper } })}
          />
          <Switch
            label={t('options.cognitive.simplifiedReading')}
            checked={settings.cognitive.simplifiedReading}
            onChange={(simplifiedReading) => void onPatch({ cognitive: { simplifiedReading } })}
          />
        </CardContent>
      </Card>
    </div>
  );
};

export const MotorSection: React.FC<SectionProps> = ({ settings, onPatch }) => {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <Alert tone="warning" title={t('options.motor.limitationsTitle')}>
        {t('options.motor.limitationsBody')}
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>{t('options.motor.title')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Switch
            label={t('options.motor.largerTargets')}
            description={t('options.motor.largerTargetsDesc')}
            checked={settings.motor.largerTargets}
            onChange={(largerTargets) => void onPatch({ motor: { largerTargets } })}
          />
          <Slider
            label={t('options.motor.minTargetSize')}
            value={settings.motor.targetMinSize}
            min={36}
            max={64}
            step={2}
            formatValue={(v) => `${v} px`}
            onChange={(targetMinSize) => void onPatch({ motor: { targetMinSize } })}
          />
          <Switch
            label={t('options.motor.increasedSpacing')}
            description={t('options.motor.increasedSpacingDesc')}
            checked={settings.motor.increasedSpacing}
            onChange={(increasedSpacing) => void onPatch({ motor: { increasedSpacing } })}
          />
          <Switch
            label={t('options.motor.clickHighlight')}
            description={t('options.motor.clickHighlightDesc')}
            checked={settings.motor.clickTargetHighlight}
            onChange={(clickTargetHighlight) => void onPatch({ motor: { clickTargetHighlight } })}
          />
          <Switch
            label={t('options.motor.dwellClick')}
            description={t('options.motor.dwellClickDesc')}
            checked={settings.motor.dwellClickEnabled}
            onChange={(dwellClickEnabled) => void onPatch({ motor: { dwellClickEnabled } })}
          />
          <Slider
            label={t('options.motor.dwellDelay')}
            value={settings.motor.dwellClickDelayMs}
            min={400}
            max={2500}
            step={100}
            formatValue={(v) => `${(v / 1000).toFixed(1)} s`}
            onChange={(dwellClickDelayMs) => void onPatch({ motor: { dwellClickDelayMs } })}
          />
          <Switch
            label={t('options.motor.pointerAssistance')}
            checked={settings.motor.pointerAssistance}
            onChange={(pointerAssistance) => void onPatch({ motor: { pointerAssistance } })}
          />
          <Switch
            label={t('options.motor.extendedTiming')}
            description={t('options.motor.extendedTimingDesc')}
            checked={settings.motor.extendedTimingHints}
            onChange={(extendedTimingHints) => void onPatch({ motor: { extendedTimingHints } })}
          />
        </CardContent>
      </Card>
    </div>
  );
};
