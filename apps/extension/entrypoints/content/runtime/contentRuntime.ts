import {
  ACCESSIFY_ROOT_ATTR,
  ExtensionMessageSchema,
  createDefaultSettings,
  extractOrigin,
  type AccessibilityProfile,
  type AccessifySettings,
  type ExtensionMessage,
  type MessageResponse,
  type PageRuntimeStatus,
  type WebsitePreference,
} from '@accessify/core';
import { ChromeMessagingAdapter, ChromeStorageAdapter } from '@accessify/browser-adapters';
import { KeyboardEngine } from '@accessify/keyboard-engine';
import { getBuiltInProfiles, resolveEffectiveSettings } from '@accessify/profiles';
import { ReadingEngine } from '@accessify/reading-engine';
import { ScreenReaderAssistant } from '@accessify/screen-reader-assistant';
import { SettingsRepository } from '@accessify/storage';
import { VisualEngine } from '@accessify/visual-engine';
import { ContentInspectorBridge } from '../inspector/inspectorBridge';
import { ContentPageObserver } from '../observers/pageObserver';
import { ContentRepairManager } from '../repairs/repairManager';
import { ContentScannerBridge } from '../scanner/scannerBridge';
import { FloatingToolbar } from '../toolbar/FloatingToolbar';
import {
  detectBrowserLocale,
  hasLoadedLocale,
  normalizeLocale,
  registerLocaleMessages,
  translate,
  type MessageTree,
  type SupportedLocale,
} from '../../../i18n/core';

export class ContentRuntime {
  private readonly storageAdapter = new ChromeStorageAdapter();
  private readonly messaging = new ChromeMessagingAdapter();
  private readonly settingsRepo = new SettingsRepository(this.storageAdapter);

  private readonly visualEngine: VisualEngine;
  private readonly readingEngine: ReadingEngine;
  private readonly keyboardEngine: KeyboardEngine;
  private readonly screenReader: ScreenReaderAssistant;
  private readonly repairs: ContentRepairManager;
  private readonly inspectorBridge: ContentInspectorBridge;
  private readonly scannerBridge: ContentScannerBridge;
  private readonly pageObserver: ContentPageObserver;
  private readonly toolbar: FloatingToolbar;

  private globalSettings: AccessifySettings = createDefaultSettings();
  private effectiveSettings: AccessifySettings = createDefaultSettings();
  private websitePreference: WebsitePreference | null = null;
  private profiles: AccessibilityProfile[] = getBuiltInProfiles();
  private locale: SupportedLocale = detectBrowserLocale();
  private readonly origin: string;
  private unsubscribeStorage: (() => void) | null = null;
  private highlightHost: HTMLDivElement | null = null;
  private highlightTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly win: Window,
    private readonly doc: Document
  ) {
    this.origin = extractOrigin(win.location.href) ?? 'file://local';
    this.visualEngine = new VisualEngine(doc);
    this.readingEngine = new ReadingEngine(doc);
    this.screenReader = new ScreenReaderAssistant(doc);
    this.keyboardEngine = new KeyboardEngine(doc, {
      onAnnounce: (msg) => this.screenReader.announce(msg),
      delegateRoleEnhancementsToRepairEngine: true,
    });
    this.repairs = new ContentRepairManager(doc, () => {
      this.refreshToolbar();
    });
    this.inspectorBridge = new ContentInspectorBridge(this.repairs.engine);
    this.scannerBridge = new ContentScannerBridge(doc);
    this.pageObserver = new ContentPageObserver(win, doc, () => {
      if (this.effectiveSettings.enabled && this.effectiveSettings.repairs.enabled) {
        this.repairs.runNow();
      }
    });

    this.toolbar = new FloatingToolbar(doc, {
      onPatchSettings: (patch) => {
        void this.messaging.sendMessage({
          type: 'PATCH_SETTINGS',
          payload: { patch },
        });
      },
      onSelectProfile: (profileId) => {
        void this.messaging.sendMessage({
          type: 'APPLY_PROFILE',
          payload: { profileId },
        });
      },
      onRunScan: async () => {
        const report = await this.scannerBridge.runScan(
          this.effectiveSettings,
          this.repairs.getRecords()
        );
        await this.messaging.sendMessage({
          type: 'SAVE_SCAN_REPORT',
          payload: { report },
        });
        this.screenReader.announce(translate(this.locale, 'toolbar.announcements.scanComplete'));
        this.refreshToolbar();
      },
      onApproveAssisted: (repairId) => {
        const res = this.repairs.approveAssisted(repairId);
        if (res) {
          this.screenReader.announce(
            translate(this.locale, 'toolbar.announcements.appliedSuggestion', {
              description: res.description,
            })
          );
          this.refreshToolbar();
        }
      },
      onRollbackRepair: (repairId) => {
        if (this.repairs.rollback(repairId)) {
          this.screenReader.announce(translate(this.locale, 'toolbar.announcements.repairUndone'));
          this.refreshToolbar();
        }
      },
      onResetPage: () => {
        this.resetPageModifications();
        this.screenReader.announce(translate(this.locale, 'toolbar.announcements.pageReset'));
      },
      onToggleSiteDisabled: () => {
        const nextEnabled = !(this.websitePreference?.enabled ?? true);
        void this.messaging.sendMessage({
          type: 'TOGGLE_SITE_ENABLED',
          payload: { origin: this.origin, enabled: nextEnabled },
        });
      },
      onToggleTts: () => {
        if (this.readingEngine.getTtsState().status === 'playing') {
          this.readingEngine.stopSpeech();
        } else {
          this.readingEngine.readPage();
        }
        this.refreshToolbar();
      },
      onToggleReadingMode: () => {
        if (this.readingEngine.isReadingModeActive()) {
          this.readingEngine.closeReadingMode();
        } else {
          this.readingEngine.openReadingMode(() => this.refreshToolbar());
        }
        this.refreshToolbar();
      },
      onHideToolbar: () => {
        void this.messaging.sendMessage({
          type: 'PATCH_SETTINGS',
          payload: { patch: { toolbar: { visible: false } } },
        });
      },
      onChangePosition: (position) => {
        void this.messaging.sendMessage({
          type: 'PATCH_SETTINGS',
          payload: { patch: { toolbar: { position } } },
        });
      },
      onOpenOptions: (section) => {
        void this.messaging.sendMessage({
          type: 'OPEN_OPTIONS_PAGE',
          payload: { section },
        });
      },
      onOpenQuickJump: () => {
        this.keyboardEngine.openQuickJumpDialog('headings');
      },
    });
  }

  async init(): Promise<void> {
    await this.reloadAndApply();

    this.readingEngine.subscribeTts(() => {
      this.refreshToolbar();
    });

    this.unsubscribeStorage = this.settingsRepo.subscribe(() => {
      void this.reloadAndApply();
    });

    this.pageObserver.start();
    this.registerMessageListener();
  }

  private async reloadAndApply(): Promise<void> {
    const [settings, profiles, sitePref, storedLocale] = await Promise.all([
      this.settingsRepo.getSettings(),
      this.settingsRepo.getAllProfiles(),
      this.settingsRepo.getWebsitePreference(this.origin),
      this.settingsRepo.getLocale(),
    ]);
    this.globalSettings = settings;
    this.profiles = profiles;
    this.websitePreference = sitePref;
    this.locale = storedLocale ? normalizeLocale(storedLocale) : detectBrowserLocale();
    await this.ensureContentLocaleLoaded(this.locale);
    this.applyEffectiveSettings();
  }

  private async ensureContentLocaleLoaded(locale: SupportedLocale): Promise<void> {
    if (locale === 'en' || hasLoadedLocale(locale)) return;
    try {
      const res = await this.messaging.sendMessage<MessageTree>({
        type: 'GET_LOCALE_MESSAGES',
        payload: { locale },
      });
      if (res.ok && res.data && typeof res.data === 'object') {
        registerLocaleMessages(locale, res.data);
      }
    } catch {
      // Fall back cleanly to synchronous English bundle
    }
  }

  private applyEffectiveSettings(): void {
    this.effectiveSettings = resolveEffectiveSettings(
      this.globalSettings,
      this.websitePreference,
      this.profiles
    );

    if (!this.effectiveSettings.enabled) {
      this.visualEngine.reset();
      this.readingEngine.reset();
      this.keyboardEngine.reset();
      this.screenReader.reset();
      this.repairs.stop();
      this.refreshToolbar();
      return;
    }

    this.visualEngine.apply(this.effectiveSettings);
    this.readingEngine.apply(this.effectiveSettings);
    this.keyboardEngine.apply(this.effectiveSettings);
    this.screenReader.apply(this.effectiveSettings);
    this.repairs.apply(this.effectiveSettings);
    this.refreshToolbar();
  }

  private resetPageModifications(): void {
    this.clearElementHighlight();
    this.visualEngine.reset();
    this.readingEngine.reset();
    this.keyboardEngine.reset();
    this.screenReader.reset();
    // Stop observer as well as rolling back so repairs do not immediately re-apply on next DOM mutation
    this.repairs.stop();
    this.refreshToolbar();
  }

  private clearElementHighlight(): void {
    if (this.highlightTimer !== null) {
      clearTimeout(this.highlightTimer);
      this.highlightTimer = null;
    }
    this.highlightHost?.remove();
    this.highlightHost = null;
  }

  private highlightElementBySelector(selector: string): boolean {
    this.clearElementHighlight();
    let target: Element | null = null;
    try {
      target = this.doc.querySelector(selector);
    } catch {
      return false;
    }
    if (!target || !this.doc.contains(target)) {
      return false;
    }

    const prefersReduced =
      this.effectiveSettings.cognitive.reduceAnimations ||
      Boolean(this.win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'center',
      });
    }

    const rect = target.getBoundingClientRect();
    const host = this.doc.createElement('div');
    host.setAttribute(ACCESSIFY_ROOT_ATTR, 'element-highlight');
    host.setAttribute('aria-hidden', 'true');
    Object.assign(host.style, {
      position: 'fixed',
      left: `${Math.max(0, rect.left - 4)}px`,
      top: `${Math.max(0, rect.top - 4)}px`,
      width: `${Math.max(16, rect.width + 8)}px`,
      height: `${Math.max(16, rect.height + 8)}px`,
      border: '3px solid #dc2626',
      boxShadow: '0 0 0 4px #ffffff, 0 0 0 7px #2563eb',
      borderRadius: '6px',
      pointerEvents: 'none',
      zIndex: '2147483646',
    });

    (this.doc.body ?? this.doc.documentElement)?.appendChild(host);
    this.highlightHost = host;
    this.screenReader.announce('Highlighted issue target on page.', 'polite', 'essential');

    this.highlightTimer = setTimeout(() => {
      this.clearElementHighlight();
    }, 4000);
    return true;
  }

  private refreshToolbar(): void {
    const siteDisabled = this.websitePreference?.enabled === false;
    const appliedRepairs = this.repairs
      .getRecords()
      .filter((r) => r.status === 'applied' || r.status === 'verified');
    this.toolbar.mount({
      origin: this.origin,
      locale: this.locale,
      settings: this.effectiveSettings,
      siteDisabled,
      profiles: this.profiles,
      appliedRepairsCount: appliedRepairs.length,
      appliedRepairs,
      assistedSuggestions: this.repairs.getAssistedSuggestions(),
      lastReport: this.scannerBridge.getLastReport(),
      ttsState: this.readingEngine.getTtsState(),
      readingModeActive: this.readingEngine.isReadingModeActive(),
    });
  }

  getPageStatus(): PageRuntimeStatus {
    return {
      origin: this.origin,
      inspectable: true,
      enabled: this.effectiveSettings.enabled,
      siteDisabled: this.websitePreference?.enabled === false,
      activeProfileId: this.effectiveSettings.activeProfileId,
      appliedRepairsCount: this.repairs.getAppliedCount(),
      assistedSuggestionsCount: this.repairs.getAssistedSuggestions().length,
      lastScanReport: this.scannerBridge.getLastReport(),
      ttsState: this.readingEngine.getTtsState(),
      readingModeActive: this.readingEngine.isReadingModeActive(),
      toolbarVisible: this.toolbar.isVisible(),
    };
  }

  getInspectorStats() {
    return this.inspectorBridge.getStats();
  }

  private registerMessageListener(): void {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;

    chrome.runtime.onMessage.addListener((rawMessage, sender, sendResponse) => {
      if (chrome.runtime.id && sender.id && sender.id !== chrome.runtime.id) {
        sendResponse({ ok: false, error: 'Unauthorized sender.' } satisfies MessageResponse);
        return false;
      }

      const parsed = ExtensionMessageSchema.safeParse(rawMessage);
      if (!parsed.success) {
        sendResponse({ ok: false, error: 'Malformed content message.' } satisfies MessageResponse);
        return false;
      }

      void this.handleMessage(parsed.data)
        .then((res) => sendResponse(res))
        .catch((error: unknown) => {
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : 'Content script error.',
          } satisfies MessageResponse);
        });

      return true;
    });
  }

  private async handleToggleToolbar(explicitVisible?: boolean): Promise<MessageResponse> {
    if (explicitVisible === false) {
      await this.settingsRepo.patchSettings({ toolbar: { visible: false } });
      await this.reloadAndApply();
      return { ok: true, data: { visible: this.toolbar.isVisible() } };
    }
    if (!this.toolbar.isVisible()) {
      await this.settingsRepo.patchSettings({ toolbar: { visible: true } });
      await this.reloadAndApply();
      this.toolbar.setExpanded(true);
    } else if (explicitVisible === true) {
      this.toolbar.setExpanded(true);
    } else {
      this.toolbar.toggleExpanded();
    }
    return { ok: true, data: { visible: this.toolbar.isVisible() } };
  }

  private async handleMessage(message: ExtensionMessage): Promise<MessageResponse> {
    switch (message.type) {
      case 'SETTINGS_UPDATED_BROADCAST': {
        this.globalSettings = message.payload.settings;
        this.websitePreference = message.payload.websitePreference;
        this.profiles = await this.settingsRepo.getAllProfiles();
        this.applyEffectiveSettings();
        return { ok: true };
      }

      case 'GET_PAGE_STATUS': {
        return { ok: true, data: this.getPageStatus() };
      }

      case 'RUN_SCAN': {
        const report = await this.scannerBridge.runScan(
          this.effectiveSettings,
          this.repairs.getRecords()
        );
        this.screenReader.announce(
          `Accessibility scan found ${report.totalIssues} issue${report.totalIssues === 1 ? '' : 's'}.`
        );
        this.refreshToolbar();
        return { ok: true, data: report };
      }

      case 'RUN_REPAIRS': {
        const result = this.repairs.runNow();
        this.refreshToolbar();
        return { ok: true, data: result };
      }

      case 'APPROVE_ASSISTED_REPAIR': {
        const record = this.repairs.approveAssisted(message.payload.repairId);
        this.refreshToolbar();
        return record
          ? { ok: true, data: record }
          : { ok: false, error: 'Assisted repair not found or already applied.' };
      }

      case 'ROLLBACK_REPAIR': {
        const ok = this.repairs.rollback(message.payload.repairId);
        this.refreshToolbar();
        return { ok };
      }

      case 'GET_REPAIR_RECORDS': {
        return { ok: true, data: this.repairs.getRecords() };
      }

      case 'RESET_PAGE_MODIFICATIONS': {
        this.resetPageModifications();
        return { ok: true };
      }

      case 'TOGGLE_TOOLBAR':
        return this.handleToggleToolbar(message.payload?.visible);

      case 'TTS_CONTROL': {
        switch (message.payload.action) {
          case 'read-page':
            this.readingEngine.readPage();
            break;
          case 'read-selection':
            this.readingEngine.readSelection();
            break;
          case 'pause':
            this.readingEngine.pauseSpeech();
            break;
          case 'resume':
            this.readingEngine.resumeSpeech();
            break;
          case 'stop':
            this.readingEngine.stopSpeech();
            break;
        }
        this.refreshToolbar();
        return { ok: true, data: this.readingEngine.getTtsState() };
      }

      case 'TOGGLE_READING_MODE': {
        const target = message.payload?.enabled ?? !this.readingEngine.isReadingModeActive();
        if (target) {
          this.readingEngine.openReadingMode(() => this.refreshToolbar());
        } else {
          this.readingEngine.closeReadingMode();
        }
        this.refreshToolbar();
        return { ok: true, data: { active: this.readingEngine.isReadingModeActive() } };
      }

      case 'HIGHLIGHT_ELEMENT': {
        const found = this.highlightElementBySelector(message.payload.selector);
        return found
          ? { ok: true }
          : { ok: false, error: 'Target element was not found on the current page.' };
      }

      case 'OPEN_QUICK_JUMP_DIALOG': {
        this.keyboardEngine.openQuickJumpDialog('headings');
        return { ok: true };
      }

      default:
        return { ok: false, error: 'Message not handled by content runtime.' };
    }
  }

  destroy(): void {
    this.unsubscribeStorage?.();
    this.pageObserver.stop();
    this.resetPageModifications();
    this.toolbar.destroy();
  }
}
