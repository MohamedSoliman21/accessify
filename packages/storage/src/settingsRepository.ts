import { z } from 'zod';
import {
  AccessibilityProfileSchema,
  AccessifySettingsSchema,
  STORAGE_KEYS,
  WebsitePreferenceSchema,
  createDefaultSettings,
  extractOrigin,
  generateId,
  mergeSettings,
  migrateSettings,
  type AccessibilityProfile,
  type AccessifySettings,
  type SettingsPatch,
  type WebsitePreference,
} from '@accessify/core';
import type { StorageAdapter } from '@accessify/browser-adapters';
import {
  applyProfileToSettings,
  deleteCustomProfile,
  getAllProfiles,
  getProfileById,
  isBuiltInProfileId,
  resetBuiltInProfile,
  upsertStoredProfile,
} from '@accessify/profiles';

const MAX_IMPORT_PROFILES = 50;
const MAX_IMPORT_SITES = 500;
const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const ProfilesArraySchema = z.array(AccessibilityProfileSchema).max(MAX_IMPORT_PROFILES);
const WebsitePreferencesMapSchema = z.record(z.string(), WebsitePreferenceSchema);

export const SettingsExportBundleSchema = z.object({
  format: z.literal('accessify-settings-export'),
  exportedAt: z.iso.datetime(),
  settings: AccessifySettingsSchema,
  customProfiles: ProfilesArraySchema,
  websitePreferences: WebsitePreferencesMapSchema,
});
export type SettingsExportBundle = z.infer<typeof SettingsExportBundleSchema>;

export const ProfileExportBundleSchema = z.object({
  format: z.literal('accessify-profile-export'),
  exportedAt: z.iso.datetime(),
  profile: AccessibilityProfileSchema,
});
export type ProfileExportBundle = z.infer<typeof ProfileExportBundleSchema>;

export class SettingsRepository {
  constructor(private readonly storageAdapter: StorageAdapter) {}

  async getSettings(): Promise<AccessifySettings> {
    const raw = await this.storageAdapter.get<unknown>(STORAGE_KEYS.settings);
    const { settings, migrated } = migrateSettings(raw);
    if (migrated || raw === undefined) {
      await this.storageAdapter.set(STORAGE_KEYS.settings, settings);
    }
    return settings;
  }

  async saveSettings(settings: AccessifySettings): Promise<AccessifySettings> {
    const validated = AccessifySettingsSchema.parse(settings);
    await this.storageAdapter.set(STORAGE_KEYS.settings, validated);
    return validated;
  }

  async patchSettings(
    patch: SettingsPatch,
    topLevel?: { enabled?: boolean; activeProfileId?: string }
  ): Promise<AccessifySettings> {
    const current = await this.getSettings();
    const updated = mergeSettings(current, patch);
    if (topLevel?.enabled !== undefined) {
      updated.enabled = topLevel.enabled;
    }
    if (topLevel?.activeProfileId !== undefined) {
      updated.activeProfileId = topLevel.activeProfileId;
    }
    return this.saveSettings(updated);
  }

  async resetSettings(): Promise<AccessifySettings> {
    const defaults = createDefaultSettings();
    return this.saveSettings(defaults);
  }

  async getOnboardingCompleted(): Promise<boolean> {
    const raw = await this.storageAdapter.get<unknown>(STORAGE_KEYS.onboardingCompleted);
    return raw === true;
  }

  async setOnboardingCompleted(completed: boolean): Promise<void> {
    await this.storageAdapter.set(STORAGE_KEYS.onboardingCompleted, completed);
  }

  async getLocale(): Promise<string | null> {
    const raw = await this.storageAdapter.get<unknown>(STORAGE_KEYS.locale);
    return typeof raw === 'string' && raw.length > 0 ? raw : null;
  }

  async setLocale(locale: string): Promise<void> {
    await this.storageAdapter.set(STORAGE_KEYS.locale, locale);
  }

  async getStoredProfiles(): Promise<AccessibilityProfile[]> {
    const raw = await this.storageAdapter.get<unknown>(STORAGE_KEYS.customProfiles);
    const parsed = ProfilesArraySchema.safeParse(raw);
    return parsed.success ? parsed.data : [];
  }

  async getAllProfiles(): Promise<AccessibilityProfile[]> {
    const stored = await this.getStoredProfiles();
    return getAllProfiles(stored);
  }

  async saveProfile(profile: AccessibilityProfile): Promise<AccessibilityProfile[]> {
    const stored = await this.getStoredProfiles();
    const updated = upsertStoredProfile(stored, profile);
    await this.storageAdapter.set(STORAGE_KEYS.customProfiles, updated);
    return getAllProfiles(updated);
  }

  async deleteProfile(profileId: string): Promise<AccessibilityProfile[]> {
    const stored = await this.getStoredProfiles();
    const updated = deleteCustomProfile(stored, profileId);
    await this.storageAdapter.set(STORAGE_KEYS.customProfiles, updated);

    // Prevent dangling activeProfileId or per-origin profileId references
    const currentSettings = await this.getSettings();
    if (currentSettings.activeProfileId === profileId) {
      await this.saveSettings({ ...currentSettings, activeProfileId: 'general' });
    }

    const sitePrefs = await this.getWebsitePreferences();
    let prefsModified = false;
    for (const [origin, pref] of Object.entries(sitePrefs)) {
      if (pref.profileId === profileId) {
        sitePrefs[origin] = {
          ...pref,
          profileId: undefined,
          updatedAt: new Date().toISOString(),
        };
        prefsModified = true;
      }
    }
    if (prefsModified) {
      await this.storageAdapter.set(STORAGE_KEYS.websitePreferences, sitePrefs);
    }

    return getAllProfiles(updated);
  }

  async resetBuiltInProfile(profileId: string): Promise<AccessibilityProfile[]> {
    const stored = await this.getStoredProfiles();
    const updated = resetBuiltInProfile(stored, profileId);
    await this.storageAdapter.set(STORAGE_KEYS.customProfiles, updated);
    return getAllProfiles(updated);
  }

  async applyProfile(profileId: string, origin?: string): Promise<AccessifySettings> {
    const storedProfiles = await this.getStoredProfiles();
    const profile = getProfileById(profileId, storedProfiles);
    if (!profile) {
      throw new Error(`Profile "${profileId}" was not found.`);
    }

    if (origin) {
      const existingPref = await this.getWebsitePreference(origin);
      await this.setWebsitePreference({
        origin,
        enabled: existingPref?.enabled ?? true,
        profileId: profile.id,
        overrides: existingPref?.overrides,
        disabledRules: existingPref?.disabledRules ?? [],
        updatedAt: new Date().toISOString(),
      });
      return this.getSettings();
    }

    const current = await this.getSettings();
    const next = applyProfileToSettings(current, profile);
    return this.saveSettings(next);
  }

  async getWebsitePreferences(): Promise<Record<string, WebsitePreference>> {
    const raw = await this.storageAdapter.get<unknown>(STORAGE_KEYS.websitePreferences);
    const parsed = WebsitePreferencesMapSchema.safeParse(raw);
    return parsed.success ? parsed.data : {};
  }

  async getWebsitePreference(urlOrOrigin: string): Promise<WebsitePreference | null> {
    const origin = extractOrigin(urlOrOrigin) ?? urlOrOrigin;
    const all = await this.getWebsitePreferences();
    return all[origin] ?? null;
  }

  async setWebsitePreference(preference: WebsitePreference): Promise<WebsitePreference> {
    const normalizedOrigin = extractOrigin(preference.origin) ?? preference.origin;
    const validated = WebsitePreferenceSchema.parse({
      ...preference,
      origin: normalizedOrigin,
      updatedAt: preference.updatedAt || new Date().toISOString(),
    });
    const all = await this.getWebsitePreferences();
    all[validated.origin] = validated;
    await this.storageAdapter.set(STORAGE_KEYS.websitePreferences, all);
    return validated;
  }

  async removeWebsitePreference(urlOrOrigin: string): Promise<void> {
    const origin = extractOrigin(urlOrOrigin) ?? urlOrOrigin;
    const all = await this.getWebsitePreferences();
    if (origin in all) {
      delete all[origin];
      await this.storageAdapter.set(STORAGE_KEYS.websitePreferences, all);
    }
  }

  async exportBundle(): Promise<SettingsExportBundle> {
    const [settings, customProfiles, websitePreferences] = await Promise.all([
      this.getSettings(),
      this.getStoredProfiles(),
      this.getWebsitePreferences(),
    ]);
    return {
      format: 'accessify-settings-export',
      exportedAt: new Date().toISOString(),
      settings,
      customProfiles,
      websitePreferences,
    };
  }

  async importBundle(
    raw: unknown
  ): Promise<{ settings: AccessifySettings; profilesCount: number; sitesCount: number }> {
    const parsed = SettingsExportBundleSchema.parse(raw);

    const rawSiteEntries = Object.entries(parsed.websitePreferences);
    if (rawSiteEntries.length > MAX_IMPORT_SITES) {
      throw new Error(`Import exceeds maximum allowed website rules (${MAX_IMPORT_SITES}).`);
    }

    // Re-key website preferences strictly by validated normalized origin and reject prototype keys
    const sanitizedSitePrefs: Record<string, WebsitePreference> = {};
    for (const [key, pref] of rawSiteEntries) {
      if (FORBIDDEN_RECORD_KEYS.has(key) || FORBIDDEN_RECORD_KEYS.has(pref.origin)) {
        throw new Error('Import contains disallowed property key.');
      }
      const normalizedOrigin = extractOrigin(pref.origin);
      if (!normalizedOrigin || normalizedOrigin !== pref.origin) {
        throw new Error(`Invalid website origin in import: "${pref.origin}".`);
      }
      sanitizedSitePrefs[normalizedOrigin] = {
        ...pref,
        origin: normalizedOrigin,
      };
    }

    const { settings } = migrateSettings(parsed.settings);
    const availableProfiles = getAllProfiles(parsed.customProfiles);
    if (!availableProfiles.some((p) => p.id === settings.activeProfileId)) {
      settings.activeProfileId = 'general';
    }

    await Promise.all([
      this.storageAdapter.set(STORAGE_KEYS.settings, settings),
      this.storageAdapter.set(STORAGE_KEYS.customProfiles, parsed.customProfiles),
      this.storageAdapter.set(STORAGE_KEYS.websitePreferences, sanitizedSitePrefs),
    ]);
    return {
      settings,
      profilesCount: parsed.customProfiles.length,
      sitesCount: Object.keys(sanitizedSitePrefs).length,
    };
  }

  /**
   * Exports a single accessibility profile with zero website origins or scan history (P3-8).
   */
  async exportSingleProfile(profileId: string): Promise<ProfileExportBundle> {
    const stored = await this.getStoredProfiles();
    const profile = getProfileById(profileId, stored);
    if (!profile) {
      throw new Error(`Profile "${profileId}" was not found.`);
    }
    return {
      format: 'accessify-profile-export',
      exportedAt: new Date().toISOString(),
      profile: {
        ...structuredClone(profile),
        isBuiltIn: false,
      },
    };
  }

  /**
   * Imports a single shareable profile JSON cleanly as a custom profile without touching
   * website exceptions or global privacy settings (P3-8).
   */
  async importSingleProfile(
    raw: unknown
  ): Promise<{ profile: AccessibilityProfile; profiles: AccessibilityProfile[] }> {
    if (typeof raw === 'object' && raw !== null) {
      for (const key of Object.keys(raw as Record<string, unknown>)) {
        if (FORBIDDEN_RECORD_KEYS.has(key)) {
          throw new Error('Import contains disallowed property key.');
        }
      }
    }

    const parsed = ProfileExportBundleSchema.parse(raw);
    const stored = await this.getStoredProfiles();
    const incomingId = parsed.profile.id;
    const needsNewId =
      FORBIDDEN_RECORD_KEYS.has(incomingId) ||
      isBuiltInProfileId(incomingId) ||
      stored.some((p) => p.id === incomingId);

    const importedProfile: AccessibilityProfile = AccessibilityProfileSchema.parse({
      ...parsed.profile,
      id: needsNewId ? generateId('profile') : incomingId,
      isBuiltIn: false,
    });

    if (stored.filter((p) => !p.isBuiltIn).length >= MAX_IMPORT_PROFILES) {
      throw new Error(`Cannot exceed maximum custom profiles (${MAX_IMPORT_PROFILES}).`);
    }

    const nextStored = upsertStoredProfile(stored, importedProfile);
    await this.storageAdapter.set(STORAGE_KEYS.customProfiles, nextStored);
    return {
      profile: importedProfile,
      profiles: getAllProfiles(nextStored),
    };
  }

  async clearAllData(): Promise<void> {
    await this.storageAdapter.clear();
  }

  subscribe(listener: () => void): () => void {
    return this.storageAdapter.onChanged((changes) => {
      if (
        STORAGE_KEYS.settings in changes ||
        STORAGE_KEYS.customProfiles in changes ||
        STORAGE_KEYS.websitePreferences in changes ||
        STORAGE_KEYS.locale in changes ||
        STORAGE_KEYS.reports in changes ||
        STORAGE_KEYS.onboardingCompleted in changes
      ) {
        listener();
      }
    });
  }
}
