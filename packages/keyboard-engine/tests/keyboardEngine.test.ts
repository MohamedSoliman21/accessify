import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSettings } from '@accessify/core';
import { KeyboardEngine, detectShortcutConflict } from '@accessify/keyboard-engine';

describe('@accessify/keyboard-engine', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = `
      <header><nav><a href="#about">About</a></nav></header>
      <main>
        <h1>Welcome</h1>
        <div id="plain-box">Non-interactive box</div>
        <div id="custom-btn" role="button">Custom Action</div>
        <input id="text-input" type="text" />
      </main>
    `;
  });

  it('injects skip-to-main link and enhances only explicit ARIA interactive roles', () => {
    const announcements: string[] = [];
    const engine = new KeyboardEngine(document, {
      onAnnounce: (msg) => announcements.push(msg),
    });
    const settings = createDefaultSettings();
    settings.keyboard.skipToMain = true;
    settings.keyboard.highlightFocusable = true;
    settings.keyboard.improvePoorStructure = true;

    engine.apply(settings);

    const skipLink = document.getElementById('accessify-skip-to-main');
    expect(skipLink).not.toBeNull();
    expect(document.getElementById('accessify-focusable-highlight-style')).not.toBeNull();

    // Explicit role="button" gets tabindex="0", plain <div> MUST NOT become focusable
    const customBtn = document.getElementById('custom-btn')!;
    const plainBox = document.getElementById('plain-box')!;
    expect(customBtn.getAttribute('tabindex')).toBe('0');
    expect(plainBox.hasAttribute('tabindex')).toBe(false);

    // Pressing Enter activates custom role="button"
    const clickSpy = vi.fn();
    customBtn.addEventListener('click', clickSpy);
    customBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(clickSpy).toHaveBeenCalledTimes(1);

    // Landmark & heading navigation works
    expect(engine.focusNextHeading()).toBe(true);
    expect(announcements.some((m) => m.includes('Welcome'))).toBe(true);

    // Full clean rollback on reset
    engine.reset();
    expect(document.getElementById('accessify-skip-to-main')).toBeNull();
    expect(customBtn.hasAttribute('tabindex')).toBe(false);
  });

  it('does not inject duplicate skip link when page already provides one', () => {
    document.body.innerHTML = `
      <a href="#main-area">Skip to main content</a>
      <main id="main-area"><h1>Hello</h1></main>
    `;
    const engine = new KeyboardEngine(document);
    engine.apply(createDefaultSettings());
    expect(document.getElementById('accessify-skip-to-main')).toBeNull();
  });

  it('respects dynamic shortcutsEnabled toggle, skips hidden headings, and cancels dwell-click on manual click or Escape', () => {
    vi.useFakeTimers();
    try {
      document.body.innerHTML = `
        <main>
          <h1 id="visible-h1">Visible Heading</h1>
          <div style="display: none"><h2 id="hidden-h2">Hidden Heading</h2></div>
          <button id="outer-btn"><span id="nested-role" role="button">Nested</span></button>
          <button id="dwell-btn">Dwell Action</button>
        </main>
      `;

      const announcements: string[] = [];
      const engine = new KeyboardEngine(document, {
        onAnnounce: (msg) => announcements.push(msg),
      });

      const settings = createDefaultSettings();
      settings.keyboard.shortcutsEnabled = true;
      settings.keyboard.keyboardAssistance = true;
      settings.motor.dwellClickEnabled = true;
      settings.motor.dwellClickDelayMs = 500;
      engine.apply(settings);

      // Nested role="button" inside native <button> MUST NOT receive tabindex="0"
      expect(document.getElementById('nested-role')?.hasAttribute('tabindex')).toBe(false);

      // Hidden heading is skipped during heading navigation
      engine.focusNextHeading();
      engine.focusNextHeading();
      expect(announcements.every((m) => !m.includes('Hidden Heading'))).toBe(true);

      // Disabling shortcutsEnabled while keyboardAssistance remains true stops Alt+Shift+H
      const countBeforeDisable = announcements.length;
      engine.apply({
        ...settings,
        keyboard: { ...settings.keyboard, shortcutsEnabled: false },
      });
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'H', altKey: true, shiftKey: true, bubbles: true })
      );
      expect(announcements).toHaveLength(countBeforeDisable);

      // Dwell-click cancelled by manual mousedown does not double-click
      const dwellBtn = document.getElementById('dwell-btn')!;
      const clickSpy = vi.fn();
      dwellBtn.addEventListener('click', clickSpy);
      dwellBtn.dispatchEvent(
        new MouseEvent('mouseover', { bubbles: true, clientX: 20, clientY: 20 })
      );
      dwellBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      vi.advanceTimersByTime(600);
      expect(clickSpy).toHaveBeenCalledTimes(0);

      // Clean reset removes temporary tabindex="-1" from navigated heading
      engine.reset();
      expect(document.getElementById('visible-h1')?.hasAttribute('tabindex')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('preserves disappearing page alerts in a dismissible Shadow DOM tray when extendedTimingHints is enabled', async () => {
    const engine = new KeyboardEngine(document);
    const settings = createDefaultSettings();
    settings.motor.extendedTimingHints = true;
    engine.apply(settings);

    expect(document.getElementById('accessify-timing-hints-style')).not.toBeNull();

    // Simulate a transient toast notification that appears and disappears after 20ms
    const toast = document.createElement('div');
    toast.setAttribute('role', 'alert');
    toast.textContent = 'Session expires in 2 minutes';
    document.body.appendChild(toast);

    await new Promise((resolve) => setTimeout(resolve, 25));
    toast.remove();
    await new Promise((resolve) => setTimeout(resolve, 25));

    const trayHost = document.getElementById('accessify-timing-hints-host');
    expect(trayHost).not.toBeNull();
    expect(trayHost?.shadowRoot?.textContent).toContain('Session expires in 2 minutes');

    // Dismissing the saved alert removes the tray cleanly
    const dismissBtn = trayHost!.shadowRoot!.querySelector<HTMLButtonElement>(
      'button[aria-label^="Dismiss alert"]'
    );
    expect(dismissBtn).not.toBeNull();
    dismissBtn?.click();
    expect(document.getElementById('accessify-timing-hints-host')).toBeNull();

    // Reset removes the stylesheet cleanly
    engine.reset();
    expect(document.getElementById('accessify-timing-hints-style')).toBeNull();
  });

  it('supports customizable shortcuts with conflict detection, SC 2.4.11 focus-not-obscured scrolling, and Quick-Jump dialog', () => {
    // Conflict detection catches browser-reserved and duplicate shortcuts
    expect(
      detectShortcutConflict('nextHeading', 'Ctrl+W', {
        jumpToMain: 'Alt+Shift+M',
        nextHeading: 'Ctrl+W',
      })?.kind
    ).toBe('reserved');
    expect(
      detectShortcutConflict('nextHeading', 'Alt+Shift+M', {
        jumpToMain: 'Alt+Shift+M',
        nextHeading: 'Alt+Shift+M',
      })?.kind
    ).toBe('duplicate');
    expect(
      detectShortcutConflict('nextHeading', 'Ctrl+Alt+K', {
        jumpToMain: 'Alt+Shift+M',
        nextHeading: 'Ctrl+Alt+K',
      })
    ).toBeNull();

    document.body.innerHTML = `
      <header id="sticky-hdr" style="position: fixed; top: 0; height: 80px;">Sticky Bar</header>
      <main>
        <h1 id="h-intro">Introduction</h1>
        <h2 id="h-details">Accessibility Details</h2>
        <button id="obscured-btn">Obscured Action</button>
      </main>
    `;

    // Mock geometry for sticky header and obscured focused control (SC 2.4.11)
    const stickyHdr = document.getElementById('sticky-hdr')!;
    vi.spyOn(stickyHdr, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 80,
      left: 0,
      right: 1200,
      width: 1200,
      height: 80,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const obscuredBtn = document.getElementById('obscured-btn')!;
    vi.spyOn(obscuredBtn, 'getBoundingClientRect').mockReturnValue({
      top: 30,
      bottom: 65,
      left: 20,
      right: 160,
      width: 140,
      height: 35,
      x: 20,
      y: 30,
      toJSON: () => ({}),
    });
    const scrollBySpy = vi.fn();
    window.scrollBy = scrollBySpy;

    const announcements: string[] = [];
    const engine = new KeyboardEngine(document, {
      onAnnounce: (msg) => announcements.push(msg),
    });
    const settings = createDefaultSettings();
    settings.keyboard.focusNotObscured = true;
    settings.keyboard.customShortcuts.nextHeading = 'Ctrl+Alt+K';
    settings.keyboard.customShortcuts.quickJumpDialog = 'Alt+Shift+J';
    engine.apply(settings);

    // Focus under sticky header triggers scroll compensation
    obscuredBtn.focus();
    expect(scrollBySpy).toHaveBeenCalled();

    // Custom remapped shortcut Ctrl+Alt+K navigates headings
    obscuredBtn.blur();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, altKey: true, bubbles: true })
    );
    expect(announcements.some((m) => m.includes('Introduction'))).toBe(true);

    // Quick-Jump dialog opens via Alt+Shift+J, filters, and jumps to selected heading
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'J', altKey: true, shiftKey: true, bubbles: true })
    );
    expect(engine.isQuickJumpOpen()).toBe(true);

    const qjHost = document.getElementById('accessify-quick-jump-host')!;
    const searchInput = qjHost.shadowRoot!.querySelector<HTMLInputElement>('input[type="search"]')!;
    searchInput.value = 'Details';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(engine.isQuickJumpOpen()).toBe(false);
    expect(document.activeElement).toBe(document.getElementById('h-details'));

    engine.reset();
  });
});
