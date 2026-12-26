import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSettings } from '@accessify/core';
import { getBuiltInProfiles } from '@accessify/profiles';
import { FloatingToolbar } from '../entrypoints/content/toolbar/FloatingToolbar';

describe('Extension FloatingToolbar (Shadow DOM isolation & controls)', () => {
  beforeEach(() => {
    document.body.innerHTML = '<main><h1>Host Page</h1></main>';
  });

  it('mounts inside an open Shadow Root, opens panel, triggers actions, and cleans up on destroy', () => {
    const onPatchSettings = vi.fn();
    const onSelectProfile = vi.fn();
    const onRunScan = vi.fn(async () => undefined);
    const onRollbackRepair = vi.fn();
    const onResetPage = vi.fn();

    const toolbar = new FloatingToolbar(document, {
      onPatchSettings,
      onSelectProfile,
      onRunScan,
      onApproveAssisted: vi.fn(),
      onRollbackRepair,
      onResetPage,
      onToggleSiteDisabled: vi.fn(),
      onToggleTts: vi.fn(),
      onToggleReadingMode: vi.fn(),
      onHideToolbar: vi.fn(),
      onChangePosition: vi.fn(),
      onOpenOptions: vi.fn(),
    });

    const settings = createDefaultSettings();
    const baseVm = {
      origin: 'https://example.com',
      settings,
      siteDisabled: false,
      profiles: getBuiltInProfiles(),
      appliedRepairsCount: 1,
      appliedRepairs: [
        {
          id: 'rep_1',
          ruleId: 'low-contrast' as const,
          targetSelector: 'p',
          originalState: { attributes: {}, styles: { color: '#aaa' }, classes: [] },
          appliedState: { attributes: {}, styles: { color: '#333' }, classes: [] },
          confidence: 0.9,
          category: 'automatic' as const,
          status: 'verified' as const,
          ownerToken: 'own_1',
          timestamp: new Date().toISOString(),
          reason: 'Verified contrast',
          description: 'Adjust text color to #333',
        },
      ],
      assistedSuggestions: [],
      lastReport: null,
      ttsState: {
        supported: true,
        status: 'idle' as const,
        progressPercent: 0,
        currentSentence: '',
      },
      readingModeActive: false,
    };
    toolbar.mount(baseVm);

    const host = document.getElementById('accessify-floating-toolbar-host');
    expect(host).not.toBeNull();
    expect(host?.getAttribute('data-accessify-root')).toBe('toolbar');
    expect(host?.shadowRoot).not.toBeNull();

    // Open expanded toolbar panel via FAB button inside Shadow DOM
    const fab = host!.shadowRoot!.querySelector<HTMLButtonElement>('button.fab');
    expect(fab?.textContent).toContain('1');
    fab?.click();

    const panel = host!.shadowRoot!.querySelector('.panel');
    expect(panel).not.toBeNull();

    // Clicking A+ has an accessible aria-label, dispatches patch, and preserves focus across re-render
    const buttons = Array.from(host!.shadowRoot!.querySelectorAll('button'));
    const incBtn = buttons.find((b) => b.textContent === 'A+')!;
    expect(incBtn.getAttribute('aria-label')).toBe('A+ Increase text size');
    incBtn.focus();
    incBtn.click();
    expect(onPatchSettings).toHaveBeenCalledWith({ visual: { fontSizeScale: 110 } });

    // Re-mounting while focused preserves focus on the same button inside Shadow DOM
    toolbar.mount({
      ...baseVm,
      settings: { ...settings, visual: { ...settings.visual, fontSizeScale: 110 } },
    });
    expect(host!.shadowRoot!.activeElement?.getAttribute('data-tb-focus-key')).toBe('font-inc');

    // Individual applied repair undo button works cleanly
    const undoBtn = Array.from(host!.shadowRoot!.querySelectorAll('button')).find(
      (b) => b.textContent === 'Undo Repair'
    );
    expect(undoBtn).toBeDefined();
    undoBtn?.click();
    expect(onRollbackRepair).toHaveBeenCalledWith('rep_1');

    // Clicking Reset Page dispatches reset action
    const resetBtn = Array.from(host!.shadowRoot!.querySelectorAll('button')).find(
      (b) => b.textContent === 'Reset Page'
    );
    resetBtn?.click();
    expect(onResetPage).toHaveBeenCalledTimes(1);

    // Custom branded dropdowns (no native <select>) open listbox and select profiles cleanly
    expect(host!.shadowRoot!.querySelector('select')).toBeNull();
    const profileTrigger = host!.shadowRoot!.querySelector<HTMLButtonElement>('#acc-tb-profile');
    expect(profileTrigger).not.toBeNull();
    expect(profileTrigger?.getAttribute('aria-expanded')).toBe('false');
    profileTrigger?.click();

    const listbox = host!.shadowRoot!.querySelector('[role="listbox"]');
    expect(listbox).not.toBeNull();
    const dyslexiaOpt = host!.shadowRoot!.querySelector<HTMLElement>(
      '[role="option"][data-option-value="dyslexia-friendly"]'
    );
    expect(dyslexiaOpt).not.toBeNull();
    dyslexiaOpt?.click();
    expect(onSelectProfile).toHaveBeenCalledWith('dyslexia-friendly');
    expect(host!.shadowRoot!.querySelector('[role="listbox"]')).toBeNull();

    // Dark mode toggle switches toolbar theme cleanly
    const tbRoot = host!.shadowRoot!.querySelector<HTMLElement>('.tb-root');
    const initialTheme = tbRoot?.dataset.theme;
    const themeBtn = host!.shadowRoot!.querySelector<HTMLButtonElement>(
      '[data-tb-focus-key="theme-toggle"]'
    );
    expect(themeBtn).not.toBeNull();
    themeBtn?.click();
    const updatedRoot = host!.shadowRoot!.querySelector<HTMLElement>('.tb-root');
    expect(updatedRoot?.dataset.theme).toBe(initialTheme === 'dark' ? 'light' : 'dark');

    // Pressing Escape when dropdown is open closes only the dropdown first
    host!.shadowRoot!.querySelector<HTMLButtonElement>('#acc-tb-position')?.click();
    expect(host!.shadowRoot!.querySelector('[role="listbox"]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(host!.shadowRoot!.querySelector('[role="listbox"]')).toBeNull();
    expect(host!.shadowRoot!.querySelector('.panel')).not.toBeNull();

    // Pressing Escape again collapses toolbar back to FAB and restores focus to FAB
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const restoredFab = host!.shadowRoot!.querySelector('button.fab');
    expect(restoredFab).not.toBeNull();
    expect(host!.shadowRoot!.activeElement).toBe(restoredFab);

    toolbar.destroy();
    expect(document.getElementById('accessify-floating-toolbar-host')).toBeNull();
  });
});
