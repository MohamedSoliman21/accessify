import {
  ACCESSIFY_ROOT_ATTR,
  type AccessibilityProfile,
  type AccessibilityReport,
  type AccessifySettings,
  type OptionsSectionId,
  type RepairRecord,
  type SettingsPatch,
  type ThemeMode,
  type ToolbarPosition,
  type TtsPlaybackState,
} from '@accessify/core';
import {
  createTranslator,
  getLocaleDir,
  localizeProfile,
  type SupportedLocale,
  type TranslateFn,
} from '../../../i18n/core';

const TOOLBAR_HOST_ID = 'accessify-floating-toolbar-host';

export interface FloatingToolbarViewModel {
  origin: string;
  locale?: SupportedLocale;
  settings: AccessifySettings;
  siteDisabled: boolean;
  profiles: AccessibilityProfile[];
  appliedRepairsCount: number;
  appliedRepairs?: RepairRecord[];
  assistedSuggestions: RepairRecord[];
  lastReport: AccessibilityReport | null;
  ttsState: TtsPlaybackState;
  readingModeActive: boolean;
}

export interface FloatingToolbarActions {
  onPatchSettings: (patch: SettingsPatch) => void;
  onSelectProfile: (profileId: string) => void;
  onRunScan: () => Promise<void>;
  onApproveAssisted: (repairId: string) => void;
  onRollbackRepair?: (repairId: string) => void;
  onResetPage: () => void;
  onToggleSiteDisabled: () => void;
  onToggleTts: () => void;
  onToggleReadingMode: () => void;
  onHideToolbar: () => void;
  onChangePosition: (pos: ToolbarPosition) => void;
  onOpenOptions: (section?: OptionsSectionId) => void;
  onOpenQuickJump?: () => void;
}

const POSITION_STYLES: Record<ToolbarPosition, Record<string, string>> = {
  'bottom-right': { bottom: '20px', right: '20px', top: 'auto', left: 'auto' },
  'bottom-left': { bottom: '20px', left: '20px', top: 'auto', right: 'auto' },
  'top-right': { top: '20px', right: '20px', bottom: 'auto', left: 'auto' },
  'top-left': { top: '20px', left: '20px', bottom: 'auto', right: 'auto' },
};

/**
 * Isolated Shadow DOM Floating Accessibility Toolbar (Module J).
 * Completely insulated from host page CSS/JS, keyboard-accessible, repositionable,
 * localized with RTL support, and WCAG 2.2 AA compliant.
 */
export class FloatingToolbar {
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private expanded = false;
  private initializedExpansion = false;
  private darkMode = false;
  private initializedTheme = false;
  private openDropdownId: string | null = null;
  private scanning = false;
  private currentVm: FloatingToolbarViewModel | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;
  private outsideClickHandler: ((e: MouseEvent) => void) | null = null;

  constructor(
    private readonly doc: Document,
    private readonly actions: FloatingToolbarActions
  ) {}

  mount(vm: FloatingToolbarViewModel): void {
    this.currentVm = vm;
    if (!vm.settings.toolbar.visible) {
      this.destroy();
      return;
    }

    if (!this.initializedExpansion) {
      this.expanded = !vm.settings.toolbar.minimized;
      this.initializedExpansion = true;
    }

    if (!this.initializedTheme) {
      const win = this.doc.defaultView;
      this.darkMode = win?.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
      this.initializedTheme = true;
    }

    if (!this.host || !this.doc.contains(this.host)) {
      this.createHost(vm.settings.toolbar.position);
    } else {
      this.applyPosition(vm.settings.toolbar.position);
    }

    this.render();
  }

  setExpanded(expanded: boolean): void {
    this.expanded = expanded;
    this.render(expanded ? 'close-btn' : 'fab');
  }

  toggleExpanded(): void {
    this.expanded = !this.expanded;
    this.render(this.expanded ? 'close-btn' : 'fab');
  }

  isVisible(): boolean {
    return this.host !== null && this.doc.contains(this.host);
  }

  setDarkMode(dark: boolean): void {
    this.darkMode = dark;
    this.initializedTheme = true;
    this.render();
  }

  isDarkMode(): boolean {
    return this.darkMode;
  }

  destroy(): void {
    if (this.keydownHandler) {
      this.doc.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    if (this.outsideClickHandler) {
      this.doc.removeEventListener('click', this.outsideClickHandler);
      this.outsideClickHandler = null;
    }
    this.doc.getElementById(TOOLBAR_HOST_ID)?.remove();
    this.host = null;
    this.shadow = null;
    this.expanded = false;
    this.openDropdownId = null;
    this.initializedExpansion = false;
  }

  private createHost(position: ToolbarPosition): void {
    const prevExpanded = this.expanded;
    const prevInit = this.initializedExpansion;
    this.destroy();
    this.expanded = prevExpanded;
    this.initializedExpansion = prevInit;

    const host = this.doc.createElement('div');
    host.id = TOOLBAR_HOST_ID;
    host.setAttribute(ACCESSIFY_ROOT_ATTR, 'toolbar');
    Object.assign(host.style, {
      position: 'fixed',
      zIndex: '2147483643',
      ...POSITION_STYLES[position],
    });

    const shadow = host.attachShadow({ mode: 'open' });
    (this.doc.body ?? this.doc.documentElement)?.appendChild(host);
    this.host = host;
    this.shadow = shadow;

    this.keydownHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.expanded) {
        if (this.openDropdownId) {
          const triggerKey = `${this.openDropdownId}-trigger`;
          this.openDropdownId = null;
          this.render(triggerKey);
          return;
        }
        this.expanded = false;
        this.render('fab');
      }
    };
    this.doc.addEventListener('keydown', this.keydownHandler);

    this.outsideClickHandler = (e: MouseEvent) => {
      if (!this.openDropdownId || !this.host) return;
      const path = e.composedPath();
      const clickedDropdown = path.some(
        (node) => node instanceof HTMLElement && node.dataset?.tbDropdownId === this.openDropdownId
      );
      if (!clickedDropdown) {
        this.openDropdownId = null;
        this.render();
      }
    };
    this.doc.addEventListener('click', this.outsideClickHandler);
  }

  private createBrandMark(size = 18): SVGSVGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = this.doc.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.flexShrink = '0';

    const legs = this.doc.createElementNS(ns, 'path');
    legs.setAttribute(
      'd',
      'M27.4 23.4C28.2 21.6 30 20.5 32 20.5C34 20.5 35.8 21.6 36.6 23.4L52.6 53.5C53.5 55.3 52.2 57.5 50.2 57.5H43.4C41.9 57.5 40.6 56.6 40 55.2L32 37.6L24 55.2C23.4 56.6 22.1 57.5 20.6 57.5H13.8C11.8 57.5 10.5 55.3 11.4 53.5L27.4 23.4Z'
    );
    legs.setAttribute('fill', '#F2F7F6');

    const arms = this.doc.createElementNS(ns, 'path');
    arms.setAttribute(
      'd',
      'M8.55 28.54C6.88 27.47 6.39 25.25 7.46 23.58C8.53 21.91 10.75 21.42 12.42 22.49C18.57 26.43 25.09 28.2 32 28.2C38.91 28.2 45.43 26.43 51.58 22.49C53.25 21.42 55.47 21.91 56.54 23.58C57.61 25.25 57.12 27.47 55.45 28.54C48.17 33.21 40.31 35.4 32 35.4C23.69 35.4 15.83 33.21 8.55 28.54Z'
    );
    arms.setAttribute('fill', '#30DFCF');

    const node = this.doc.createElementNS(ns, 'circle');
    node.setAttribute('cx', '32');
    node.setAttribute('cy', '11.5');
    node.setAttribute('r', '6.2');
    node.setAttribute('fill', '#30DFCF');

    svg.append(legs, arms, node);
    return svg;
  }

  private buildHeader(vm: FloatingToolbarViewModel, t: TranslateFn): HTMLElement {
    const header = this.doc.createElement('div');
    header.className = 'header';
    const brandRow = this.doc.createElement('div');
    brandRow.style.display = 'flex';
    brandRow.style.alignItems = 'center';
    brandRow.style.gap = '9px';
    const titleWrap = this.doc.createElement('div');
    const title = this.doc.createElement('h2');
    title.className = 'header-title';
    title.textContent = t('toolbar.title');
    const sub = this.doc.createElement('p');
    sub.className = 'header-sub';
    sub.textContent = vm.siteDisabled
      ? t('toolbar.disabledSuffix', { origin: vm.origin })
      : vm.origin;
    titleWrap.append(title, sub);
    brandRow.append(this.createBrandMark(20), titleWrap);

    const headerActions = this.doc.createElement('div');
    headerActions.style.display = 'flex';
    headerActions.style.alignItems = 'center';
    headerActions.style.gap = '6px';

    const themeBtn = this.doc.createElement('button');
    themeBtn.type = 'button';
    themeBtn.className = 'icon-btn theme-btn';
    themeBtn.dataset.tbFocusKey = 'theme-toggle';
    themeBtn.setAttribute('aria-pressed', String(this.darkMode));
    themeBtn.setAttribute(
      'aria-label',
      this.darkMode ? 'Switch toolbar to light mode' : 'Switch toolbar to dark mode'
    );
    themeBtn.title = this.darkMode ? 'Light mode' : 'Dark mode';
    themeBtn.textContent = this.darkMode ? '☀' : '☾';
    themeBtn.addEventListener('click', () => {
      this.darkMode = !this.darkMode;
      this.initializedTheme = true;
      this.render('theme-toggle');
    });

    const hideBtn = this.doc.createElement('button');
    hideBtn.type = 'button';
    hideBtn.className = 'icon-btn';
    hideBtn.dataset.tbFocusKey = 'hide-btn';
    hideBtn.setAttribute('aria-label', t('toolbar.hideAria'));
    hideBtn.title = t('toolbar.hide');
    hideBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';
    hideBtn.addEventListener('click', () => this.actions.onHideToolbar());

    const closeBtn = this.doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.dataset.tbFocusKey = 'close-btn';
    closeBtn.setAttribute('aria-label', t('toolbar.closeAria'));
    closeBtn.title = t('toolbar.close');
    closeBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    closeBtn.addEventListener('click', () => {
      this.openDropdownId = null;
      this.expanded = false;
      this.render('fab');
    });
    headerActions.append(themeBtn, hideBtn, closeBtn);
    header.append(brandRow, headerActions);
    return header;
  }

  private renderCollapsedFab(
    wrapper: HTMLElement,
    vm: FloatingToolbarViewModel,
    t: TranslateFn
  ): void {
    const fab = this.doc.createElement('button');
    fab.type = 'button';
    fab.className = 'fab';
    fab.dataset.tbFocusKey = 'fab';
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-label', t('toolbar.openAria'));
    fab.title = t('common.appName');
    fab.append(this.createBrandMark(18));
    if (vm.appliedRepairsCount > 0) {
      const badge = this.doc.createElement('span');
      badge.className = 'fab-badge';
      badge.textContent = String(vm.appliedRepairsCount);
      fab.appendChild(badge);
    }
    fab.addEventListener('click', () => {
      this.expanded = true;
      this.render('close-btn');
    });
    wrapper.appendChild(fab);
  }

  private applyPosition(position: ToolbarPosition): void {
    if (!this.host) return;
    Object.assign(this.host.style, POSITION_STYLES[position]);
  }

  private render(explicitFocusKey?: string): void {
    if (!this.shadow || !this.currentVm) return;
    // Preserve keyboard focus and scroll position inside Shadow DOM across live re-renders
    const activeShadowEl = this.shadow.activeElement as HTMLElement | null;
    const focusKeyToRestore = explicitFocusKey ?? activeShadowEl?.dataset?.tbFocusKey;
    const prevScrollTop = this.shadow.querySelector<HTMLElement>('.panel')?.scrollTop ?? 0;

    const vm = this.currentVm;
    const locale: SupportedLocale = vm.locale ?? 'en';
    const t = createTranslator(locale);
    const dir = getLocaleDir(locale);
    this.shadow.textContent = '';

    const style = this.doc.createElement('style');
    style.textContent = `
      :host { all: initial; font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
      * { box-sizing: border-box; }
      .tb-root[data-theme="light"] {
        --tb-panel-bg: #ffffff;
        --tb-section-bg: #f6f8f7;
        --tb-surface: #ffffff;
        --tb-surface-hover: #e3f6f4;
        --tb-text: #0e171a;
        --tb-text-sec: #3c5055;
        --tb-border: #d6e0dd;
        --tb-border-strong: #a7b8b5;
        --tb-primary: #086c68;
        --tb-primary-hover: #065552;
        --tb-primary-on: #ffffff;
        --tb-primary-soft: #e3f6f4;
        --tb-primary-soft-border: #9be7e0;
        --tb-primary-soft-text: #065552;
        --tb-danger-bg: #fdecee;
        --tb-danger-border: #e5949c;
        --tb-danger-text: #b81d2c;
        --tb-danger-hover: #fbd8dc;
        --tb-focus: #086c68;
        --tb-focus-halo: #ffffff;
        --tb-shadow: 0 18px 42px rgba(11, 16, 18, 0.24);
        --tb-menu-shadow: 0 12px 28px rgba(11, 16, 18, 0.18);
      }
      .tb-root[data-theme="dark"] {
        --tb-panel-bg: #12191c;
        --tb-section-bg: #182226;
        --tb-surface: #1f2c31;
        --tb-surface-hover: #0d2b2a;
        --tb-text: #f2f7f6;
        --tb-text-sec: #b2c5c3;
        --tb-border: #253439;
        --tb-border-strong: #465d63;
        --tb-primary: #30dfcf;
        --tb-primary-hover: #5cead9;
        --tb-primary-on: #051a19;
        --tb-primary-soft: #0d2b2a;
        --tb-primary-soft-border: #1e5a57;
        --tb-primary-soft-text: #30dfcf;
        --tb-danger-bg: #341318;
        --tb-danger-border: #8e2a37;
        --tb-danger-text: #ff6e7a;
        --tb-danger-hover: #471a21;
        --tb-focus: #30dfcf;
        --tb-focus-halo: #0b1012;
        --tb-shadow: 0 20px 48px rgba(0, 0, 0, 0.58);
        --tb-menu-shadow: 0 14px 32px rgba(0, 0, 0, 0.55);
      }
      .fab {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 9999px;
        border: 2px solid #30dfcf;
        background: #0e171a;
        color: #f2f7f6;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 10px 26px rgba(11, 16, 18, 0.34);
      }
      .fab:hover { background: #182226; }
      .fab:focus-visible, button:focus-visible, [role="option"]:focus-visible {
        outline: 2.5px solid var(--tb-focus);
        outline-offset: 2px;
        box-shadow: 0 0 0 2px var(--tb-focus-halo), 0 0 0 4.5px var(--tb-focus);
      }
      .fab-badge {
        background: #30dfcf;
        color: #051a19;
        border-radius: 9999px;
        padding: 1px 7px;
        font-size: 11px;
        font-weight: 800;
      }
      .panel {
        width: 344px;
        max-height: 82vh;
        overflow-y: auto;
        scrollbar-width: none;
        -ms-overflow-style: none;
        background: var(--tb-panel-bg);
        color: var(--tb-text);
        border: 1px solid var(--tb-border);
        border-radius: 16px;
        box-shadow: var(--tb-shadow);
        font-size: 13px;
      }
      .panel::-webkit-scrollbar,
      .dropdown-menu::-webkit-scrollbar {
        display: none;
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px;
        background: #0b1012;
        color: #f2f7f6;
        border-radius: 15px 15px 0 0;
        border-bottom: 1px solid #223035;
      }
      .header-title { font-size: 14px; font-weight: 700; margin: 0; color: #f2f7f6; }
      .header-sub { font-size: 11px; color: #b2c5c3; margin: 2px 0 0; }
      .icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        padding: 0;
        background: #182226;
        color: #f2f7f6;
        border: 1px solid #354950;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
      }
      .icon-btn svg { display: block; }
      .icon-btn:hover { background: #233137; border-color: #637e83; }
      .theme-btn {
        color: #30dfcf;
      }
      .body { padding: 12px 14px; display: flex; flex-direction: column; gap: 12px; }
      .section {
        border: 1px solid var(--tb-border);
        border-radius: 12px;
        padding: 10px 12px;
        background: var(--tb-section-bg);
      }
      .section-title {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--tb-text-sec);
        margin: 0 0 8px;
      }
      .field-label {
        display: block;
        font-size: 12px;
        font-weight: 600;
        color: var(--tb-text);
        margin-bottom: 4px;
      }
      .dropdown {
        position: relative;
      }
      .dropdown-trigger {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 9px;
        border: 1px solid var(--tb-border-strong);
        background: var(--tb-surface);
        color: var(--tb-text);
        font-size: 12.5px;
        font-weight: 600;
        text-align: start;
        cursor: pointer;
        transition: border-color 120ms ease, background-color 120ms ease;
      }
      .dropdown-trigger:hover,
      .dropdown-trigger[aria-expanded="true"] {
        border-color: var(--tb-primary);
        background: var(--tb-surface-hover);
      }
      .dropdown-chevron {
        width: 14px;
        height: 14px;
        flex-shrink: 0;
        color: var(--tb-primary);
        transition: transform 140ms ease;
      }
      .dropdown-trigger[aria-expanded="true"] .dropdown-chevron {
        transform: rotate(180deg);
      }
      .dropdown-menu {
        position: absolute;
        left: 0;
        right: 0;
        top: calc(100% + 5px);
        z-index: 30;
        margin: 0;
        padding: 4px;
        list-style: none;
        max-height: 196px;
        overflow-y: auto;
        scrollbar-width: none;
        -ms-overflow-style: none;
        border-radius: 10px;
        border: 1px solid var(--tb-border-strong);
        background: var(--tb-panel-bg);
        box-shadow: var(--tb-menu-shadow);
      }
      .dropdown-option {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 9px;
        border-radius: 7px;
        font-size: 12.5px;
        font-weight: 500;
        color: var(--tb-text);
        cursor: pointer;
      }
      .dropdown-option:hover,
      .dropdown-option:focus-visible {
        background: var(--tb-surface-hover);
      }
      .dropdown-option[aria-selected="true"] {
        background: var(--tb-primary-soft);
        color: var(--tb-primary-soft-text);
        font-weight: 700;
      }
      .dropdown-check {
        font-size: 12px;
        font-weight: 800;
        color: var(--tb-primary);
      }
      .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 7px 10px;
        border-radius: 8px;
        border: 1px solid var(--tb-border-strong);
        background: var(--tb-surface);
        color: var(--tb-text);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .btn:hover { background: var(--tb-surface-hover); border-color: var(--tb-primary); }
      .btn[aria-pressed="true"] {
        background: var(--tb-primary);
        border-color: var(--tb-primary);
        color: var(--tb-primary-on);
      }
      .btn-primary {
        background: var(--tb-primary);
        border-color: var(--tb-primary);
        color: var(--tb-primary-on);
      }
      .btn-primary:hover { background: var(--tb-primary-hover); border-color: var(--tb-primary-hover); }
      .btn-danger {
        background: var(--tb-danger-bg);
        border-color: var(--tb-danger-border);
        color: var(--tb-danger-text);
      }
      .btn-danger:hover { background: var(--tb-danger-hover); }
      .stat-pill {
        background: var(--tb-primary-soft);
        color: var(--tb-primary-soft-text);
        border: 1px solid var(--tb-primary-soft-border);
        border-radius: 8px;
        padding: 4px 8px;
        font-size: 11px;
        font-weight: 700;
      }
      .scan-summary {
        margin: 8px 0 0;
        font-size: 12px;
        color: var(--tb-text-sec);
      }
      .repairs-summary {
        cursor: pointer;
        font-size: 11px;
        font-weight: 700;
        color: var(--tb-primary);
      }
      .assisted-item {
        background: var(--tb-surface);
        border: 1px solid var(--tb-border);
        border-radius: 8px;
        padding: 8px;
        margin-top: 6px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .assisted-desc { font-size: 11px; color: var(--tb-text-sec); }
      .footer {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px 14px 12px;
        border-top: 1px solid var(--tb-border);
      }
    `;
    this.shadow.appendChild(style);

    const wrapper = this.doc.createElement('div');
    wrapper.className = 'tb-root';
    wrapper.dataset.theme = this.darkMode ? 'dark' : 'light';
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', t('toolbar.regionAria'));
    wrapper.setAttribute('dir', dir);
    wrapper.setAttribute('lang', locale);

    if (!this.expanded) {
      this.renderCollapsedFab(wrapper, vm, t);
      this.shadow.appendChild(wrapper);
      this.restoreFocus(focusKeyToRestore);
      return;
    }

    const panel = this.doc.createElement('div');
    panel.className = 'panel';

    const header = this.buildHeader(vm, t);

    const body = this.doc.createElement('div');
    body.className = 'body';

    // 1. Profile & Position Section (Custom Branded Accessible Dropdowns)
    const profileSection = this.makeSection(t('toolbar.sections.profilePosition'));
    const profileDropdown = this.makeBrandedDropdown({
      id: 'acc-tb-profile',
      labelText: t('toolbar.labels.activePreset'),
      options: vm.profiles.map((p) => ({
        value: p.id,
        label: localizeProfile(p, locale).name,
      })),
      selectedValue: vm.settings.activeProfileId,
      onSelect: (value) => this.actions.onSelectProfile(value),
    });

    const corners: Array<{ value: ToolbarPosition; label: string }> = [
      { value: 'bottom-right', label: t('positions.bottom-right') },
      { value: 'bottom-left', label: t('positions.bottom-left') },
      { value: 'top-right', label: t('positions.top-right') },
      { value: 'top-left', label: t('positions.top-left') },
    ];
    const posDropdown = this.makeBrandedDropdown({
      id: 'acc-tb-position',
      labelText: t('toolbar.labels.toolbarPosition'),
      options: corners,
      selectedValue: vm.settings.toolbar.position,
      marginTop: '8px',
      onSelect: (value) => this.actions.onChangePosition(value as ToolbarPosition),
    });
    profileSection.append(profileDropdown, posDropdown);
    body.appendChild(profileSection);

    // 2. Quick Visual & Reading Controls
    const quickSection = this.makeSection(t('toolbar.sections.quickControls'));
    const fontRow = this.doc.createElement('div');
    fontRow.className = 'row';
    fontRow.style.marginBottom = '8px';
    const fontLabel = this.doc.createElement('span');
    fontLabel.textContent = t('toolbar.labels.textSize', {
      scale: vm.settings.visual.fontSizeScale,
    });
    fontLabel.style.fontWeight = '600';

    const fontBtns = this.doc.createElement('div');
    fontBtns.style.display = 'flex';
    fontBtns.style.gap = '4px';
    fontBtns.setAttribute('dir', 'ltr');
    const decBtn = this.makeBtn(
      'A-',
      'btn',
      () =>
        this.actions.onPatchSettings({
          visual: { fontSizeScale: Math.max(80, vm.settings.visual.fontSizeScale - 10) },
        }),
      'font-dec'
    );
    decBtn.setAttribute('aria-label', `A- ${t('toolbar.buttons.decreaseTextSize')}`);
    const resetFontBtn = this.makeBtn(
      '100%',
      'btn',
      () => this.actions.onPatchSettings({ visual: { fontSizeScale: 100 } }),
      'font-reset'
    );
    resetFontBtn.setAttribute('aria-label', t('toolbar.buttons.resetTextSize'));
    const incBtn = this.makeBtn(
      'A+',
      'btn',
      () =>
        this.actions.onPatchSettings({
          visual: { fontSizeScale: Math.min(200, vm.settings.visual.fontSizeScale + 10) },
        }),
      'font-inc'
    );
    incBtn.setAttribute('aria-label', `A+ ${t('toolbar.buttons.increaseTextSize')}`);
    fontBtns.append(decBtn, resetFontBtn, incBtn);
    fontRow.append(fontLabel, fontBtns);

    const grid = this.doc.createElement('div');
    grid.className = 'grid2';

    const nextTheme: ThemeMode =
      vm.settings.visual.theme === 'high-contrast' ? 'default' : 'high-contrast';
    const contrastBtn = this.makeToggleBtn(
      t('toolbar.buttons.highContrast'),
      vm.settings.visual.theme === 'high-contrast',
      () => this.actions.onPatchSettings({ visual: { theme: nextTheme } }),
      'toggle-contrast'
    );
    const linksBtn = this.makeToggleBtn(
      t('toolbar.buttons.highlightLinks'),
      vm.settings.visual.highlightLinks,
      () =>
        this.actions.onPatchSettings({
          visual: { highlightLinks: !vm.settings.visual.highlightLinks },
        }),
      'toggle-links'
    );
    const motionBtn = this.makeToggleBtn(
      t('toolbar.buttons.reduceMotion'),
      vm.settings.cognitive.reduceAnimations,
      () =>
        this.actions.onPatchSettings({
          cognitive: { reduceAnimations: !vm.settings.cognitive.reduceAnimations },
        }),
      'toggle-motion'
    );
    const rulerBtn = this.makeToggleBtn(
      t('toolbar.buttons.readingRuler'),
      vm.settings.reading.readingRuler,
      () =>
        this.actions.onPatchSettings({
          reading: { readingRuler: !vm.settings.reading.readingRuler },
        }),
      'toggle-ruler'
    );
    const readModeBtn = this.makeToggleBtn(
      t('toolbar.buttons.readingMode'),
      vm.readingModeActive,
      () => this.actions.onToggleReadingMode(),
      'toggle-reading-mode'
    );
    const ttsBtn = this.makeToggleBtn(
      vm.ttsState.status === 'playing'
        ? t('toolbar.buttons.stopReading')
        : t('toolbar.buttons.readAloud'),
      vm.ttsState.status === 'playing',
      () => this.actions.onToggleTts(),
      'toggle-tts'
    );

    grid.append(contrastBtn, linksBtn, motionBtn, rulerBtn, readModeBtn, ttsBtn);
    quickSection.append(fontRow, grid);
    body.appendChild(quickSection);

    // 3. Accessibility Scan & Repairs Section
    const reportSection = this.makeSection(t('toolbar.sections.pageAccessibility'));
    const statsRow = this.doc.createElement('div');
    statsRow.className = 'row';
    const repairStat = this.doc.createElement('span');
    repairStat.className = 'stat-pill';
    repairStat.textContent = t('toolbar.labels.repairsApplied', { count: vm.appliedRepairsCount });

    const scanBtn = this.makeBtn(
      this.scanning ? t('toolbar.buttons.scanning') : t('toolbar.buttons.scanPage'),
      'btn btn-primary',
      () => {
        this.scanning = true;
        this.render();
        void this.actions.onRunScan().finally(() => {
          this.scanning = false;
          this.render();
        });
      }
    );
    scanBtn.disabled = this.scanning;
    statsRow.append(repairStat, scanBtn);
    reportSection.appendChild(statsRow);

    if (vm.lastReport) {
      const summary = this.doc.createElement('p');
      summary.className = 'scan-summary';
      summary.textContent = t('toolbar.labels.lastScan', {
        total: vm.lastReport.totalIssues,
        critical: vm.lastReport.issuesBySeverity.critical,
        serious: vm.lastReport.issuesBySeverity.serious,
      });
      reportSection.appendChild(summary);
    }

    if (vm.assistedSuggestions.length > 0) {
      const subTitle = this.doc.createElement('p');
      subTitle.style.margin = '8px 0 2px';
      subTitle.style.fontSize = '11px';
      subTitle.style.fontWeight = '700';
      subTitle.textContent = t('toolbar.labels.assistedSuggestions', {
        count: vm.assistedSuggestions.length,
      });
      reportSection.appendChild(subTitle);

      for (const suggestion of vm.assistedSuggestions.slice(0, 3)) {
        const card = this.doc.createElement('div');
        card.className = 'assisted-item';
        const desc = this.doc.createElement('span');
        desc.className = 'assisted-desc';
        desc.textContent = suggestion.description;
        const approveBtn = this.makeBtn(
          t('toolbar.buttons.applySuggestion'),
          'btn',
          () => this.actions.onApproveAssisted(suggestion.id),
          `approve-${suggestion.id}`
        );
        card.append(desc, approveBtn);
        reportSection.appendChild(card);
      }
    }

    const activeRepairs = vm.appliedRepairs ?? [];
    if (activeRepairs.length > 0 && this.actions.onRollbackRepair) {
      const details = this.doc.createElement('details');
      details.style.marginTop = '8px';
      const summary = this.doc.createElement('summary');
      summary.className = 'repairs-summary';
      summary.textContent = t('toolbar.labels.reviewAppliedRepairs', {
        count: activeRepairs.length,
      });
      details.appendChild(summary);

      for (const repair of activeRepairs.slice(0, 6)) {
        const item = this.doc.createElement('div');
        item.className = 'assisted-item';
        const desc = this.doc.createElement('span');
        desc.className = 'assisted-desc';
        desc.textContent = repair.description;
        const undoBtn = this.makeBtn(
          t('toolbar.buttons.undoRepair'),
          'btn',
          () => this.actions.onRollbackRepair?.(repair.id),
          `undo-${repair.id}`
        );
        item.append(desc, undoBtn);
        details.appendChild(item);
      }
      reportSection.appendChild(details);
    }

    body.appendChild(reportSection);

    const footer = this.buildFooter(vm, t);

    panel.append(header, body, footer);
    wrapper.appendChild(panel);
    this.shadow.appendChild(wrapper);
    if (prevScrollTop > 0) {
      panel.scrollTop = prevScrollTop;
    }
    this.restoreFocus(focusKeyToRestore);
  }

  private restoreFocus(focusKey?: string): void {
    if (!focusKey || !this.shadow) return;
    const escaped = focusKey.replaceAll('"', String.raw`\"`);
    const target = this.shadow.querySelector<HTMLElement>(`[data-tb-focus-key="${escaped}"]`);
    target?.focus({ preventScroll: true });
  }

  private buildFooter(vm: FloatingToolbarViewModel, t: TranslateFn): HTMLElement {
    const footer = this.doc.createElement('div');
    footer.className = 'footer';
    if (this.actions.onOpenQuickJump) {
      footer.append(
        this.makeBtn(
          t('toolbar.buttons.quickJump'),
          'btn',
          () => this.actions.onOpenQuickJump?.(),
          'quick-jump'
        )
      );
    }
    footer.append(
      this.makeBtn(
        t('toolbar.buttons.resetPage'),
        'btn',
        () => this.actions.onResetPage(),
        'reset-page'
      ),
      this.makeBtn(
        vm.siteDisabled ? t('toolbar.buttons.enableOnSite') : t('toolbar.buttons.disableOnSite'),
        'btn btn-danger',
        () => this.actions.onToggleSiteDisabled(),
        'toggle-site'
      ),
      this.makeBtn(
        t('toolbar.buttons.fullSettings'),
        'btn',
        () => this.actions.onOpenOptions(),
        'open-options'
      )
    );
    return footer;
  }

  private makeBrandedDropdown(config: {
    id: string;
    labelText: string;
    options: Array<{ value: string; label: string }>;
    selectedValue: string;
    marginTop?: string;
    onSelect: (value: string) => void;
  }): HTMLElement {
    const { id, labelText, options, selectedValue, marginTop, onSelect } = config;
    const isOpen = this.openDropdownId === id;
    const selectedOpt = options.find((o) => o.value === selectedValue) ?? options[0];

    const container = this.doc.createElement('div');
    container.className = 'dropdown';
    container.dataset.tbDropdownId = id;
    if (marginTop) container.style.marginTop = marginTop;

    const label = this.doc.createElement('span');
    label.id = `${id}-label`;
    label.className = 'field-label';
    label.textContent = labelText;

    const trigger = this.doc.createElement('button');
    trigger.type = 'button';
    trigger.id = id;
    trigger.className = 'dropdown-trigger';
    trigger.dataset.tbFocusKey = `${id}-trigger`;
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', String(isOpen));
    trigger.setAttribute('aria-labelledby', `${id}-label ${id}`);
    trigger.setAttribute('aria-controls', `${id}-listbox`);

    const valueSpan = this.doc.createElement('span');
    valueSpan.textContent = selectedOpt?.label ?? '';
    valueSpan.style.overflow = 'hidden';
    valueSpan.style.textOverflow = 'ellipsis';
    valueSpan.style.whiteSpace = 'nowrap';

    const ns = 'http://www.w3.org/2000/svg';
    const chevron = this.doc.createElementNS(ns, 'svg');
    chevron.setAttribute('viewBox', '0 0 16 16');
    chevron.setAttribute('fill', 'none');
    chevron.setAttribute('aria-hidden', 'true');
    chevron.setAttribute('class', 'dropdown-chevron');
    const chevronPath = this.doc.createElementNS(ns, 'path');
    chevronPath.setAttribute('d', 'M4 6L8 10L12 6');
    chevronPath.setAttribute('stroke', 'currentColor');
    chevronPath.setAttribute('stroke-width', '2');
    chevronPath.setAttribute('stroke-linecap', 'round');
    chevronPath.setAttribute('stroke-linejoin', 'round');
    chevron.appendChild(chevronPath);

    trigger.append(valueSpan, chevron);

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openDropdownId = isOpen ? null : id;
      this.render(isOpen ? `${id}-trigger` : `${id}-opt-${selectedOpt?.value ?? ''}`);
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!isOpen) {
          this.openDropdownId = id;
          this.render(`${id}-opt-${selectedOpt?.value ?? ''}`);
        }
      }
    });

    container.append(label, trigger);

    if (isOpen) {
      const listbox = this.doc.createElement('ul');
      listbox.id = `${id}-listbox`;
      listbox.className = 'dropdown-menu';
      listbox.setAttribute('role', 'listbox');
      listbox.setAttribute('aria-labelledby', `${id}-label`);

      options.forEach((opt, idx) => {
        const isSelected = opt.value === selectedValue;
        const item = this.doc.createElement('li');
        item.className = 'dropdown-option';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(isSelected));
        item.tabIndex = -1;
        item.dataset.optionValue = opt.value;
        item.dataset.tbFocusKey = `${id}-opt-${opt.value}`;

        const textSpan = this.doc.createElement('span');
        textSpan.textContent = opt.label;
        item.appendChild(textSpan);

        if (isSelected) {
          const check = this.doc.createElement('span');
          check.className = 'dropdown-check';
          check.setAttribute('aria-hidden', 'true');
          check.textContent = '✓';
          item.appendChild(check);
        }

        const commitSelection = () => {
          this.openDropdownId = null;
          onSelect(opt.value);
          this.render(`${id}-trigger`);
        };

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          commitSelection();
        });

        item.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            commitSelection();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            const next = options[(idx + 1) % options.length];
            if (next) this.restoreFocus(`${id}-opt-${next.value}`);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prev = options[(idx - 1 + options.length) % options.length];
            if (prev) this.restoreFocus(`${id}-opt-${prev.value}`);
          } else if (e.key === 'Home') {
            e.preventDefault();
            const first = options[0];
            if (first) this.restoreFocus(`${id}-opt-${first.value}`);
          } else if (e.key === 'End') {
            e.preventDefault();
            const last = options.at(-1);
            if (last) this.restoreFocus(`${id}-opt-${last.value}`);
          }
        });

        listbox.appendChild(item);
      });

      container.appendChild(listbox);
    }

    return container;
  }

  private makeSection(titleText: string): HTMLElement {
    const sec = this.doc.createElement('section');
    sec.className = 'section';
    const h = this.doc.createElement('h3');
    h.className = 'section-title';
    h.textContent = titleText;
    sec.appendChild(h);
    return sec;
  }

  private makeBtn(
    label: string,
    className: string,
    onClick: () => void,
    focusKey?: string
  ): HTMLButtonElement {
    const btn = this.doc.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    if (focusKey) {
      btn.dataset.tbFocusKey = focusKey;
    }
    btn.addEventListener('click', onClick);
    return btn;
  }

  private makeToggleBtn(
    label: string,
    pressed: boolean,
    onClick: () => void,
    focusKey?: string
  ): HTMLButtonElement {
    const btn = this.makeBtn(label, 'btn', onClick, focusKey);
    btn.setAttribute('aria-pressed', String(pressed));
    return btn;
  }
}
