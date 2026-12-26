import {
  AccessibilityProfileSchema,
  createDefaultSettings,
  generateId,
  mergeSettings,
  type AccessibilityProfile,
  type AccessifySettings,
  type SettingsPatch,
  type WebsitePreference,
} from '@accessify/core';
import { getBuiltInProfiles, isBuiltInProfileId } from './builtInProfiles.js';

/**
 * Returns the full ordered list of built-in profiles (with any user customizations)
 * followed by user-created custom profiles.
 */
export function getAllProfiles(
  storedProfiles: readonly AccessibilityProfile[]
): AccessibilityProfile[] {
  const overrideMap = new Map<string, AccessibilityProfile>();
  const userProfiles: AccessibilityProfile[] = [];

  for (const profile of storedProfiles) {
    if (isBuiltInProfileId(profile.id)) {
      overrideMap.set(profile.id, { ...structuredClone(profile), isBuiltIn: true });
    } else {
      userProfiles.push({ ...structuredClone(profile), isBuiltIn: false });
    }
  }

  const builtIns = getBuiltInProfiles().map((builtIn) => overrideMap.get(builtIn.id) ?? builtIn);
  return [...builtIns, ...userProfiles];
}

export function getProfileById(
  profileId: string,
  storedProfiles: readonly AccessibilityProfile[] = []
): AccessibilityProfile | undefined {
  return getAllProfiles(storedProfiles).find((p) => p.id === profileId);
}

/**
 * Applies a profile preset cleanly on top of default settings, while keeping
 * non-profile settings (toolbar visibility, privacy, repair rule toggles unless specified)
 * from the user's current settings.
 */
export function applyProfileToSettings(
  current: AccessifySettings,
  profile: AccessibilityProfile
): AccessifySettings {
  const baseline = createDefaultSettings();
  baseline.enabled = current.enabled;
  baseline.toolbar = { ...current.toolbar };
  baseline.privacy = { ...current.privacy };
  baseline.repairs = structuredClone(current.repairs);
  baseline.reading.ttsEnabled = current.reading.ttsEnabled;
  baseline.reading.voiceURI = current.reading.voiceURI;
  baseline.reading.speechRate = current.reading.speechRate;
  baseline.keyboard.customShortcuts = { ...current.keyboard.customShortcuts };
  baseline.screenReader.liveAnnouncements = current.screenReader.liveAnnouncements;
  baseline.screenReader.announcementVerbosity = current.screenReader.announcementVerbosity;

  const merged = mergeSettings(baseline, profile.settings);
  merged.activeProfileId = profile.id;
  return merged;
}

/**
 * Resolves effective settings for a specific website origin by combining:
 * 1. Global settings
 * 2. Optional website-specific profile
 * 3. Optional website-specific setting overrides and disabled rules
 * 4. Website-level enabled flag
 */
export function resolveEffectiveSettings(
  globalSettings: AccessifySettings,
  websitePreference: WebsitePreference | null,
  storedProfiles: readonly AccessibilityProfile[] = []
): AccessifySettings {
  let effective = structuredClone(globalSettings);

  if (!websitePreference) {
    return effective;
  }

  if (websitePreference.profileId) {
    const siteProfile = getProfileById(websitePreference.profileId, storedProfiles);
    if (siteProfile) {
      effective = applyProfileToSettings(effective, siteProfile);
    }
  }

  if (websitePreference.overrides) {
    effective = mergeSettings(effective, websitePreference.overrides);
  }

  for (const disabledRuleId of websitePreference.disabledRules) {
    effective.repairs.enabledRules[disabledRuleId] = false;
  }

  effective.enabled = globalSettings.enabled && websitePreference.enabled;
  return effective;
}

export interface CreateCustomProfileInput {
  name: string;
  description: string;
  icon?: string;
  settings: SettingsPatch;
}

export function createCustomProfile(input: CreateCustomProfileInput): AccessibilityProfile {
  const candidate: AccessibilityProfile = {
    id: generateId('profile'),
    name: input.name.trim(),
    description: input.description.trim() || 'Custom accessibility preset.',
    isBuiltIn: false,
    icon: input.icon ?? 'sliders',
    settings: structuredClone(input.settings),
  };
  return AccessibilityProfileSchema.parse(candidate);
}

export function upsertStoredProfile(
  storedProfiles: readonly AccessibilityProfile[],
  profile: AccessibilityProfile
): AccessibilityProfile[] {
  const validated = AccessibilityProfileSchema.parse(profile);
  const filtered = storedProfiles.filter((item) => item.id !== validated.id);
  return [...filtered, validated];
}

export function deleteCustomProfile(
  storedProfiles: readonly AccessibilityProfile[],
  profileId: string
): AccessibilityProfile[] {
  if (isBuiltInProfileId(profileId)) {
    throw new Error(`Built-in profile "${profileId}" cannot be deleted; use reset instead.`);
  }
  return storedProfiles.filter((item) => item.id !== profileId);
}

export function resetBuiltInProfile(
  storedProfiles: readonly AccessibilityProfile[],
  profileId: string
): AccessibilityProfile[] {
  if (!isBuiltInProfileId(profileId)) {
    throw new Error(`Profile "${profileId}" is not a built-in profile.`);
  }
  return storedProfiles.filter((item) => item.id !== profileId);
}

export function extractSettingsPatchFromSettings(settings: AccessifySettings): SettingsPatch {
  return {
    visual: structuredClone(settings.visual),
    reading: structuredClone(settings.reading),
    keyboard: structuredClone(settings.keyboard),
    screenReader: structuredClone(settings.screenReader),
    cognitive: structuredClone(settings.cognitive),
    motor: structuredClone(settings.motor),
    repairs: structuredClone(settings.repairs),
  };
}
