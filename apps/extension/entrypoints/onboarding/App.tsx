import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Globe,
  Keyboard,
  Lock,
  ScanSearch,
  Settings,
  ShieldCheck,
  Sparkles,
  Sliders,
} from 'lucide-react';
import type { FontFamilyOption, ThemeMode, ToolbarPosition } from '@accessify/core';
import { useShallow } from 'zustand/react/shallow';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ProgressBar,
  Select,
  Slider,
  Switch,
} from '../../components/ui';
import { AccessifyMark } from '../../components/brand/AccessifyMark';
import { SUPPORTED_LOCALES, useI18n, type SupportedLocale } from '../../i18n';
import { useAccessifyStore } from '../../stores/useAccessifyStore';

const STEP_IDS = ['welcome', 'profile', 'customize', 'shortcuts'] as const;

const PREVIEW_FONT_STACKS: Record<Exclude<FontFamilyOption, 'default'>, string> = {
  'system-sans':
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  atkinson:
    '"Atkinson Hyperlegible", "Atkinson Hyperlegible Next", Verdana, "Segoe UI", Tahoma, sans-serif',
  lexend: '"Lexend", "Segoe UI", Verdana, Arial, sans-serif',
  verdana: 'Verdana, Geneva, Tahoma, sans-serif',
  georgia: 'Georgia, "Cambria", "Times New Roman", serif',
  opendyslexic:
    '"OpenDyslexic", "OpenDyslexic3", "Comic Sans MS", Verdana, "Trebuchet MS", sans-serif',
};

function getPreviewFontFamily(fontFamily: FontFamilyOption): string | undefined {
  return fontFamily === 'default' ? undefined : PREVIEW_FONT_STACKS[fontFamily];
}

function getPreviewThemeClasses(theme: ThemeMode): string {
  switch (theme) {
    case 'high-contrast':
      return 'bg-black text-yellow-300 border-yellow-400';
    case 'dark':
      return 'bg-slate-900 text-slate-100 border-slate-700';
    case 'light':
      return 'bg-white text-slate-950 border-slate-300';
    case 'sepia':
      return 'bg-amber-50 text-stone-900 border-amber-200';
    case 'warm-dark':
      return 'bg-stone-900 text-stone-100 border-stone-700';
    default:
      return 'bg-white text-slate-800 border-slate-200';
  }
}

export const OnboardingApp: React.FC = () => {
  const {
    loading,
    settings,
    profiles,
    hydrate,
    subscribeStorage,
    applyProfile,
    patchSettings,
    setOnboardingCompleted,
  } = useAccessifyStore(
    useShallow((state) => ({
      loading: state.loading,
      settings: state.settings,
      profiles: state.profiles,
      hydrate: state.hydrate,
      subscribeStorage: state.subscribeStorage,
      applyProfile: state.applyProfile,
      patchSettings: state.patchSettings,
      setOnboardingCompleted: state.setOnboardingCompleted,
    }))
  );

  const { locale, isRtl, setLocale, t, localizeProfile } = useI18n();
  const [stepIndex, setStepIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    void hydrate();
    return subscribeStorage();
  }, [hydrate, subscribeStorage]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [stepIndex]);

  const steps = STEP_IDS.map((id) => ({
    id,
    label: t(`onboarding.steps.${id}`),
  }));
  const currentStep = steps[stepIndex] ?? steps[0];
  const progressPercent = Math.round(((stepIndex + 1) / steps.length) * 100);
  const builtInProfiles = profiles.filter((p) => p.isBuiltIn && p.id !== 'custom');

  const fontOptions = [
    { value: 'default', label: t('fonts.default') },
    { value: 'system-sans', label: t('fonts.system-sans') },
    { value: 'atkinson', label: t('fonts.atkinson') },
    { value: 'lexend', label: t('fonts.lexend') },
    { value: 'verdana', label: t('fonts.verdana') },
    { value: 'georgia', label: t('fonts.georgia') },
    { value: 'opendyslexic', label: t('fonts.opendyslexic') },
  ];

  const themeOptions = [
    { value: 'default', label: t('themes.default') },
    { value: 'high-contrast', label: t('themes.high-contrast') },
    { value: 'dark', label: t('themes.dark') },
    { value: 'light', label: t('themes.light') },
    { value: 'sepia', label: t('themes.sepia') },
    { value: 'warm-dark', label: t('themes.warm-dark') },
    { value: 'system', label: t('themes.system') },
  ];

  const toolbarPositions = [
    { value: 'bottom-right', label: t('positions.bottom-right') },
    { value: 'bottom-left', label: t('positions.bottom-left') },
    { value: 'top-right', label: t('positions.top-right') },
    { value: 'top-left', label: t('positions.top-left') },
  ];

  const shortcuts = [
    {
      keys: 'Alt + Shift + A',
      title: t('shortcuts.toolbar.title'),
      description: t('shortcuts.toolbar.description'),
    },
    {
      keys: 'Alt + Shift + E',
      title: t('shortcuts.site.title'),
      description: t('shortcuts.site.description'),
    },
    {
      keys: 'Alt + Shift + S',
      title: t('shortcuts.scan.title'),
      description: t('shortcuts.scan.description'),
    },
    {
      keys: 'Alt + Shift + R',
      title: t('shortcuts.tts.title'),
      description: t('shortcuts.tts.description'),
    },
  ];

  const activeProfileObj = profiles.find((p) => p.id === settings.activeProfileId);
  const activeProfileName = activeProfileObj
    ? localizeProfile(activeProfileObj).name
    : settings.activeProfileId;

  async function handleComplete(openOptionsAfter: boolean): Promise<void> {
    setFinishing(true);
    try {
      await setOnboardingCompleted(true);
      if (openOptionsAfter) {
        if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
          await chrome.runtime.openOptionsPage();
        }
      } else if (typeof window !== 'undefined') {
        window.close();
      }
    } finally {
      setFinishing(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <AccessifyMark variant="tile" className="h-9 w-9 shrink-0" />
            <div>
              <span className="font-display block text-base font-bold tracking-tight text-obsidian-950">
                {t('common.appName')}
              </span>
              <span className="block text-xs text-obsidian-500">{t('onboarding.subtitle')}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Globe className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span className="sr-only">{t('common.language')}</span>
              <select
                aria-label={t('common.language')}
                value={locale}
                onChange={(e) => void setLocale(e.target.value as SupportedLocale)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                {SUPPORTED_LOCALES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <Button
              variant="ghost"
              size="sm"
              disabled={finishing}
              onClick={() => void handleComplete(false)}
            >
              {t('onboarding.skip')}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-8">
        {/* Step Progress */}
        <nav aria-label={t('onboarding.subtitle')} className="mb-8">
          <ProgressBar
            value={progressPercent}
            label={t('onboarding.stepProgress', {
              current: stepIndex + 1,
              total: steps.length,
              label: currentStep?.label ?? '',
            })}
          />
          <ol className="mt-4 grid grid-cols-4 gap-2">
            {steps.map((step, idx) => {
              const isCurrent = idx === stepIndex;
              const isCompleted = idx < stepIndex;
              let stepBtnTone = 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50';
              let stepBadgeTone = 'bg-slate-200 text-slate-700';
              if (isCurrent) {
                stepBtnTone = 'border-brand-600 bg-brand-50 text-brand-700';
                stepBadgeTone = 'bg-brand-600 text-white';
              } else if (isCompleted) {
                stepBtnTone = 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-50';
                stepBadgeTone = 'bg-emerald-600 text-white';
              }
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => setStepIndex(idx)}
                    className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-start text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${stepBtnTone}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${stepBadgeTone}`}
                    >
                      {isCompleted ? <Check className="h-3 w-3" /> : idx + 1}
                    </span>
                    <span className="truncate">{step.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {loading && (
          <output className="mb-4 block text-sm text-slate-600">{t('common.loading')}</output>
        )}

        {/* Step 1: Welcome */}
        {stepIndex === 0 && (
          <section aria-labelledby="step-heading" className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <Badge tone="info">{t('onboarding.welcome.badge')}</Badge>
              <h1
                id="step-heading"
                ref={headingRef}
                tabIndex={-1}
                className="mt-3 text-3xl font-bold tracking-tight text-slate-900 focus:outline-none"
              >
                {t('onboarding.welcome.title')}
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
                {t('onboarding.welcome.body')}
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <Eye className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="mt-3 text-sm font-semibold text-slate-900">
                    {t('onboarding.welcome.pillars.comfort.title')}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {t('onboarding.welcome.pillars.comfort.body')}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <ScanSearch className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="mt-3 text-sm font-semibold text-slate-900">
                    {t('onboarding.welcome.pillars.repairs.title')}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {t('onboarding.welcome.pillars.repairs.body')}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <Lock className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="mt-3 text-sm font-semibold text-slate-900">
                    {t('onboarding.welcome.pillars.privacy.title')}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {t('onboarding.welcome.pillars.privacy.body')}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Step 2: Profile Selection */}
        {stepIndex === 1 && (
          <section aria-labelledby="step-heading" className="space-y-6">
            <div>
              <h1
                id="step-heading"
                ref={headingRef}
                tabIndex={-1}
                className="text-2xl font-bold tracking-tight text-slate-900 focus:outline-none"
              >
                {t('onboarding.profile.title')}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">{t('onboarding.profile.body')}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {builtInProfiles.map((profile) => {
                const isSelected = settings.activeProfileId === profile.id;
                const localized = localizeProfile(profile);
                return (
                  <button
                    key={profile.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => void applyProfile(profile.id)}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                      isSelected
                        ? 'border-brand-600 bg-brand-50/50 ring-2 ring-brand-600/20 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {localized.name}
                        </span>
                        {isSelected && (
                          <Badge tone="success">{t('onboarding.profile.selected')}</Badge>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {localized.description}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{t('onboarding.profile.active')}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                          <span>{t('onboarding.profile.select')}</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 3: Fine-Tune & Live Preview */}
        {stepIndex === 2 && (
          <section aria-labelledby="step-heading" className="space-y-6">
            <div>
              <h1
                id="step-heading"
                ref={headingRef}
                tabIndex={-1}
                className="text-2xl font-bold tracking-tight text-slate-900 focus:outline-none"
              >
                {t('onboarding.customize.title')}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">{t('onboarding.customize.body')}</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle>{t('onboarding.customize.cardTitle')}</CardTitle>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {t('onboarding.customize.cardSubtitle')}
                  </p>
                </CardHeader>
                <div className="space-y-4 p-5">
                  <Slider
                    label={t('onboarding.customize.fontSize')}
                    description={t('onboarding.customize.fontSizeDesc')}
                    value={settings.visual.fontSizeScale}
                    min={80}
                    max={200}
                    step={5}
                    formatValue={(val) => `${val}%`}
                    onChange={(fontSizeScale) => void patchSettings({ visual: { fontSizeScale } })}
                  />

                  <Select
                    label={t('options.visual.fontFamily')}
                    description={t('options.visual.fontFamilyDesc')}
                    value={settings.visual.fontFamily}
                    options={fontOptions}
                    onChange={(fontFamily) =>
                      void patchSettings({
                        visual: { fontFamily: fontFamily as FontFamilyOption },
                      })
                    }
                  />

                  <Select
                    label={t('onboarding.customize.theme')}
                    description={t('onboarding.customize.themeDesc')}
                    value={settings.visual.theme}
                    options={themeOptions}
                    onChange={(theme) =>
                      void patchSettings({ visual: { theme: theme as ThemeMode } })
                    }
                  />

                  <Switch
                    label={t('onboarding.customize.toolbar')}
                    description={t('onboarding.customize.toolbarDesc')}
                    checked={settings.toolbar.visible}
                    onChange={(visible) => void patchSettings({ toolbar: { visible } })}
                  />

                  {settings.toolbar.visible && (
                    <Select
                      label={t('onboarding.customize.toolbarPos')}
                      value={settings.toolbar.position}
                      options={toolbarPositions}
                      onChange={(position) =>
                        void patchSettings({
                          toolbar: { position: position as ToolbarPosition },
                        })
                      }
                    />
                  )}

                  <Switch
                    label={t('onboarding.customize.autoRepair')}
                    description={t('onboarding.customize.autoRepairDesc')}
                    checked={settings.repairs.autoApplySafeRepairs}
                    onChange={(autoApplySafeRepairs) =>
                      void patchSettings({ repairs: { autoApplySafeRepairs } })
                    }
                  />
                </div>
              </Card>

              <div className="lg:col-span-2">
                <div className="sticky top-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('onboarding.preview.label')}</span>
                  </div>
                  <div
                    className={`rounded-lg border p-4 transition-colors ${getPreviewThemeClasses(
                      settings.visual.theme
                    )}`}
                    style={{
                      fontSize: `${Math.min(140, Math.max(85, settings.visual.fontSizeScale))}%`,
                      fontFamily: getPreviewFontFamily(settings.visual.fontFamily),
                      lineHeight: settings.visual.lineHeight,
                    }}
                  >
                    <p className="font-semibold">{t('onboarding.preview.heading')}</p>
                    <p className="mt-2 opacity-90">{t('onboarding.preview.body')}</p>
                    <a
                      href="#preview-link"
                      onClick={(e) => e.preventDefault()}
                      className={`mt-3 inline-block font-medium underline ${
                        settings.visual.highlightLinks
                          ? 'rounded bg-yellow-200 px-1 text-slate-950'
                          : ''
                      }`}
                    >
                      {t('onboarding.preview.link')}
                    </a>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    {t('onboarding.preview.activeProfile')}{' '}
                    <strong className="text-slate-800">{activeProfileName}</strong>
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Step 4: Shortcuts & Ready */}
        {stepIndex === 3 && (
          <section aria-labelledby="step-heading" className="space-y-6">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <div>
                  <h1
                    id="step-heading"
                    ref={headingRef}
                    tabIndex={-1}
                    className="text-2xl font-bold tracking-tight text-slate-900 focus:outline-none"
                  >
                    {t('onboarding.ready.title')}
                  </h1>
                  <p className="mt-1 text-sm text-slate-700">{t('onboarding.ready.body')}</p>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {shortcuts.map((shortcut) => (
                <div
                  key={shortcut.keys}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">{shortcut.title}</h2>
                      <Keyboard className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {shortcut.description}
                    </p>
                  </div>
                  <div className="mt-3">
                    <kbd
                      dir="ltr"
                      className="inline-block rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800"
                    >
                      {shortcut.keys}
                    </kbd>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer Navigation */}
        <footer className="mt-auto pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <div>
              {stepIndex > 0 && (
                <Button
                  variant="outline"
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                >
                  {isRtl ? (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{t('common.back')}</span>
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {stepIndex < steps.length - 1 ? (
                <Button
                  key="onboarding-continue"
                  variant="primary"
                  onClick={() => setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))}
                >
                  <span>{t('common.continue')}</span>
                  {isRtl ? (
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              ) : (
                <>
                  <Button
                    key="onboarding-open-settings"
                    variant="outline"
                    disabled={finishing}
                    onClick={() => void handleComplete(true)}
                  >
                    <Settings className="h-4 w-4" aria-hidden="true" />
                    <span>{t('onboarding.ready.openSettings')}</span>
                  </Button>
                  <Button
                    key="onboarding-finish"
                    variant="primary"
                    disabled={finishing}
                    onClick={() => void handleComplete(false)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('onboarding.ready.finish')}</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
};
