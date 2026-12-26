import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Brain,
  Eye,
  FileBarChart2,
  Globe,
  Hand,
  Headphones,
  Keyboard,
  LayoutDashboard,
  Moon,
  Shield,
  Sparkles,
  Sun,
  Users,
  Wrench,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Alert, Button } from '../../components/ui';
import { AccessifyMark } from '../../components/brand/AccessifyMark';
import { SUPPORTED_LOCALES, useI18n, type SupportedLocale } from '../../i18n';
import { useAccessifyStore } from '../../stores/useAccessifyStore';
import {
  CognitiveSection,
  KeyboardSection,
  MotorSection,
  ReadingSection,
  ScreenReaderSection,
  VisualSection,
} from './sections/CoreFeatureSections';
import {
  ExceptionsSection,
  OverviewSection,
  PrivacySection,
  ProfilesSection,
  RepairsSection,
  ReportsSection,
} from './sections/ManagementSections';

type SectionKey =
  | 'overview'
  | 'visual'
  | 'reading'
  | 'keyboard'
  | 'screenReader'
  | 'cognitive'
  | 'motor'
  | 'repairs'
  | 'reports'
  | 'profiles'
  | 'exceptions'
  | 'privacy';

interface NavSectionDef {
  id: string;
  key: SectionKey;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const NAV_SECTION_DEFS: readonly NavSectionDef[] = [
  { id: 'overview', key: 'overview', icon: LayoutDashboard },
  { id: 'visual', key: 'visual', icon: Eye },
  { id: 'reading', key: 'reading', icon: BookOpen },
  { id: 'keyboard', key: 'keyboard', icon: Keyboard },
  { id: 'screen-reader', key: 'screenReader', icon: Headphones },
  { id: 'cognitive', key: 'cognitive', icon: Brain },
  { id: 'motor', key: 'motor', icon: Hand },
  { id: 'repairs', key: 'repairs', icon: Wrench },
  { id: 'reports', key: 'reports', icon: FileBarChart2 },
  { id: 'profiles', key: 'profiles', icon: Users },
  { id: 'exceptions', key: 'exceptions', icon: Globe },
  { id: 'privacy', key: 'privacy', icon: Shield },
];

function getInitialSection(): string {
  if (typeof window === 'undefined') return 'overview';
  const hash = window.location.hash.replace(/^#/, '').trim();
  return NAV_SECTION_DEFS.some((s) => s.id === hash) ? hash : 'overview';
}

const ConnectedOverviewSection: React.FC<{ onNavigate: (sectionId: string) => void }> = ({
  onNavigate,
}) => {
  const {
    settings,
    profiles,
    reportsCount,
    exceptionsCount,
    setEnabled,
    patchSettings,
    applyProfile,
  } = useAccessifyStore(
    useShallow((state) => ({
      settings: state.settings,
      profiles: state.profiles,
      reportsCount: state.reports.length,
      exceptionsCount: Object.keys(state.websitePreferences).length,
      setEnabled: state.setEnabled,
      patchSettings: state.patchSettings,
      applyProfile: state.applyProfile,
    }))
  );
  return (
    <OverviewSection
      settings={settings}
      profiles={profiles}
      reportsCount={reportsCount}
      exceptionsCount={exceptionsCount}
      onSetEnabled={setEnabled}
      onPatch={patchSettings}
      onApplyProfile={applyProfile}
      onNavigate={onNavigate}
    />
  );
};

const ConnectedSettingsSection: React.FC<{
  section: 'visual' | 'reading' | 'keyboard' | 'screen-reader' | 'cognitive' | 'motor' | 'repairs';
}> = ({ section }) => {
  const { settings, patchSettings } = useAccessifyStore(
    useShallow((state) => ({
      settings: state.settings,
      patchSettings: state.patchSettings,
    }))
  );
  switch (section) {
    case 'visual':
      return <VisualSection settings={settings} onPatch={patchSettings} />;
    case 'reading':
      return <ReadingSection settings={settings} onPatch={patchSettings} />;
    case 'keyboard':
      return <KeyboardSection settings={settings} onPatch={patchSettings} />;
    case 'screen-reader':
      return <ScreenReaderSection settings={settings} onPatch={patchSettings} />;
    case 'cognitive':
      return <CognitiveSection settings={settings} onPatch={patchSettings} />;
    case 'motor':
      return <MotorSection settings={settings} onPatch={patchSettings} />;
    case 'repairs':
      return <RepairsSection settings={settings} onPatch={patchSettings} />;
  }
};

const ConnectedReportsSection: React.FC = () => {
  const { reports, clearReports } = useAccessifyStore(
    useShallow((state) => ({
      reports: state.reports,
      clearReports: state.clearReports,
    }))
  );
  return <ReportsSection reports={reports} onClearReports={clearReports} />;
};

const ConnectedProfilesSection: React.FC = () => {
  const {
    settings,
    profiles,
    applyProfile,
    saveProfile,
    deleteCustomProfile,
    resetBuiltInProfile,
    exportSingleProfile,
    importSingleProfile,
  } = useAccessifyStore(
    useShallow((state) => ({
      settings: state.settings,
      profiles: state.profiles,
      applyProfile: state.applyProfile,
      saveProfile: state.saveProfile,
      deleteCustomProfile: state.deleteCustomProfile,
      resetBuiltInProfile: state.resetBuiltInProfile,
      exportSingleProfile: state.exportSingleProfile,
      importSingleProfile: state.importSingleProfile,
    }))
  );
  return (
    <ProfilesSection
      settings={settings}
      profiles={profiles}
      onApplyProfile={applyProfile}
      onSaveProfile={saveProfile}
      onDeleteProfile={deleteCustomProfile}
      onResetBuiltIn={resetBuiltInProfile}
      onExportSingleProfile={exportSingleProfile}
      onImportSingleProfile={importSingleProfile}
    />
  );
};

const ConnectedExceptionsSection: React.FC = () => {
  const { websitePreferences, profiles, setWebsitePreference, removeWebsitePreference } =
    useAccessifyStore(
      useShallow((state) => ({
        websitePreferences: state.websitePreferences,
        profiles: state.profiles,
        setWebsitePreference: state.setWebsitePreference,
        removeWebsitePreference: state.removeWebsitePreference,
      }))
    );
  return (
    <ExceptionsSection
      websitePreferences={websitePreferences}
      profiles={profiles}
      onSavePreference={setWebsitePreference}
      onRemovePreference={removeWebsitePreference}
    />
  );
};

const ConnectedPrivacySection: React.FC = () => {
  const {
    settings,
    profilesCount,
    sitesCount,
    reportsCount,
    patchSettings,
    exportBundle,
    importBundle,
    resetAllSettings,
    clearAllData,
  } = useAccessifyStore(
    useShallow((state) => ({
      settings: state.settings,
      profilesCount: state.profiles.filter((p) => !p.isBuiltIn).length,
      sitesCount: Object.keys(state.websitePreferences).length,
      reportsCount: state.reports.length,
      patchSettings: state.patchSettings,
      exportBundle: state.exportBundle,
      importBundle: state.importBundle,
      resetAllSettings: state.resetAllSettings,
      clearAllData: state.clearAllData,
    }))
  );
  return (
    <PrivacySection
      settings={settings}
      customProfilesCount={profilesCount}
      sitesCount={sitesCount}
      reportsCount={reportsCount}
      onPatch={patchSettings}
      onExportBundle={exportBundle}
      onImportBundle={importBundle}
      onResetAll={resetAllSettings}
      onClearAllData={clearAllData}
    />
  );
};

export const OptionsApp: React.FC = () => {
  const [activeSection, setActiveSection] = useState<string>(getInitialSection);
  const { locale, setLocale, t } = useI18n();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem('accessify-ui-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
  });

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    try {
      window.localStorage.setItem('accessify-ui-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage restrictions
    }
  }, [darkMode]);

  const { loading, error, enabled, hydrate, subscribeStorage } = useAccessifyStore(
    useShallow((state) => ({
      loading: state.loading,
      error: state.error,
      enabled: state.settings.enabled,
      hydrate: state.hydrate,
      subscribeStorage: state.subscribeStorage,
    }))
  );

  useEffect(() => {
    void hydrate();
    return subscribeStorage();
  }, [hydrate, subscribeStorage]);

  useEffect(() => {
    const onHashChange = (): void => {
      const hash = window.location.hash.replace(/^#/, '').trim();
      if (NAV_SECTION_DEFS.some((s) => s.id === hash)) {
        setActiveSection(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (sectionId: string): void => {
    setActiveSection(sectionId);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${sectionId}`);
    }
  };

  const openOnboarding = (): void => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.getURL && chrome.tabs?.create) {
      void chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
    }
  };

  const currentDef = NAV_SECTION_DEFS.find((s) => s.id === activeSection) ?? NAV_SECTION_DEFS[0]!;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1012] dark:text-[#F2F7F6]">
      <a
        href="#accessify-options-main"
        className="sr-only-focusable fixed start-4 top-4 z-50 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        {t('common.skipToMain')}
      </a>

      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row lg:items-start">
        {/* Sidebar Navigation */}
        <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white dark:border-[#223035] dark:bg-[#12191C] lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:overflow-hidden lg:border-b-0 lg:border-e">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-[#223035]">
            <div className="flex items-center gap-2.5">
              <AccessifyMark variant="tile" className="h-8 w-8 shrink-0" />
              <div>
                <p className="font-display text-sm font-bold tracking-tight text-obsidian-950 dark:text-[#F2F7F6]">
                  {t('common.appName')}
                </p>
                <p className="text-xs text-obsidian-500 dark:text-[#B2C5C3]">
                  {t('options.sidebar.subtitle')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={darkMode}
                aria-label={darkMode ? 'Switch settings to light mode' : 'Switch settings to dark mode'}
                title={darkMode ? 'Light mode' : 'Dark mode'}
                onClick={() => setDarkMode((prev) => !prev)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-brand-700 transition-colors hover:bg-slate-100 dark:border-[#354950] dark:bg-[#182226] dark:text-[#30DFCF] dark:hover:bg-[#233137]"
              >
                {darkMode ? (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  enabled
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-[#0d2b2a] dark:text-[#30DFCF]'
                    : 'bg-slate-100 text-slate-700 dark:bg-[#182226] dark:text-[#B2C5C3]'
                }`}
              >
                <Activity className="h-3 w-3" aria-hidden="true" />
                {enabled ? t('common.on') : t('common.off')}
              </span>
            </div>
          </div>

          <nav aria-label={t('options.sidebar.navAria')} className="flex-1 overflow-y-auto p-2.5">
            <ul className="grid grid-cols-2 gap-0.5 sm:grid-cols-3 lg:grid-cols-1">
              {NAV_SECTION_DEFS.map((section) => {
                const Icon = section.icon;
                const isActive = section.id === activeSection;
                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => navigate(section.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-start text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-200 dark:bg-[#0d2b2a] dark:text-[#30DFCF] dark:ring-[#1f5c59]'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-[#B2C5C3] dark:hover:bg-[#182226] dark:hover:text-[#F2F7F6]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-brand-700 dark:text-[#30DFCF]'
                            : 'text-slate-500 dark:text-[#89A1A0]'
                        }`}
                        aria-hidden={true}
                      />
                      <span className="truncate">{t(`options.sections.${section.key}.label`)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Sidebar Language & Setup Guide Footer */}
          <div className="shrink-0 space-y-2 border-t border-slate-200 p-3 dark:border-[#223035]">
            <label className="flex items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-[#B2C5C3]">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-slate-500 dark:text-[#89A1A0]" aria-hidden="true" />
                {t('common.language')}
              </span>
              <select
                aria-label={t('common.language')}
                value={locale}
                onChange={(e) => void setLocale(e.target.value as SupportedLocale)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 dark:border-[#354950] dark:bg-[#182226] dark:text-[#F2F7F6] dark:focus-visible:ring-[#30DFCF]"
              >
                {SUPPORTED_LOCALES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <Button size="sm" variant="outline" className="w-full" onClick={openOnboarding}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t('options.sidebar.setupGuide')}
            </Button>
          </div>
        </aside>

        {/* Main Content Area */}
        <main id="accessify-options-main" className="min-w-0 flex-1 px-5 py-6 lg:px-10 lg:py-8">
          <header className="mb-6 border-b border-slate-200 pb-4 dark:border-[#223035]">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F2F7F6]">
              {t(`options.sections.${currentDef.key}.label`)}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#B2C5C3]">
              {t(`options.sections.${currentDef.key}.subtitle`)}
            </p>
          </header>

          {error && (
            <Alert tone="danger" title={t('options.storageError')} className="mb-6">
              {error}
            </Alert>
          )}

          {loading ? (
            <output className="block text-sm text-slate-600 dark:text-[#B2C5C3]">
              {t('common.loading')}
            </output>
          ) : (
            <>
              {activeSection === 'overview' && <ConnectedOverviewSection onNavigate={navigate} />}
              {(activeSection === 'visual' ||
                activeSection === 'reading' ||
                activeSection === 'keyboard' ||
                activeSection === 'screen-reader' ||
                activeSection === 'cognitive' ||
                activeSection === 'motor' ||
                activeSection === 'repairs') && (
                <ConnectedSettingsSection section={activeSection} />
              )}
              {activeSection === 'reports' && <ConnectedReportsSection />}
              {activeSection === 'profiles' && <ConnectedProfilesSection />}
              {activeSection === 'exceptions' && <ConnectedExceptionsSection />}
              {activeSection === 'privacy' && <ConnectedPrivacySection />}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
