import { defineBackground } from 'wxt/utils/define-background';
import {
  ExtensionMessageSchema,
  KEY_COMMANDS,
  extractOrigin,
  isInspectableUrl,
  type AccessibilityReport,
  type ExtensionMessage,
  type MessageResponse,
  type PageRuntimeStatus,
} from '@accessify/core';
import { ChromeStorageAdapter, ChromeTabsAdapter } from '@accessify/browser-adapters';
import { ReportRepository, SettingsRepository } from '@accessify/storage';
import { ensureLocaleLoaded } from '../i18n/loader';
import { authorizeBackgroundMessage } from '../lib/backgroundSecurity';

/**
 * Manifest V3 Background Service Worker.
 * Completely stateless across suspension/restart — every event hydrates directly
 * from persistent extension storage via SettingsRepository & ReportRepository.
 * Runs as an ES module so per-locale JSON chunks are code-split and loaded lazily.
 */
export default defineBackground({
  type: 'module',
  main() {
    const storage = new ChromeStorageAdapter();
    const tabs = new ChromeTabsAdapter();
    const settingsRepo = new SettingsRepository(storage);
    const reportRepo = new ReportRepository(storage);

    async function broadcastSettingsToInspectableTabs(): Promise<void> {
      const [settings, allPrefs, allTabs] = await Promise.all([
        settingsRepo.getSettings(),
        settingsRepo.getWebsitePreferences(),
        tabs.listHttpTabs(),
      ]);

      await Promise.allSettled(
        allTabs
          .filter((tab) => tab.url && isInspectableUrl(tab.url))
          .map(async (tab) => {
            const origin = tab.url ? extractOrigin(tab.url) : null;
            const pref = origin ? (allPrefs[origin] ?? null) : null;
            await tabs.sendMessageToTab(tab.id, {
              type: 'SETTINGS_UPDATED_BROADCAST',
              payload: {
                settings,
                websitePreference: pref,
              },
            });
          })
      );
    }

    async function updateBadgeForTab(tabId: number, status?: PageRuntimeStatus): Promise<void> {
      if (!chrome.action) return;
      try {
        if (!status?.enabled) {
          await chrome.action.setBadgeText({ tabId, text: '' });
          return;
        }
        if (status.appliedRepairsCount > 0) {
          await chrome.action.setBadgeText({
            tabId,
            text: String(Math.min(99, status.appliedRepairsCount)),
          });
          await chrome.action.setBadgeBackgroundColor({ tabId, color: '#2563eb' });
        } else {
          await chrome.action.setBadgeText({ tabId, text: '' });
        }
      } catch {
        // Tab may have closed while updating badge
      }
    }

    async function resolveTargetTabId(requestedTabId?: number): Promise<number | null> {
      if (typeof requestedTabId === 'number') return requestedTabId;
      const active = await tabs.getActiveTab();
      return active?.id ?? null;
    }

    async function handleGetPageStatus(requestedTabId?: number): Promise<MessageResponse> {
      const tabId = await resolveTargetTabId(requestedTabId);
      if (tabId === null) {
        return { ok: false, error: 'No active browser tab found.' };
      }
      const activeTab = await tabs.getActiveTab();
      if (activeTab?.id === tabId && activeTab.url && !isInspectableUrl(activeTab.url)) {
        const settings = await settingsRepo.getSettings();
        const nonInspectable: PageRuntimeStatus = {
          origin: activeTab.url.split('/')[0] || 'browser-internal',
          inspectable: false,
          enabled: settings.enabled,
          siteDisabled: false,
          activeProfileId: settings.activeProfileId,
          appliedRepairsCount: 0,
          assistedSuggestionsCount: 0,
          lastScanReport: null,
          ttsState: {
            supported: false,
            status: 'unsupported',
            progressPercent: 0,
            currentSentence: '',
          },
          readingModeActive: false,
          toolbarVisible: false,
        };
        return { ok: true, data: nonInspectable };
      }
      const res = await tabs.sendMessageToTab<PageRuntimeStatus>(tabId, {
        type: 'GET_PAGE_STATUS',
      });
      if (res.ok && res.data) {
        await updateBadgeForTab(tabId, res.data);
      }
      return res;
    }

    async function handleRunScan(tabId: number | null): Promise<MessageResponse> {
      if (tabId === null) return { ok: false, error: 'No active tab to scan.' };
      const res = await tabs.sendMessageToTab<AccessibilityReport>(tabId, { type: 'RUN_SCAN' });
      if (res.ok && res.data) {
        const settings = await settingsRepo.getSettings();
        if (settings.privacy.storeReportsLocally) {
          await reportRepo.saveReport(res.data, settings.privacy.maxStoredReports);
        }
      }
      return res;
    }

    async function resolveHighlightTabId(
      payload: { tabId?: number; origin?: string },
      enforcedTabId: number | undefined,
      fallbackTabId: number | null
    ): Promise<number | null> {
      if (!payload.origin || enforcedTabId) return fallbackTabId;
      const allTabs = await tabs.listHttpTabs();
      const matchingTab = allTabs.find((t) => t.url && extractOrigin(t.url) === payload.origin);
      if (!matchingTab) return fallbackTabId;
      if (typeof chrome !== 'undefined' && chrome.tabs?.update) {
        try {
          await chrome.tabs.update(matchingTab.id, { active: true });
        } catch {
          // Ignore if window focus cannot change
        }
      }
      return matchingTab.id;
    }

    async function handleMessage(
      message: ExtensionMessage,
      sender: chrome.runtime.MessageSender
    ): Promise<MessageResponse> {
      const auth = authorizeBackgroundMessage(message, sender, chrome.runtime?.id);
      if (!auth.allowed) {
        return { ok: false, error: auth.reason ?? 'Unauthorized message.' };
      }

      const resolveScopedTabId = (payloadTabId?: number): Promise<number | null> =>
        resolveTargetTabId(auth.enforcedTabId ?? payloadTabId ?? sender.tab?.id);

      switch (message.type) {
        case 'GET_SETTINGS': {
          const settings = await settingsRepo.getSettings();
          return { ok: true, data: settings };
        }

        case 'UPDATE_SETTINGS': {
          const saved = await settingsRepo.saveSettings(message.payload.settings);
          await broadcastSettingsToInspectableTabs();
          return { ok: true, data: saved };
        }

        case 'PATCH_SETTINGS': {
          const saved = await settingsRepo.patchSettings(message.payload.patch, {
            enabled: message.payload.enabled,
            activeProfileId: message.payload.activeProfileId,
          });
          await broadcastSettingsToInspectableTabs();
          return { ok: true, data: saved };
        }

        case 'APPLY_PROFILE': {
          const saved = await settingsRepo.applyProfile(
            message.payload.profileId,
            message.payload.origin
          );
          await broadcastSettingsToInspectableTabs();
          return { ok: true, data: saved };
        }

        case 'TOGGLE_SITE_ENABLED': {
          const existing = await settingsRepo.getWebsitePreference(message.payload.origin);
          const saved = await settingsRepo.setWebsitePreference({
            origin: message.payload.origin,
            enabled: message.payload.enabled,
            profileId: existing?.profileId,
            overrides: existing?.overrides,
            disabledRules: existing?.disabledRules ?? [],
            updatedAt: new Date().toISOString(),
          });
          await broadcastSettingsToInspectableTabs();
          return { ok: true, data: saved };
        }

        case 'OPEN_OPTIONS_PAGE': {
          await tabs.openOptionsPage(message.payload?.section);
          return { ok: true };
        }

        case 'GET_LOCALE_MESSAGES': {
          const messages = await ensureLocaleLoaded(message.payload.locale);
          return { ok: true, data: messages };
        }

        case 'GET_PAGE_STATUS': {
          const tabId = await resolveScopedTabId(message.payload?.tabId);
          return handleGetPageStatus(tabId ?? undefined);
        }

        case 'RUN_SCAN': {
          const tabId = await resolveScopedTabId(message.payload?.tabId);
          return handleRunScan(tabId);
        }

        case 'SAVE_SCAN_REPORT': {
          const settings = await settingsRepo.getSettings();
          if (settings.privacy.storeReportsLocally) {
            await reportRepo.saveReport(message.payload.report, settings.privacy.maxStoredReports);
          }
          return { ok: true };
        }

        case 'HIGHLIGHT_ELEMENT': {
          const scopedTabId = await resolveScopedTabId(message.payload.tabId);
          const tabId = await resolveHighlightTabId(
            message.payload,
            auth.enforcedTabId,
            scopedTabId
          );
          if (tabId === null) {
            return { ok: false, error: 'No matching open tab found for this website origin.' };
          }
          return tabs.sendMessageToTab(tabId, message);
        }

        case 'RUN_REPAIRS':
        case 'APPROVE_ASSISTED_REPAIR':
        case 'ROLLBACK_REPAIR':
        case 'RESET_PAGE_MODIFICATIONS':
        case 'TOGGLE_TOOLBAR':
        case 'TTS_CONTROL':
        case 'TOGGLE_READING_MODE':
        case 'GET_REPAIR_RECORDS':
        case 'OPEN_QUICK_JUMP_DIALOG': {
          const tabId = await resolveScopedTabId(message.payload?.tabId);
          if (tabId === null) return { ok: false, error: 'No active tab found.' };
          const res = await tabs.sendMessageToTab(tabId, message);
          const statusRes = await tabs.sendMessageToTab<PageRuntimeStatus>(tabId, {
            type: 'GET_PAGE_STATUS',
          });
          if (statusRes.ok && statusRes.data) {
            await updateBadgeForTab(tabId, statusRes.data);
          }
          return res;
        }

        default:
          return { ok: false, error: 'Unsupported extension message type.' };
      }
    }

    chrome.runtime.onInstalled.addListener((details) => {
      void settingsRepo.getSettings();
      if (details.reason === 'install') {
        void (async () => {
          const completed = await settingsRepo.getOnboardingCompleted();
          if (!completed) {
            const url = chrome.runtime.getURL('onboarding.html');
            await chrome.tabs.create({ url });
          }
        })();
      }
    });

    chrome.runtime.onStartup.addListener(() => {
      void settingsRepo.getSettings();
    });

    chrome.runtime.onMessage.addListener((rawMessage, sender, sendResponse) => {
      const parsed = ExtensionMessageSchema.safeParse(rawMessage);
      if (!parsed.success) {
        sendResponse({
          ok: false,
          error: `Invalid message payload: ${parsed.error.issues[0]?.message ?? 'schema mismatch'}`,
        } satisfies MessageResponse);
        return false;
      }

      void handleMessage(parsed.data, sender)
        .then((response) => sendResponse(response))
        .catch((error: unknown) => {
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : 'Unexpected background error.',
          } satisfies MessageResponse);
        });

      return true;
    });

    chrome.commands?.onCommand.addListener((command) => {
      void (async () => {
        const active = await tabs.getActiveTab();
        if (!active?.url || !isInspectableUrl(active.url)) return;

        if (command === KEY_COMMANDS.toggleToolbar) {
          await tabs.sendMessageToTab(active.id, { type: 'TOGGLE_TOOLBAR' });
        } else if (command === KEY_COMMANDS.toggleExtension) {
          const origin = extractOrigin(active.url);
          if (!origin) return;
          const existing = await settingsRepo.getWebsitePreference(origin);
          const nextEnabled = !(existing?.enabled ?? true);
          await settingsRepo.setWebsitePreference({
            origin,
            enabled: nextEnabled,
            profileId: existing?.profileId,
            overrides: existing?.overrides,
            disabledRules: existing?.disabledRules ?? [],
            updatedAt: new Date().toISOString(),
          });
          await broadcastSettingsToInspectableTabs();
        } else if (command === KEY_COMMANDS.runScan) {
          const res = await tabs.sendMessageToTab<AccessibilityReport>(active.id, {
            type: 'RUN_SCAN',
          });
          if (res.ok && res.data) {
            const settings = await settingsRepo.getSettings();
            if (settings.privacy.storeReportsLocally) {
              await reportRepo.saveReport(res.data, settings.privacy.maxStoredReports);
            }
          }
        } else if (command === KEY_COMMANDS.toggleTts) {
          const statusRes = await tabs.sendMessageToTab<PageRuntimeStatus>(active.id, {
            type: 'GET_PAGE_STATUS',
          });
          const isPlaying = statusRes.data?.ttsState.status === 'playing';
          await tabs.sendMessageToTab(active.id, {
            type: 'TTS_CONTROL',
            payload: { action: isPlaying ? 'stop' : 'read-page' },
          });
        }
      })();
    });
  },
});
