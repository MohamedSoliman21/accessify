import { describe, expect, it } from 'vitest';
import { createDefaultSettings } from '@accessify/core';
import {
  BUILT_IN_PROFILES,
  applyProfileToSettings,
  createCustomProfile,
  deleteCustomProfile,
  getAllProfiles,
  resetBuiltInProfile,
  resolveEffectiveSettings,
  upsertStoredProfile,
} from '@accessify/profiles';

describe('@accessify/profiles', () => {
  it('provides all 7 built-in accessibility profiles', () => {
    const ids = BUILT_IN_PROFILES.map((p) => p.id);
    expect(ids).toEqual([
      'general',
      'low-vision',
      'reading',
      'dyslexia-friendly',
      'focus',
      'motor-support',
      'custom',
    ]);
  });

  it('applies a profile preset without wiping toolbar or privacy settings', () => {
    const base = createDefaultSettings();
    base.toolbar.position = 'top-left';
    base.privacy.maxStoredReports = 12;

    const lowVision = BUILT_IN_PROFILES.find((p) => p.id === 'low-vision')!;
    const applied = applyProfileToSettings(base, lowVision);

    expect(applied.activeProfileId).toBe('low-vision');
    expect(applied.visual.fontSizeScale).toBe(130);
    expect(applied.visual.theme).toBe('high-contrast');
    expect(applied.toolbar.position).toBe('top-left');
    expect(applied.privacy.maxStoredReports).toBe(12);
  });

  it('supports creating, updating, deleting custom profiles and resetting built-in profiles', () => {
    const created = createCustomProfile({
      name: 'Night Reader',
      description: 'Soft dark theme with reading ruler',
      settings: {
        visual: { theme: 'dark', fontSizeScale: 120 },
        reading: { readingRuler: true },
      },
    });

    let stored = upsertStoredProfile([], created);
    expect(getAllProfiles(stored).some((p) => p.id === created.id)).toBe(true);

    // Customizing a built-in profile keeps isBuiltIn=true and supports reset
    const readingOverride = {
      ...BUILT_IN_PROFILES.find((p) => p.id === 'reading')!,
      description: 'My customized reading preset',
    };
    stored = upsertStoredProfile(stored, readingOverride);
    expect(getAllProfiles(stored).find((p) => p.id === 'reading')?.description).toBe(
      'My customized reading preset'
    );

    stored = resetBuiltInProfile(stored, 'reading');
    expect(getAllProfiles(stored).find((p) => p.id === 'reading')?.description).not.toBe(
      'My customized reading preset'
    );

    expect(() => deleteCustomProfile(stored, 'reading')).toThrow(/cannot be deleted/i);

    stored = deleteCustomProfile(stored, created.id);
    expect(getAllProfiles(stored).some((p) => p.id === created.id)).toBe(false);
  });

  it('resolves per-website effective settings with profile overrides and disabled rules', () => {
    const global = createDefaultSettings();
    const effective = resolveEffectiveSettings(
      global,
      {
        origin: 'https://news.example.com',
        enabled: true,
        profileId: 'dyslexia-friendly',
        overrides: { visual: { fontSizeScale: 140 } },
        disabledRules: ['low-contrast'],
        updatedAt: new Date().toISOString(),
      },
      []
    );

    expect(effective.activeProfileId).toBe('dyslexia-friendly');
    expect(effective.visual.fontFamily).toBe('opendyslexic');
    expect(effective.visual.fontSizeScale).toBe(140);
    expect(effective.repairs.enabledRules['low-contrast']).toBe(false);
    expect(effective.enabled).toBe(true);
  });
});
