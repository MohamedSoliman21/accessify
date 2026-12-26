import { useCallback, useEffect, useState } from 'react';
import type { AccessibilityReport, OptionsSectionId, PageRuntimeStatus } from '@accessify/core';
import { ChromeMessagingAdapter } from '@accessify/browser-adapters';

const messaging = new ChromeMessagingAdapter();

export interface UseActiveTabStatusResult {
  status: PageRuntimeStatus | null;
  loading: boolean;
  scanning: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  runScan: () => Promise<AccessibilityReport | null>;
  runRepairs: () => Promise<void>;
  resetPage: () => Promise<void>;
  toggleToolbar: () => Promise<void>;
  toggleSiteEnabled: (enabled: boolean) => Promise<void>;
  toggleReadingMode: () => Promise<void>;
  controlTts: (
    action: 'read-page' | 'read-selection' | 'pause' | 'resume' | 'stop'
  ) => Promise<void>;
  openOptions: (section?: OptionsSectionId) => Promise<void>;
}

export function useActiveTabStatus(): UseActiveTabStatusResult {
  const [status, setStatus] = useState<PageRuntimeStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await messaging.sendMessage<PageRuntimeStatus>({ type: 'GET_PAGE_STATUS' });
    if (res.ok && res.data) {
      setStatus(res.data);
    } else {
      setError(res.error ?? 'Active tab cannot be inspected (e.g., browser internal page).');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const runScan = useCallback(async () => {
    setScanning(true);
    setError(null);
    const res = await messaging.sendMessage<AccessibilityReport>({ type: 'RUN_SCAN' });
    setScanning(false);
    if (res.ok && res.data) {
      await refresh();
      return res.data;
    }
    setError(res.error ?? 'Unable to scan this page.');
    return null;
  }, [refresh]);

  const runRepairs = useCallback(async () => {
    await messaging.sendMessage({ type: 'RUN_REPAIRS' });
    await refresh();
  }, [refresh]);

  const resetPage = useCallback(async () => {
    await messaging.sendMessage({ type: 'RESET_PAGE_MODIFICATIONS' });
    await refresh();
  }, [refresh]);

  const toggleToolbar = useCallback(async () => {
    await messaging.sendMessage({ type: 'TOGGLE_TOOLBAR' });
    await refresh();
  }, [refresh]);

  const toggleSiteEnabled = useCallback(
    async (enabled: boolean) => {
      if (!status?.origin) return;
      await messaging.sendMessage({
        type: 'TOGGLE_SITE_ENABLED',
        payload: { origin: status.origin, enabled },
      });
      await refresh();
    },
    [status?.origin, refresh]
  );

  const toggleReadingMode = useCallback(async () => {
    await messaging.sendMessage({ type: 'TOGGLE_READING_MODE' });
    await refresh();
  }, [refresh]);

  const controlTts = useCallback(
    async (action: 'read-page' | 'read-selection' | 'pause' | 'resume' | 'stop') => {
      await messaging.sendMessage({ type: 'TTS_CONTROL', payload: { action } });
      await refresh();
    },
    [refresh]
  );

  const openOptions = useCallback(async (section?: OptionsSectionId) => {
    await messaging.sendMessage({ type: 'OPEN_OPTIONS_PAGE', payload: { section } });
  }, []);

  return {
    status,
    loading,
    scanning,
    error,
    refresh,
    runScan,
    runRepairs,
    resetPage,
    toggleToolbar,
    toggleSiteEnabled,
    toggleReadingMode,
    controlTts,
    openOptions,
  };
}
