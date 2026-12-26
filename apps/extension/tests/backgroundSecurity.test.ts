import { describe, expect, it } from 'vitest';
import { AUTOMATED_SCAN_DISCLAIMER, createDefaultSettings } from '@accessify/core';
import { authorizeBackgroundMessage } from '../lib/backgroundSecurity';

describe('MV3 Background Service Worker Privilege Boundary Security', () => {
  const RUNTIME_ID = 'accessify-ext-id';

  it('rejects messages from foreign or mismatched extension IDs', () => {
    const res = authorizeBackgroundMessage(
      { type: 'GET_SETTINGS' },
      { id: 'evil-extension-id' },
      RUNTIME_ID
    );
    expect(res.allowed).toBe(false);
  });

  it('allows trusted extension pages (no sender.tab) to update global settings and target tabs', () => {
    const res = authorizeBackgroundMessage(
      { type: 'UPDATE_SETTINGS', payload: { settings: createDefaultSettings() } },
      { id: RUNTIME_ID },
      RUNTIME_ID
    );
    expect(res.allowed).toBe(true);
    expect(res.enforcedTabId).toBeUndefined();
  });

  it('blocks content scripts from overwriting global settings or modifying privacy/enabled flags', () => {
    const sender = { id: RUNTIME_ID, tab: { id: 10, url: 'https://site.example/page' } };

    expect(
      authorizeBackgroundMessage(
        { type: 'UPDATE_SETTINGS', payload: { settings: createDefaultSettings() } },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(false);

    expect(
      authorizeBackgroundMessage(
        {
          type: 'PATCH_SETTINGS',
          payload: { patch: { privacy: { storeReportsLocally: false } } },
        },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(false);

    expect(
      authorizeBackgroundMessage(
        { type: 'PATCH_SETTINGS', payload: { patch: {}, enabled: false } },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(false);

    // Non-privileged visual toolbar patch is allowed
    expect(
      authorizeBackgroundMessage(
        { type: 'PATCH_SETTINGS', payload: { patch: { visual: { fontSizeScale: 120 } } } },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(true);
  });

  it('prevents content scripts from tampering with other origins or probing other tabs', () => {
    const sender = { id: RUNTIME_ID, tab: { id: 10, url: 'https://untrusted.example/article' } };

    // Cross-origin TOGGLE_SITE_ENABLED blocked
    expect(
      authorizeBackgroundMessage(
        {
          type: 'TOGGLE_SITE_ENABLED',
          payload: { origin: 'https://bank.example', enabled: false },
        },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(false);

    // Same-origin TOGGLE_SITE_ENABLED allowed
    expect(
      authorizeBackgroundMessage(
        {
          type: 'TOGGLE_SITE_ENABLED',
          payload: { origin: 'https://untrusted.example', enabled: false },
        },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(true);

    // Cross-tab targeting blocked
    expect(
      authorizeBackgroundMessage(
        { type: 'GET_PAGE_STATUS', payload: { tabId: 99 } },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(false);

    // Same-tab scoping enforces sender tab id
    const ownStatus = authorizeBackgroundMessage({ type: 'GET_PAGE_STATUS' }, sender, RUNTIME_ID);
    expect(ownStatus.allowed).toBe(true);
    expect(ownStatus.enforcedTabId).toBe(10);

    // Cross-origin report spoofing blocked
    const fakeReport = {
      id: 'rep_1',
      origin: 'https://bank.example',
      pageTitle: 'Spoofed',
      timestamp: new Date().toISOString(),
      durationMs: 10,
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
    };
    expect(
      authorizeBackgroundMessage(
        { type: 'SAVE_SCAN_REPORT', payload: { report: fakeReport } },
        sender,
        RUNTIME_ID
      ).allowed
    ).toBe(false);
  });
});
