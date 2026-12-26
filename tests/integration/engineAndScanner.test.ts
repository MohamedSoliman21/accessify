import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOMATED_SCAN_DISCLAIMER,
  ExtensionMessageSchema,
  createDefaultSettings,
} from '@accessify/core';
import { AccessibilityEngine } from '@accessify/accessibility-engine';
import { InMemoryStorageAdapter } from '@accessify/browser-adapters';
import { KeyboardEngine } from '@accessify/keyboard-engine';
import { resolveEffectiveSettings } from '@accessify/profiles';
import { AccessibilityScanner } from '@accessify/scanner';
import { SettingsRepository } from '@accessify/storage';

describe('Integration: AccessibilityEngine + Scanner + Dynamic DOM + Origin Preferences', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('lang');
    document.head.innerHTML = '<meta http-equiv="content-language" content="en" />';
    document.body.innerHTML = `
      <main>
        <h1>Integration Fixture</h1>
        <p id="contrast-p" style="color: #bbbbbb; background-color: #ffffff;">
          Readable text with insufficient contrast on white background.
        </p>
        <button id="tooltip-btn" data-tooltip="Close modal"></button>
        <input id="email-field" type="email" placeholder="Work email" />
        <button id="outline-btn" style="outline: none;">Save</button>
        <div id="aria-btn" role="button">Custom Trigger</div>
        <pre><code id="code-block" style="color: #bbbbbb; font-size: 9px;">const untouched = 1;</code></pre>
      </main>
    `;
  });

  it('scans with axe-core + custom checks, applies verified automatic repairs, and improves unresolved count', async () => {
    const settings = createDefaultSettings();
    const scanner = new AccessibilityScanner(document);
    const engine = new AccessibilityEngine(document);

    const beforeReport = await scanner.scan({ settings, includeAxe: true });
    expect(beforeReport.totalIssues).toBeGreaterThan(0);
    expect(beforeReport.disclaimer).toBe(AUTOMATED_SCAN_DISCLAIMER);
    expect(beforeReport.manualVerificationItems.length).toBeGreaterThan(0);
    expect(typeof beforeReport.needsReviewCount).toBe('number');
    expect(typeof beforeReport.passedChecksCount).toBe('number');

    const repairResult = engine.start(settings);
    expect(repairResult.verifiedCount).toBeGreaterThanOrEqual(4);
    expect(repairResult.rolledBackCount).toBe(0);

    // Verify specific safe repairs took effect
    expect(document.documentElement.getAttribute('lang')).toBe('en');
    expect(document.getElementById('tooltip-btn')?.getAttribute('aria-label')).toBe('Close modal');
    expect(document.getElementById('email-field')?.getAttribute('aria-label')).toBe('Work email');
    expect(document.getElementById('aria-btn')?.getAttribute('tabindex')).toBe('0');

    // Sensitive <code> block MUST NOT be modified
    expect(document.getElementById('code-block')?.style.fontSize).toBe('9px');

    const afterReport = await scanner.scan({
      settings,
      activeRepairs: engine.getRecords(),
      includeAxe: true,
    });
    expect(afterReport.fixedCount).toBeGreaterThanOrEqual(4);
    expect(afterReport.unresolvedCount).toBeLessThan(beforeReport.unresolvedCount);

    // Clean full rollback restores original DOM state
    engine.stop();
    expect(document.documentElement.hasAttribute('lang')).toBe(false);
    expect(document.getElementById('tooltip-btn')?.hasAttribute('aria-label')).toBe(false);
    expect(document.getElementById('email-field')?.hasAttribute('aria-label')).toBe(false);
    expect(document.getElementById('aria-btn')?.hasAttribute('tabindex')).toBe(false);
  });

  it('incrementally repairs dynamically inserted DOM elements via MutationObserver', async () => {
    const settings = createDefaultSettings();
    const engine = new AccessibilityEngine(document, {}, 25);
    engine.start(settings);

    const dynamicInput = document.createElement('input');
    dynamicInput.id = 'dynamic-search';
    dynamicInput.placeholder = 'Search catalog';
    document.querySelector('main')?.appendChild(dynamicInput);

    // Wait for debounced MutationObserver batch + RAF flush
    await new Promise((resolve) => setTimeout(resolve, 120));

    expect(dynamicInput.getAttribute('aria-label')).toBe('Search catalog');
    expect(engine.getInspectionStats().totalObservedMutations).toBeGreaterThan(0);

    engine.stop();
  });

  it('isolates website-specific origin preferences cleanly', async () => {
    const repo = new SettingsRepository(new InMemoryStorageAdapter());
    const global = await repo.getSettings();

    await repo.setWebsitePreference({
      origin: 'https://disabled.example.com/some/path?x=1',
      enabled: false,
      disabledRules: [],
      updatedAt: new Date().toISOString(),
    });

    const disabledPref = await repo.getWebsitePreference('https://disabled.example.com');
    const otherPref = await repo.getWebsitePreference('https://enabled.example.com');

    expect(resolveEffectiveSettings(global, disabledPref).enabled).toBe(false);
    expect(resolveEffectiveSettings(global, otherPref).enabled).toBe(true);
  });

  it('validates extension message contracts strictly', () => {
    const valid = ExtensionMessageSchema.safeParse({
      type: 'TOGGLE_SITE_ENABLED',
      payload: { origin: 'https://example.com', enabled: false },
    });
    expect(valid.success).toBe(true);

    const rejectedFullUrl = ExtensionMessageSchema.safeParse({
      type: 'TOGGLE_SITE_ENABLED',
      payload: { origin: 'https://example.com/private?secret=1', enabled: false },
    });
    expect(rejectedFullUrl.success).toBe(false);
  });

  it('consolidates interactive ARIA role ownership with zero duplicate keyboard listeners and full rollback', () => {
    const settings = createDefaultSettings();
    const keyboard = new KeyboardEngine(document, {
      delegateRoleEnhancementsToRepairEngine: true,
    });
    const engine = new AccessibilityEngine(document);

    keyboard.apply(settings);
    const ariaBtn = document.getElementById('aria-btn')!;
    // KeyboardEngine delegates role="button" to AccessibilityEngine (single property-owned pathway)
    expect(ariaBtn.hasAttribute('tabindex')).toBe(false);

    engine.start(settings);
    expect(ariaBtn.getAttribute('tabindex')).toBe('0');

    const roleRepair = engine
      .getRecords()
      .find((r) => r.ruleId === 'unclear-interactive-element' && r.status === 'verified');
    expect(roleRepair).toBeDefined();

    // Pressing Enter invokes click strictly once (no duplicate listeners)
    const clickSpy = vi.fn();
    ariaBtn.addEventListener('click', clickSpy);
    ariaBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(clickSpy).toHaveBeenCalledTimes(1);

    // Disabling keyboard.improvePoorStructure rolls back the property-owned repair cleanly
    engine.updateSettings({
      ...settings,
      keyboard: { ...settings.keyboard, improvePoorStructure: false },
    });
    expect(ariaBtn.hasAttribute('tabindex')).toBe(false);

    keyboard.reset();
    engine.stop();
  });

  it('redacts sensitive <input value> and <textarea> content in persisted scan report snippets', async () => {
    document.body.innerHTML = `
      <main>
        <h1>Form Privacy Fixture</h1>
        <input id="secret-email" type="email" value="sensitive-user@private.example" data-token="secret_tok_99" />
        <textarea id="secret-notes">Confidential medical notes</textarea>
      </main>
    `;
    const scanner = new AccessibilityScanner(document);
    const report = await scanner.scan({ settings: createDefaultSettings(), includeAxe: true });

    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('sensitive-user@private.example');
    expect(serialized).not.toContain('secret_tok_99');
    expect(serialized).not.toContain('Confidential medical notes');
  });

  it('detects missing autocomplete on identity fields (SC 1.3.5) and adjacent duplicate links (SC 2.4.4)', async () => {
    document.documentElement.setAttribute('lang', 'en');
    document.body.innerHTML = `
      <main>
        <h1>Checkout & Articles</h1>
        <label for="user-email">Email</label>
        <input id="user-email" name="email" type="email" />
        <label for="user-tel">Phone</label>
        <input id="user-tel" name="phone" type="tel" autocomplete="tel" />
        <div class="card">
          <a href="/article/1">Thumbnail</a>
          <a href="/article/1">Read Article 1</a>
        </div>
      </main>
    `;

    const scanner = new AccessibilityScanner(document);
    const report = await scanner.scan({ settings: createDefaultSettings(), includeAxe: false });

    const acIssues = report.issues.filter((i) => i.ruleId === 'identify-input-purpose');
    expect(acIssues).toHaveLength(1);
    expect(acIssues[0]?.selector).toBe('#user-email');

    const dupLinks = report.issues.filter((i) => i.ruleId === 'adjacent-duplicate-links');
    expect(dupLinks).toHaveLength(1);
    expect(dupLinks[0]?.wcagCriteria).toContain('2.4.4');
  });
});
