import { describe, expect, it, vi } from 'vitest';
import { AUTOMATED_SCAN_DISCLAIMER, STORAGE_KEYS, type AccessibilityReport } from '@accessify/core';
import { InMemoryStorageAdapter } from '@accessify/browser-adapters';
import { createCustomProfile } from '@accessify/profiles';
import { ReportRepository, SettingsRepository } from '@accessify/storage';

describe('@accessify/storage', () => {
  it('persists, patches, migrates, and exports/imports settings cleanly', async () => {
    const adapter = new InMemoryStorageAdapter();
    const repo = new SettingsRepository(adapter);

    // Seed legacy v0 data to verify automatic migration on read
    await adapter.set(STORAGE_KEYS.settings, {
      schemaVersion: 0,
      fontSize: 125,
    });

    const loaded = await repo.getSettings();
    expect(loaded.schemaVersion).toBe(1);
    expect(loaded.visual.fontSizeScale).toBe(125);

    const listener = vi.fn();
    const unsubscribe = repo.subscribe(listener);

    await repo.patchSettings({ visual: { highlightLinks: true } });
    expect(listener).toHaveBeenCalled();

    // Origin normalization strips path & query automatically
    await repo.setWebsitePreference({
      origin: 'https://docs.example.org/secret/page?token=123',
      enabled: false,
      disabledRules: [],
      updatedAt: new Date().toISOString(),
    });
    const pref = await repo.getWebsitePreference('https://docs.example.org/another');
    expect(pref?.origin).toBe('https://docs.example.org');
    expect(pref?.enabled).toBe(false);

    const customProfile = createCustomProfile({
      name: 'Study Mode',
      description: 'Clean reading setup',
      settings: { reading: { readingRuler: true } },
    });
    await repo.saveProfile(customProfile);

    const bundle = await repo.exportBundle();
    await repo.clearAllData();
    const imported = await repo.importBundle(bundle);
    expect(imported.profilesCount).toBe(1);
    expect(imported.sitesCount).toBe(1);
    expect((await repo.getSettings()).visual.highlightLinks).toBe(true);

    unsubscribe();
  });

  it('stores bounded per-origin scan reports cleanly', async () => {
    const adapter = new InMemoryStorageAdapter();
    const reports = new ReportRepository(adapter);

    const makeReport = (origin: string, idx: number): AccessibilityReport => ({
      id: `rep_${idx}`,
      origin,
      pageTitle: `Page ${idx}`,
      timestamp: new Date(Date.now() + idx * 1000).toISOString(),
      durationMs: 12,
      totalIssues: idx,
      issuesBySeverity: { critical: 0, serious: idx, moderate: 0, minor: 0 },
      issues: [],
      needsReviewCount: 0,
      needsReviewIssues: [],
      passedChecksCount: 0,
      fixedCount: 0,
      unresolvedCount: idx,
      manualVerificationItems: [],
      limitations: { closedShadowRootsDetected: 0, crossOriginFramesDetected: 0, notes: [] },
      disclaimer: AUTOMATED_SCAN_DISCLAIMER,
    });

    await reports.saveReport(makeReport('https://a.example.com', 1), 2);
    await reports.saveReport(makeReport('https://b.example.com', 2), 2);
    await reports.saveReport(makeReport('https://c.example.com', 3), 2);

    const stored = await reports.getReports();
    expect(stored).toHaveLength(2);
    expect(stored.map((r) => r.origin)).toEqual(['https://c.example.com', 'https://b.example.com']);
    expect((await reports.getLatestReportForOrigin('https://c.example.com/foo'))?.id).toBe('rep_3');

    await reports.clearReports();
    expect(await reports.getReports()).toHaveLength(0);
  });

  it('normalizes report origins, cleans dangling profile references on delete, and blocks malicious import keys', async () => {
    const adapter = new InMemoryStorageAdapter();
    const repo = new SettingsRepository(adapter);
    const reportRepo = new ReportRepository(adapter);

    // Report origins strip path & query automatically
    const savedReport = await reportRepo.saveReport({
      id: 'rep_norm',
      origin: 'https://private.example.com/account/123?token=secret',
      pageTitle: 'Account',
      timestamp: new Date().toISOString(),
      durationMs: 5,
      totalIssues: 0,
      issuesBySeverity: { critical: 0, serious: 0, moderate: 0, minor: 0 },
      issues: [],
      needsReviewCount: 0,
      needsReviewIssues: [],
      passedChecksCount: 0,
      fixedCount: 0,
      unresolvedCount: 0,
      manualVerificationItems: [],
      limitations: { closedShadowRootsDetected: 0, crossOriginFramesDetected: 0, notes: [] },
      disclaimer: AUTOMATED_SCAN_DISCLAIMER,
    });
    expect(savedReport.origin).toBe('https://private.example.com');

    // Deleting an active custom profile resets global & per-site references cleanly
    const customProfile = createCustomProfile({
      name: 'Temp Profile',
      description: 'To be deleted',
      settings: { visual: { fontSizeScale: 120 } },
    });
    await repo.saveProfile(customProfile);
    await repo.applyProfile(customProfile.id);
    await repo.applyProfile(customProfile.id, 'https://site.example.com');
    expect((await repo.getSettings()).activeProfileId).toBe(customProfile.id);

    await repo.deleteProfile(customProfile.id);
    expect((await repo.getSettings()).activeProfileId).toBe('general');
    expect(
      (await repo.getWebsitePreference('https://site.example.com'))?.profileId
    ).toBeUndefined();

    // Prototype pollution key in importBundle is rejected
    const baseBundle = await repo.exportBundle();
    const poisoned = JSON.parse(JSON.stringify(baseBundle));
    Object.defineProperty(poisoned.websitePreferences, 'constructor', {
      value: {
        origin: 'https://site.example.com',
        enabled: true,
        disabledRules: [],
        updatedAt: new Date().toISOString(),
      },
      enumerable: true,
    });
    await expect(repo.importBundle(poisoned)).rejects.toThrow(/disallowed property key/i);
  });

  it('exports and imports a single shareable profile JSON with zero website origins', async () => {
    const adapter = new InMemoryStorageAdapter();
    const repo = new SettingsRepository(adapter);

    await repo.setWebsitePreference({
      origin: 'https://private-bank.example',
      enabled: false,
      disabledRules: ['low-contrast'],
      updatedAt: new Date().toISOString(),
    });

    const singleBundle = await repo.exportSingleProfile('low-vision');
    expect(singleBundle.format).toBe('accessify-profile-export');
    expect(JSON.stringify(singleBundle)).not.toContain('private-bank.example');

    const imported = await repo.importSingleProfile(singleBundle);
    expect(imported.profile.isBuiltIn).toBe(false);
    expect(imported.profile.id).not.toBe('low-vision');
    expect(imported.profiles.some((p) => p.id === imported.profile.id)).toBe(true);
  });
});
