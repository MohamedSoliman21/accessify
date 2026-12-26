import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  FIREFOX_ADDON_ID,
  FIREFOX_EXTENSION_PATH,
  launchFirefoxExtensionContext,
  type LoadedFirefoxExtensionSession,
} from './firefoxFixture';

test.describe('Browser E2E — Accessify Firefox MV3 Extension', () => {
  let session: LoadedFirefoxExtensionSession;

  test.beforeAll(async () => {
    session = await launchFirefoxExtensionContext();
  });

  test.afterAll(async () => {
    if (session) await session.cleanup();
  });

  test('verifies Firefox MV3 manifest metadata, least-privilege permissions, and code-split bundle sizes', () => {
    const manifestPath = path.join(FIREFOX_EXTENSION_PATH, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      manifest_version: number;
      permissions: string[];
      background?: { type?: string; scripts?: string[] };
      browser_specific_settings?: {
        gecko?: {
          id?: string;
          strict_min_version?: string;
          data_collection_permissions?: { required?: string[] };
        };
      };
    };

    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toEqual(['storage', 'activeTab']);
    expect(manifest.background?.type).toBe('module');
    expect(manifest.background?.scripts).toContain('background.js');
    expect(manifest.browser_specific_settings?.gecko?.id).toBe(FIREFOX_ADDON_ID);
    expect(manifest.browser_specific_settings?.gecko?.strict_min_version).toBe('121.0');
    expect(
      manifest.browser_specific_settings?.gecko?.data_collection_permissions?.required
    ).toEqual(['none']);

    // Verify P2-1 content script code-splitting budget (< 350 kB)
    const contentJsBytes = fs.statSync(
      path.join(FIREFOX_EXTENSION_PATH, 'content-scripts', 'content.js')
    ).size;
    expect(contentJsBytes).toBeLessThan(350 * 1024);
    expect(fs.existsSync(path.join(FIREFOX_EXTENSION_PATH, 'scanner-runner.js'))).toBe(true);
  });

  test('boots Firefox MV3 background script with zero warnings, verifies storage, permissions, and extension bundles live in Firefox', async () => {
    expect(session.addonId).toBe(FIREFOX_ADDON_ID);
    expect(session.extensionUuid.length).toBeGreaterThan(10);
    expect(session.backgroundScriptStatus).toBe('RUNNING');
    expect(session.warnings).toEqual([]);

    const rawResult = await session.evaluateInBackground(`
      (async () => {
        const api = typeof browser !== 'undefined' ? browser : chrome;
        const manifest = api.runtime.getManifest();
        await api.storage.local.set({ accessify_ff_e2e_probe: 'verified-mv3' });
        const stored = await api.storage.local.get(['accessify_ff_e2e_probe', 'accessify_settings_v1']);
        await api.storage.local.remove('accessify_ff_e2e_probe');
        const perms = await api.permissions.getAll();
        const [popupRes, optionsRes, onboardingRes, scannerRes] = await Promise.all([
          fetch(api.runtime.getURL('popup.html')),
          fetch(api.runtime.getURL('options.html')),
          fetch(api.runtime.getURL('onboarding.html')),
          fetch(api.runtime.getURL('scanner-runner.js')),
        ]);
        return JSON.stringify({
          manifestVersion: manifest.manifest_version,
          storedProbe: stored.accessify_ff_e2e_probe,
          settingsSchemaVersion: stored.accessify_settings_v1?.schemaVersion ?? null,
          permissions: perms.permissions ?? [],
          popupStatus: popupRes.status,
          optionsStatus: optionsRes.status,
          onboardingStatus: onboardingRes.status,
          scannerStatus: scannerRes.status,
        });
      })()
    `);

    expect(typeof rawResult).toBe('string');
    const summary = JSON.parse(rawResult as string) as {
      manifestVersion: number;
      storedProbe: string;
      settingsSchemaVersion: number | null;
      permissions: string[];
      popupStatus: number;
      optionsStatus: number;
      onboardingStatus: number;
      scannerStatus: number;
    };

    expect(summary.manifestVersion).toBe(3);
    expect(summary.storedProbe).toBe('verified-mv3');
    expect(summary.settingsSchemaVersion).toBe(1);
    expect(summary.permissions).toContain('storage');
    expect(summary.permissions).toContain('activeTab');
    expect(summary.permissions).not.toContain('scripting');
    expect(summary.popupStatus).toBe(200);
    expect(summary.optionsStatus).toBe(200);
    expect(summary.onboardingStatus).toBe(200);
    expect(summary.scannerStatus).toBe(200);

    // Confirm onInstalled launched onboarding.html inside Firefox
    await new Promise((r) => setTimeout(r, 400));
    const tabs = await session.listTabs();
    expect(
      tabs.some((tab) =>
        tab.url?.includes(`moz-extension://${session.extensionUuid}/onboarding.html`)
      )
    ).toBe(true);
  });
});
