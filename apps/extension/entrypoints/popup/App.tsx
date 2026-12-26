import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Moon,
  RotateCcw,
  ScanSearch,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ThemeMode } from '@accessify/core';
import { useShallow } from 'zustand/react/shallow';
import { Alert, Badge, Button, Select, Slider, Switch } from '../../components/ui';
import { AccessifyMark } from '../../components/brand/AccessifyMark';
import { useActiveTabStatus } from '../../hooks/useActiveTabStatus';
import { useI18n, type TranslateFn } from '../../i18n';
import { useAccessifyStore } from '../../stores/useAccessifyStore';

function getScanStatusLabel(
  t: TranslateFn,
  scanning: boolean,
  lastReport: { totalIssues: number } | null | undefined,
  isInspectable: boolean
): string {
  if (scanning) return t('popup.status.scanning');
  if (lastReport) return t('popup.status.issuesCount', { count: lastReport.totalIssues });
  return isInspectable ? t('popup.status.notScanned') : t('popup.status.restricted');
}

function getInitialPopupDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  const saved = window.localStorage.getItem('accessify-ui-theme');
  if (saved === 'dark') return true;
  if (saved === 'light') return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
}

interface PopupHeaderProps {
  t: TranslateFn;
  darkMode: boolean;
  enabled: boolean;
  onToggleDarkMode: () => void;
  onToggleEnabled: () => void;
}

const PopupHeader: React.FC<PopupHeaderProps> = ({
  t,
  darkMode,
  enabled,
  onToggleDarkMode,
  onToggleEnabled,
}) => (
  <header className="flex items-center justify-between bg-[#0E171A] px-4 py-3 text-white border-b border-obsidian-700">
    <div className="flex items-center gap-2.5">
      <AccessifyMark variant="tile" className="h-8 w-8 shrink-0" />
      <div>
        <h1 className="font-display text-sm font-bold leading-tight tracking-tight text-[#F2F7F6]">
          {t('common.appName')}
        </h1>
        <p className="text-[11px] text-[#B2C5C3]">{t('common.tagline')}</p>
      </div>
    </div>
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-pressed={darkMode}
        aria-label={darkMode ? 'Switch popup to light mode' : 'Switch popup to dark mode'}
        title={darkMode ? 'Light mode' : 'Dark mode'}
        onClick={onToggleDarkMode}
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#354950] bg-[#182226] text-[#30DFCF] transition-colors hover:bg-[#233137]"
      >
        {darkMode ? (
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={t('popup.enableGloballyAria')}
        onClick={onToggleEnabled}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
          enabled
            ? 'bg-[#30DFCF] text-[#051A19] hover:bg-[#5CEAD9]'
            : 'bg-obsidian-800 text-[#B2C5C3] hover:bg-obsidian-700'
        }`}
      >
        <span>{enabled ? t('common.enabled') : t('common.paused')}</span>
      </button>
    </div>
  </header>
);

export const PopupApp: React.FC = () => {
  const {
    loading: storeLoading,
    settings,
    profiles,
    hydrate,
    subscribeStorage,
    setEnabled,
    patchSettings,
    applyProfile,
  } = useAccessifyStore(
    useShallow((state) => ({
      loading: state.loading,
      settings: state.settings,
      profiles: state.profiles,
      hydrate: state.hydrate,
      subscribeStorage: state.subscribeStorage,
      setEnabled: state.setEnabled,
      patchSettings: state.patchSettings,
      applyProfile: state.applyProfile,
    }))
  );

  const {
    status,
    scanning,
    error,
    runScan,
    resetPage,
    toggleToolbar,
    toggleSiteEnabled,
    toggleReadingMode,
    controlTts,
    openOptions,
  } = useActiveTabStatus();

  const { t, localizeProfile } = useI18n();

  const [darkMode, setDarkMode] = useState<boolean>(getInitialPopupDarkMode);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    try {
      window.localStorage.setItem('accessify-ui-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage restrictions
    }
  }, [darkMode]);

  useEffect(() => {
    void hydrate();
    return subscribeStorage();
  }, [hydrate, subscribeStorage]);

  const themeOptions = [
    { value: 'default', label: t('themes.default') },
    { value: 'high-contrast', label: t('themes.high-contrast') },
    { value: 'dark', label: t('themes.dark') },
    { value: 'light', label: t('themes.light') },
    { value: 'sepia', label: t('themes.sepia') },
    { value: 'warm-dark', label: t('themes.warm-dark') },
    { value: 'system', label: t('themes.system') },
  ] as const;

  const isInspectable = status?.inspectable ?? false;
  const siteEnabled = !(status?.siteDisabled ?? false);
  const ttsPlaying = status?.ttsState.status === 'playing';
  const lastReport = status?.lastScanReport ?? null;

  return (
    <div className="w-[380px] min-h-[520px] bg-obsidian-50 text-obsidian-950 dark:bg-[#0B1012] dark:text-[#F2F7F6]">
      <PopupHeader
        t={t}
        darkMode={darkMode}
        enabled={settings.enabled}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onToggleEnabled={() => void setEnabled(!settings.enabled)}
      />

      <main className="space-y-3 p-4">
        {storeLoading && (
          <output className="block text-xs text-slate-600 dark:text-[#B2C5C3]">
            {t('common.loadingShort')}
          </output>
        )}

        {/* Active Website & Scan Status */}
        <section
          aria-label={t('popup.status.sectionAria')}
          className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-[#253439] dark:bg-[#12191C]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#89A1A0]">
                {t('popup.status.currentWebsite')}
              </p>
              <p
                dir="ltr"
                className="truncate text-xs font-semibold text-slate-900 dark:text-[#F2F7F6]"
              >
                {status?.origin ?? t('popup.status.checkingTab')}
              </p>
            </div>
            {isInspectable && (
              <Button
                size="sm"
                variant={siteEnabled ? 'outline' : 'primary'}
                onClick={() => void toggleSiteEnabled(!siteEnabled)}
              >
                {siteEnabled ? t('popup.status.disableOnSite') : t('popup.status.enableOnSite')}
              </Button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-[#182226]">
              <p className="text-[11px] text-slate-600 dark:text-[#B2C5C3]">
                {t('popup.status.improvementsApplied')}
              </p>
              <p
                data-testid="popup-repairs-count"
                className="mt-0.5 text-lg font-bold text-brand-700 dark:text-[#30DFCF]"
              >
                {status?.appliedRepairsCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-[#182226]">
              <p className="text-[11px] text-slate-600 dark:text-[#B2C5C3]">
                {t('popup.status.scanStatus')}
              </p>
              <p
                data-testid="popup-scan-status"
                className="mt-0.5 text-sm font-bold text-slate-900 dark:text-[#F2F7F6]"
              >
                {getScanStatusLabel(t, scanning, lastReport, isInspectable)}
              </p>
            </div>
          </div>

          {lastReport && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Badge tone={lastReport.issuesBySeverity.critical > 0 ? 'danger' : 'success'}>
                {t('popup.status.criticalCount', { count: lastReport.issuesBySeverity.critical })}
              </Badge>
              <Badge tone={lastReport.issuesBySeverity.serious > 0 ? 'danger' : 'neutral'}>
                {t('popup.status.seriousCount', { count: lastReport.issuesBySeverity.serious })}
              </Badge>
              <Badge tone="warning">
                {t('popup.status.moderateCount', { count: lastReport.issuesBySeverity.moderate })}
              </Badge>
              <button
                type="button"
                onClick={() => void openOptions('reports')}
                className="ms-auto text-xs font-semibold text-brand-700 underline hover:text-brand-800 dark:text-[#30DFCF] dark:hover:text-[#5CEAD9]"
              >
                {t('popup.status.viewReport')}
              </button>
            </div>
          )}

          {error && (
            <Alert tone={isInspectable ? 'danger' : 'info'} className="mt-2.5 p-2.5 text-xs">
              {isInspectable ? error : t('popup.status.restrictedAlert')}
            </Alert>
          )}

          <div className="mt-3 flex gap-2">
            <Button
              size="sm"
              className="flex-1"
              disabled={!isInspectable || scanning}
              onClick={() => void runScan()}
            >
              <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
              {scanning ? t('popup.status.scanning') : t('popup.status.scanPage')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!isInspectable}
              onClick={() => void resetPage()}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t('popup.status.resetPage')}
            </Button>
          </div>
        </section>

        {/* Active Profile Selector */}
        <section
          aria-label={t('popup.profile.sectionAria')}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-sm dark:border-[#253439] dark:bg-[#12191C]"
        >
          <Select
            compact
            label={t('popup.profile.label')}
            value={settings.activeProfileId}
            options={profiles.map((p) => ({ value: p.id, label: localizeProfile(p).name }))}
            onChange={(profileId) => void applyProfile(profileId)}
          />
        </section>

        {/* Quick Controls */}
        <section
          aria-label={t('popup.quickControls.sectionAria')}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm dark:border-[#253439] dark:bg-[#12191C]"
        >
          <h2 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-[#B2C5C3]">
            {t('popup.quickControls.heading')}
          </h2>

          <Slider
            compact
            label={t('popup.quickControls.textSize')}
            value={settings.visual.fontSizeScale}
            min={80}
            max={200}
            step={5}
            formatValue={(v) => `${v}%`}
            onChange={(fontSizeScale) => void patchSettings({ visual: { fontSizeScale } })}
          />

          <Select
            compact
            label={t('popup.quickControls.theme')}
            value={settings.visual.theme}
            options={themeOptions}
            onChange={(theme) => void patchSettings({ visual: { theme: theme as ThemeMode } })}
          />

          <div className="divide-y divide-slate-100 dark:divide-[#223035]">
            <Switch
              compact
              label={t('popup.quickControls.highlightLinks')}
              checked={settings.visual.highlightLinks}
              onChange={(highlightLinks) => void patchSettings({ visual: { highlightLinks } })}
            />
            <Switch
              compact
              label={t('popup.quickControls.reduceAnimations')}
              checked={settings.cognitive.reduceAnimations}
              onChange={(reduceAnimations) =>
                void patchSettings({ cognitive: { reduceAnimations } })
              }
            />
            <Switch
              compact
              label={t('popup.quickControls.readingRuler')}
              checked={settings.reading.readingRuler}
              onChange={(readingRuler) => void patchSettings({ reading: { readingRuler } })}
            />
            <Switch
              compact
              label={t('popup.quickControls.autoSafeRepairs')}
              checked={settings.repairs.autoApplySafeRepairs}
              onChange={(autoApplySafeRepairs) =>
                void patchSettings({ repairs: { autoApplySafeRepairs } })
              }
            />
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant={ttsPlaying ? 'secondary' : 'outline'}
              disabled={!isInspectable}
              onClick={() => void controlTts(ttsPlaying ? 'stop' : 'read-page')}
            >
              {ttsPlaying ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {ttsPlaying
                ? t('popup.quickControls.stopReading')
                : t('popup.quickControls.readAloud')}
            </Button>
            <Button
              size="sm"
              variant={status?.readingModeActive ? 'secondary' : 'outline'}
              disabled={!isInspectable}
              onClick={() => void toggleReadingMode()}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {t('popup.quickControls.readingMode')}
            </Button>
          </div>
        </section>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <Button
            size="sm"
            variant="outline"
            disabled={!isInspectable}
            onClick={() => void toggleToolbar()}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            {settings.toolbar.visible
              ? t('popup.footer.toggleToolbar')
              : t('popup.footer.showToolbar')}
          </Button>
          <Button size="sm" variant="primary" onClick={() => void openOptions()}>
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            {t('popup.footer.fullSettings')}
          </Button>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-600 dark:text-[#B2C5C3]">
          <ShieldCheck
            className="h-3.5 w-3.5 text-emerald-700 dark:text-[#42E6A4]"
            aria-hidden="true"
          />
          {t('popup.footer.privacyNote')}
        </p>
      </main>
    </div>
  );
};
