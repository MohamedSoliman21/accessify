import {
  ACCESSIFY_REPAIR_ATTR,
  ACCESSIFY_ROOT_ATTR,
  ACCESSIFY_STYLE_ATTR,
  isInsideSensitiveZone,
  type AccessifySettings,
  type KeyboardShortcutsConfig,
} from '@accessify/core';
import { DwellClickController } from './dwellClick.js';
import { QuickJumpDialog, type QuickJumpCategory } from './quickJumpDialog.js';
import { matchesShortcutCombo } from './shortcutUtils.js';
import { SkipLinkManager } from './skipLink.js';
import { TimingHintsController } from './timingHints.js';

const FOCUSABLE_STYLE_ID = 'accessify-focusable-highlight-style';

interface OwnedKeyboardEnhancement {
  element: HTMLElement;
  addedTabIndex: boolean;
  keyHandler: (event: KeyboardEvent) => void;
}

export interface KeyboardEngineCallbacks {
  onAnnounce?: (message: string) => void;
  /**
   * When true (default in extension ContentRuntime), delegates interactive ARIA role
   * enhancement ([role="button"|"link"|"tab"]) to AccessibilityEngine's property-owned
   * `unclear-interactive-element` repair rule so every change is verified, listed in
   * Applied Repairs, and individually rollbackable with zero duplicate listeners.
   */
  delegateRoleEnhancementsToRepairEngine?: boolean;
}

export class KeyboardEngine {
  private readonly skipLinks: SkipLinkManager;
  private readonly dwellClick: DwellClickController;
  private readonly timingHints: TimingHintsController;
  private readonly quickJump: QuickJumpDialog;
  private readonly ownedRoleEnhancements: OwnedKeyboardEnhancement[] = [];
  private readonly tempTabIndexTargets = new Set<HTMLElement>();
  private keydownHandler: ((event: KeyboardEvent) => void) | null = null;
  private focusHandler: ((event: FocusEvent) => void) | null = null;
  private shortcutsEnabled = false;
  private focusNotObscured = true;
  private customShortcuts: KeyboardShortcutsConfig = {
    jumpToMain: 'Alt+Shift+M',
    nextHeading: 'Alt+Shift+H',
    nextLandmark: 'Alt+Shift+L',
    quickJumpDialog: 'Alt+Shift+J',
  };
  private reduceAnimations = false;
  private headingCursor = -1;
  private landmarkCursor = -1;
  private readonly callbacks: KeyboardEngineCallbacks;

  constructor(
    private readonly doc: Document,
    callbacks: KeyboardEngineCallbacks = {}
  ) {
    this.skipLinks = new SkipLinkManager(doc);
    this.dwellClick = new DwellClickController(doc);
    this.timingHints = new TimingHintsController(doc);
    this.quickJump = new QuickJumpDialog(doc, {
      isVisible: (el) => this.isElementVisibleForNavigation(el),
      onJump: (item, category) => {
        if (!item.element.hasAttribute('tabindex')) {
          item.element.setAttribute('tabindex', '-1');
          this.tempTabIndexTargets.add(item.element);
        }
        item.element.focus();
        if (typeof item.element.scrollIntoView === 'function') {
          item.element.scrollIntoView({ behavior: this.getScrollBehavior(), block: 'center' });
        }
        this.callbacks.onAnnounce?.(`Jumped to ${category.slice(0, -1)}: ${item.label}`);
      },
    });
    this.callbacks = callbacks;
  }

  apply(settings: AccessifySettings): void {
    if (!settings.enabled) {
      this.reset();
      return;
    }

    this.reduceAnimations = settings.cognitive.reduceAnimations;
    this.focusNotObscured = settings.keyboard.focusNotObscured;
    this.customShortcuts = { ...settings.keyboard.customShortcuts };

    if (settings.keyboard.skipToMain) {
      this.skipLinks.enable();
    } else {
      this.skipLinks.disable();
    }

    if (settings.keyboard.highlightFocusable) {
      this.enableFocusableHighlight();
    } else {
      this.disableFocusableHighlight();
    }

    if (
      settings.keyboard.shortcutsEnabled ||
      settings.keyboard.keyboardAssistance ||
      settings.keyboard.focusNotObscured
    ) {
      this.enableNavigationShortcuts(settings.keyboard.shortcutsEnabled);
    } else {
      this.disableNavigationShortcuts();
    }

    if (
      settings.keyboard.improvePoorStructure &&
      !this.callbacks.delegateRoleEnhancementsToRepairEngine
    ) {
      this.enhanceInteractiveAriaRoles();
    } else {
      this.rollbackRoleEnhancements();
    }

    if (settings.motor.dwellClickEnabled) {
      this.dwellClick.enable(settings.motor.dwellClickDelayMs);
    } else {
      this.dwellClick.disable();
    }

    if (settings.motor.extendedTimingHints) {
      this.timingHints.enable();
    } else {
      this.timingHints.disable();
    }
  }

  private isElementVisibleForNavigation(el: Element): boolean {
    if (el.closest(`[${ACCESSIFY_ROOT_ATTR}], [aria-hidden="true"], [hidden], [inert]`)) {
      return false;
    }
    const win = this.doc.defaultView;
    let current: Element | null = el;
    while (current && current !== this.doc.documentElement) {
      const inlineStyle = (current as HTMLElement).style;
      if (inlineStyle?.display === 'none' || inlineStyle?.visibility === 'hidden') {
        return false;
      }
      if (win && typeof win.getComputedStyle === 'function') {
        const computed = win.getComputedStyle(current);
        if (computed.display === 'none' || computed.visibility === 'hidden') {
          return false;
        }
      }
      current = current.parentElement;
    }
    return true;
  }

  private getScrollBehavior(): ScrollBehavior {
    const prefersReduced =
      this.reduceAnimations ||
      Boolean(this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    return prefersReduced ? 'auto' : 'smooth';
  }

  focusNextHeading(): boolean {
    const headings = Array.from(
      this.doc.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, [role="heading"]')
    ).filter((el) => this.isElementVisibleForNavigation(el));
    if (headings.length === 0) return false;

    this.headingCursor = (this.headingCursor + 1) % headings.length;
    const target = headings[this.headingCursor]!;
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      this.tempTabIndexTargets.add(target);
    }
    target.focus();
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: this.getScrollBehavior(), block: 'center' });
    }
    this.callbacks.onAnnounce?.(`Heading: ${target.textContent?.trim() ?? target.tagName}`);
    return true;
  }

  focusNextLandmark(): boolean {
    const landmarks = Array.from(
      this.doc.querySelectorAll<HTMLElement>(
        'main, nav, header, footer, aside, [role="main"], [role="navigation"], [role="banner"], [role="contentinfo"], [role="search"]'
      )
    ).filter((el) => this.isElementVisibleForNavigation(el));
    if (landmarks.length === 0) return false;

    this.landmarkCursor = (this.landmarkCursor + 1) % landmarks.length;
    const target = landmarks[this.landmarkCursor]!;
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      this.tempTabIndexTargets.add(target);
    }
    target.focus();
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: this.getScrollBehavior(), block: 'start' });
    }
    const label =
      target.getAttribute('aria-label') ||
      target.getAttribute('role') ||
      target.tagName.toLowerCase();
    this.callbacks.onAnnounce?.(`Landmark: ${label}`);
    return true;
  }

  jumpToMain(): boolean {
    const ok = this.skipLinks.focusMainTarget(this.reduceAnimations);
    if (ok) {
      this.callbacks.onAnnounce?.('Moved focus to main content');
    }
    return ok;
  }

  openQuickJumpDialog(category: QuickJumpCategory = 'headings'): void {
    this.quickJump.open(category);
  }

  closeQuickJumpDialog(): void {
    this.quickJump.close();
  }

  isQuickJumpOpen(): boolean {
    return this.quickJump.isOpen();
  }

  private enableFocusableHighlight(): void {
    if (this.doc.getElementById(FOCUSABLE_STYLE_ID)) return;
    const style = this.doc.createElement('style');
    style.id = FOCUSABLE_STYLE_ID;
    style.setAttribute(ACCESSIFY_STYLE_ATTR, 'focusable-highlight');
    style.textContent = `
      :is(a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])):not([${ACCESSIFY_ROOT_ATTR}]):not([${ACCESSIFY_ROOT_ATTR}] *) {
        outline: 2px dotted #0ea5e9 !important;
        outline-offset: 2px !important;
      }
    `;
    (this.doc.head ?? this.doc.documentElement).appendChild(style);
  }

  private disableFocusableHighlight(): void {
    this.doc.getElementById(FOCUSABLE_STYLE_ID)?.remove();
  }

  private enableNavigationShortcuts(shortcutsEnabled: boolean): void {
    // Always update live toggle state even when listener is already attached
    this.shortcutsEnabled = shortcutsEnabled;
    if (this.keydownHandler) return;

    this.keydownHandler = (event: KeyboardEvent) => {
      if (!this.shortcutsEnabled) return;

      // Never interfere with active text entry
      const active = this.doc.activeElement;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          (active as HTMLElement).isContentEditable)
      ) {
        return;
      }

      if (matchesShortcutCombo(event, this.customShortcuts.jumpToMain)) {
        event.preventDefault();
        this.jumpToMain();
      } else if (matchesShortcutCombo(event, this.customShortcuts.nextHeading)) {
        event.preventDefault();
        this.focusNextHeading();
      } else if (matchesShortcutCombo(event, this.customShortcuts.nextLandmark)) {
        event.preventDefault();
        this.focusNextLandmark();
      } else if (matchesShortcutCombo(event, this.customShortcuts.quickJumpDialog)) {
        event.preventDefault();
        if (this.quickJump.isOpen()) {
          this.quickJump.close();
        } else {
          this.quickJump.open('headings');
        }
      }
    };

    this.focusHandler = (event: FocusEvent) => {
      if (!this.focusNotObscured) return;
      const target = event.target as HTMLElement | null;
      if (!target || target.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return;
      if (typeof target.getBoundingClientRect !== 'function') return;
      const rect = target.getBoundingClientRect();
      const win = this.doc.defaultView;
      if (!win || (rect.width === 0 && rect.height === 0)) return;

      // WCAG 2.2 SC 2.4.11 Focus Not Obscured: measure sticky/fixed top headers and bottom bars
      const { topInset, bottomInset } = this.measureStickyViewportInsets(win, target);
      const safeTop = Math.max(16, topInset + 12);
      const safeBottom = win.innerHeight - Math.max(16, bottomInset + 12);

      if (rect.top < safeTop) {
        if (typeof win.scrollBy === 'function') {
          win.scrollBy({ top: rect.top - safeTop, behavior: this.getScrollBehavior() });
        } else if (typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'auto', block: 'center' });
        }
      } else if (rect.bottom > safeBottom) {
        if (typeof win.scrollBy === 'function') {
          win.scrollBy({ top: rect.bottom - safeBottom, behavior: this.getScrollBehavior() });
        } else if (typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'auto', block: 'center' });
        }
      }
    };

    this.doc.addEventListener('keydown', this.keydownHandler);
    this.doc.addEventListener('focusin', this.focusHandler, { passive: true });
  }

  private disableNavigationShortcuts(): void {
    this.shortcutsEnabled = false;
    if (this.keydownHandler) {
      this.doc.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    if (this.focusHandler) {
      this.doc.removeEventListener('focusin', this.focusHandler);
      this.focusHandler = null;
    }
  }

  /**
   * Conservatively makes explicit interactive ARIA roles (role="button"|"link"|"tab")
   * keyboard-reachable ONLY when they lack tabindex, are not inside sensitive zones,
   * are not nested inside another interactive control, and are not disabled/hidden.
   */
  private enhanceInteractiveAriaRoles(): void {
    const candidates = Array.from(
      this.doc.querySelectorAll<HTMLElement>(
        '[role="button"]:not(button):not(a):not(input), [role="link"]:not(a), [role="tab"]:not(button):not(a)'
      )
    );

    const existingElements = new Set(this.ownedRoleEnhancements.map((e) => e.element));

    for (const el of candidates) {
      if (el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) continue;
      if (el.hasAttribute(ACCESSIFY_REPAIR_ATTR)) continue;
      if (isInsideSensitiveZone(el)) continue;
      if (!this.isElementVisibleForNavigation(el)) continue;
      if (existingElements.has(el)) continue;
      if (el.hasAttribute('tabindex') || el.getAttribute('aria-disabled') === 'true') continue;
      if (
        el.parentElement?.closest(
          'button, a[href], input, select, textarea, [role="button"], [role="link"]'
        )
      ) {
        continue;
      }

      el.setAttribute('tabindex', '0');
      const role = el.getAttribute('role')?.toLowerCase();
      const keyHandler = (event: KeyboardEvent): void => {
        const eventTarget = event.target as Element | null;
        if (
          eventTarget &&
          eventTarget !== el &&
          eventTarget.closest('input, textarea, select, button, a[href], [contenteditable]')
        ) {
          return;
        }
        if (event.key === 'Enter' || (role === 'button' && event.key === ' ')) {
          event.preventDefault();
          el.click();
        }
      };
      el.addEventListener('keydown', keyHandler);

      this.ownedRoleEnhancements.push({
        element: el,
        addedTabIndex: true,
        keyHandler,
      });
    }
  }

  private rollbackRoleEnhancements(): void {
    for (const item of this.ownedRoleEnhancements) {
      item.element.removeEventListener('keydown', item.keyHandler);
      if (item.addedTabIndex && item.element.getAttribute('tabindex') === '0') {
        item.element.removeAttribute('tabindex');
      }
    }
    this.ownedRoleEnhancements.length = 0;
  }

  private rollbackTempTabIndexes(): void {
    for (const el of this.tempTabIndexTargets) {
      if (el.getAttribute('tabindex') === '-1') {
        el.removeAttribute('tabindex');
      }
    }
    this.tempTabIndexTargets.clear();
  }

  private isFixedOrStickyBar(el: Element, win: Window, focusedElement: Element): boolean {
    if (el.closest(`[${ACCESSIFY_ROOT_ATTR}]`) || el.contains(focusedElement)) return false;
    const style = typeof win.getComputedStyle === 'function' ? win.getComputedStyle(el) : null;
    const pos = style?.position || (el as HTMLElement).style?.position;
    return pos === 'fixed' || pos === 'sticky';
  }

  private measureStickyViewportInsets(
    win: Window,
    focusedElement: Element
  ): { topInset: number; bottomInset: number } {
    let topInset = 0;
    let bottomInset = 0;
    const maxBarHeight = win.innerHeight * 0.45;
    const candidates = this.doc.querySelectorAll(
      'header, nav, footer, [role="banner"], [role="navigation"], [role="contentinfo"], [style*="fixed"], [style*="sticky"]'
    );

    for (const el of Array.from(candidates).slice(0, 24)) {
      if (!this.isFixedOrStickyBar(el, win, focusedElement)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0 || rect.height > maxBarHeight) continue;
      if (rect.top <= 4 && rect.bottom > topInset) {
        topInset = Math.min(rect.bottom, maxBarHeight);
      } else if (rect.bottom >= win.innerHeight - 4) {
        bottomInset = Math.max(bottomInset, Math.min(win.innerHeight - rect.top, maxBarHeight));
      }
    }

    return { topInset, bottomInset };
  }

  reset(): void {
    this.quickJump.close(false);
    this.skipLinks.disable();
    this.disableFocusableHighlight();
    this.disableNavigationShortcuts();
    this.rollbackRoleEnhancements();
    this.rollbackTempTabIndexes();
    this.dwellClick.disable();
    this.timingHints.disable();
    this.headingCursor = -1;
    this.landmarkCursor = -1;
  }
}
