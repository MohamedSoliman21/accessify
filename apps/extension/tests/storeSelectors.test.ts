import { describe, expect, it } from 'vitest';
import { AUTOMATED_SCAN_DISCLAIMER, createDefaultSettings } from '@accessify/core';
import { useAccessifyStore } from '../stores/useAccessifyStore';

describe('Granular Zustand store selector isolation', () => {
  it('does not notify settings-only subscribers when unrelated slices (reports/websitePreferences) change', () => {
    let settingsNotifications = 0;
    let reportsNotifications = 0;

    let prevSettings = useAccessifyStore.getState().settings;
    let prevReports = useAccessifyStore.getState().reports;

    const unsubSettings = useAccessifyStore.subscribe((state) => {
      if (state.settings !== prevSettings) {
        prevSettings = state.settings;
        settingsNotifications += 1;
      }
    });

    const unsubReports = useAccessifyStore.subscribe((state) => {
      if (state.reports !== prevReports) {
        prevReports = state.reports;
        reportsNotifications += 1;
      }
    });

    useAccessifyStore.setState({
      reports: [
        {
          id: 'rep_sel_1',
          origin: 'https://example.com',
          pageTitle: 'Selector Test',
          timestamp: new Date().toISOString(),
          durationMs: 12,
          totalIssues: 0,
          issuesBySeverity: { critical: 0, serious: 0, moderate: 0, minor: 0 },
          issues: [],
          needsReviewCount: 0,
          needsReviewIssues: [],
          passedChecksCount: 4,
          fixedCount: 0,
          unresolvedCount: 0,
          manualVerificationItems: [],
          limitations: { closedShadowRootsDetected: 0, crossOriginFramesDetected: 0, notes: [] },
          disclaimer: AUTOMATED_SCAN_DISCLAIMER,
        },
      ],
    });

    expect(reportsNotifications).toBe(1);
    expect(settingsNotifications).toBe(0);

    // Updating settings notifies settings subscribers but not reports subscribers
    useAccessifyStore.setState({
      settings: {
        ...createDefaultSettings(),
        enabled: false,
      },
    });
    expect(settingsNotifications).toBe(1);
    expect(reportsNotifications).toBe(1);

    unsubSettings();
    unsubReports();
    useAccessifyStore.setState({ settings: createDefaultSettings(), reports: [] });
  });
});
