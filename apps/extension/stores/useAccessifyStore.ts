import { create } from 'zustand';
import {
  createDefaultSettings,
  type AccessibilityProfile,
  type AccessibilityReport,
  type AccessifySettings,
  type SettingsPatch,
  type WebsitePreference,
} from '@accessify/core';
import { ChromeMessagingAdapter, createDefaultStorageAdapter } from '@accessify/browser-adapters';
import { getBuiltInProfiles } from '@accessify/profiles';
import {
  ReportRepository,
  SettingsRepository,
  type ProfileExportBundle,
  type SettingsExportBundle,
} from '@accessify/storage';
import { detectBrowserLocale, normalizeLocale, type SupportedLocale } from '../i18n/core';
import { ensureLocaleLoaded } from '../i18n/loader';

const storageAdapter = createDefaultStorageAdapter();
const settingsRepo = new SettingsRepository(storageAdapter);
const reportRepo = new ReportRepository(storageAdapter);
const messaging = new ChromeMessagingAdapter();

export interface AccessifyStoreState {
  loading: boolean;
  error: string | null;
  settings: AccessifySettings;
  profiles: AccessibilityProfile[];
  websitePreferences: Record<string, WebsitePreference>;
  reports: AccessibilityReport[];
  onboardingCompleted: boolean;
  locale: SupportedLocale;
  localeRevision: number;

  hydrate: (options?: { silent?: boolean }) => Promise<void>;
  subscribeStorage: () => () => void;
  setOnboardingCompleted: (completed: boolean) => Promise<void>;
  setLocale: (locale: SupportedLocale) => Promise<void>;
  bumpLocaleRevision: () => void;
  setEnabled: (enabled: boolean) => Promise<void>;
  patchSettings: (
    patch: SettingsPatch,
    topLevel?: { enabled?: boolean; activeProfileId?: string }
  ) => Promise<void>;
  applyProfile: (profileId: string, origin?: string) => Promise<void>;
  saveProfile: (profile: AccessibilityProfile) => Promise<void>;
  deleteCustomProfile: (profileId: string) => Promise<void>;
  resetBuiltInProfile: (profileId: string) => Promise<void>;
  setWebsitePreference: (preference: WebsitePreference) => Promise<void>;
  removeWebsitePreference: (origin: string) => Promise<void>;
  resetAllSettings: () => Promise<void>;
  clearReports: () => Promise<void>;
  clearAllData: () => Promise<void>;
  exportBundle: () => Promise<SettingsExportBundle>;
  importBundle: (raw: unknown) => Promise<{ profilesCount: number; sitesCount: number }>;
  exportSingleProfile: (profileId: string) => Promise<ProfileExportBundle>;
  importSingleProfile: (raw: unknown) => Promise<AccessibilityProfile>;
}

export const useAccessifyStore = create<AccessifyStoreState>((set, get) => ({
  loading: true,
  error: null,
  settings: createDefaultSettings(),
  profiles: getBuiltInProfiles(),
  websitePreferences: {},
  reports: [],
  onboardingCompleted: false,
  locale: detectBrowserLocale(),
  localeRevision: 0,

  async hydrate(options?: { silent?: boolean }) {
    if (!options?.silent) {
      set({ loading: true, error: null });
    }
    try {
      const [settings, profiles, websitePreferences, reports, onboardingCompleted, storedLocale] =
        await Promise.all([
          settingsRepo.getSettings(),
          settingsRepo.getAllProfiles(),
          settingsRepo.getWebsitePreferences(),
          reportRepo.getReports(),
          settingsRepo.getOnboardingCompleted(),
          settingsRepo.getLocale(),
        ]);
      const resolvedLocale = storedLocale ? normalizeLocale(storedLocale) : detectBrowserLocale();
      await ensureLocaleLoaded(resolvedLocale);
      set((state) => ({
        loading: false,
        error: null,
        settings,
        profiles,
        websitePreferences,
        reports,
        onboardingCompleted,
        locale: resolvedLocale,
        localeRevision:
          resolvedLocale !== state.locale ? state.localeRevision + 1 : state.localeRevision,
      }));
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : 'Failed to load local settings.',
      });
    }
  },

  subscribeStorage() {
    return settingsRepo.subscribe(() => {
      void get().hydrate({ silent: true });
    });
  },

  async setOnboardingCompleted(completed: boolean) {
    await settingsRepo.setOnboardingCompleted(completed);
    set({ onboardingCompleted: completed });
  },

  async setLocale(locale: SupportedLocale) {
    await Promise.all([settingsRepo.setLocale(locale), ensureLocaleLoaded(locale)]);
    set((state) => ({ locale, localeRevision: state.localeRevision + 1 }));
  },

  bumpLocaleRevision() {
    set((state) => ({ localeRevision: state.localeRevision + 1 }));
  },

  async setEnabled(enabled: boolean) {
    const res = await messaging.sendMessage<AccessifySettings>({
      type: 'PATCH_SETTINGS',
      payload: { patch: {}, enabled },
    });
    if (res.ok && res.data) {
      set({ settings: res.data });
      return;
    }
    const updated = await settingsRepo.patchSettings({}, { enabled });
    set({ settings: updated });
  },

  async patchSettings(patch, topLevel) {
    const res = await messaging.sendMessage<AccessifySettings>({
      type: 'PATCH_SETTINGS',
      payload: {
        patch,
        enabled: topLevel?.enabled,
        activeProfileId: topLevel?.activeProfileId,
      },
    });
    if (res.ok && res.data) {
      set({ settings: res.data });
      return;
    }
    const updated = await settingsRepo.patchSettings(patch, topLevel);
    set({ settings: updated });
  },

  async applyProfile(profileId: string, origin?: string) {
    const res = await messaging.sendMessage<AccessifySettings>({
      type: 'APPLY_PROFILE',
      payload: { profileId, origin },
    });
    if (res.ok && res.data) {
      const websitePreferences = await settingsRepo.getWebsitePreferences();
      set({ settings: res.data, websitePreferences });
      return;
    }
    const updated = await settingsRepo.applyProfile(profileId, origin);
    const websitePreferences = await settingsRepo.getWebsitePreferences();
    set({ settings: updated, websitePreferences });
  },

  async saveProfile(profile: AccessibilityProfile) {
    const profiles = await settingsRepo.saveProfile(profile);
    set({ profiles });
  },

  async deleteCustomProfile(profileId: string) {
    const profiles = await settingsRepo.deleteProfile(profileId);
    const [settings, websitePreferences] = await Promise.all([
      settingsRepo.getSettings(),
      settingsRepo.getWebsitePreferences(),
    ]);
    set({ profiles, settings, websitePreferences });
  },

  async resetBuiltInProfile(profileId: string) {
    const profiles = await settingsRepo.resetBuiltInProfile(profileId);
    set({ profiles });
  },

  async setWebsitePreference(preference: WebsitePreference) {
    await settingsRepo.setWebsitePreference(preference);
    const websitePreferences = await settingsRepo.getWebsitePreferences();
    set({ websitePreferences });
    await messaging.sendMessage({
      type: 'TOGGLE_SITE_ENABLED',
      payload: { origin: preference.origin, enabled: preference.enabled },
    });
  },

  async removeWebsitePreference(origin: string) {
    await settingsRepo.removeWebsitePreference(origin);
    const websitePreferences = await settingsRepo.getWebsitePreferences();
    set({ websitePreferences });
    await messaging.sendMessage({
      type: 'UPDATE_SETTINGS',
      payload: { settings: get().settings },
    });
  },

  async resetAllSettings() {
    const settings = await settingsRepo.resetSettings();
    set({ settings });
    await messaging.sendMessage({
      type: 'UPDATE_SETTINGS',
      payload: { settings },
    });
  },

  async clearReports() {
    await reportRepo.clearReports();
    set({ reports: [] });
  },

  async clearAllData() {
    await settingsRepo.clearAllData();
    await reportRepo.clearReports();
    const settings = await settingsRepo.resetSettings();
    set({
      settings,
      profiles: getBuiltInProfiles(),
      websitePreferences: {},
      reports: [],
    });
    await messaging.sendMessage({
      type: 'UPDATE_SETTINGS',
      payload: { settings },
    });
  },

  async exportBundle() {
    return settingsRepo.exportBundle();
  },

  async importBundle(raw: unknown) {
    const summary = await settingsRepo.importBundle(raw);
    await get().hydrate();
    await messaging.sendMessage({
      type: 'UPDATE_SETTINGS',
      payload: { settings: summary.settings },
    });
    return {
      profilesCount: summary.profilesCount,
      sitesCount: summary.sitesCount,
    };
  },

  async exportSingleProfile(profileId: string) {
    return settingsRepo.exportSingleProfile(profileId);
  },

  async importSingleProfile(raw: unknown) {
    const result = await settingsRepo.importSingleProfile(raw);
    set({ profiles: result.profiles });
    return result.profile;
  },
}));
