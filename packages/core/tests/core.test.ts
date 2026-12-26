import { describe, expect, it } from 'vitest';
import {
  AccessifySettingsSchema,
  ExtensionMessageSchema,
  WebsitePreferenceSchema,
  buildCssSelector,
  compositeOver,
  createDefaultSettings,
  extractOrigin,
  findAccessibleForeground,
  getContrastRatio,
  getRelativeLuminance,
  isInsideSensitiveZone,
  isInspectableUrl,
  meetsWcagContrast,
  migrateSettings,
  parseColor,
  sanitizeHtmlSnippet,
} from '@accessify/core';

describe('@accessify/core — WCAG color & contrast calculations', () => {
  it('parses hex, rgb, rgba, hsl, color(srgb), and named CSS colors', () => {
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('#1d4ed8')).toEqual({ r: 29, g: 78, b: 216, a: 1 });
    expect(parseColor('rgb(15, 23, 42)')).toEqual({ r: 15, g: 23, b: 42, a: 1 });
    expect(parseColor('rgba(0, 0, 0, 0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColor('hsl(0, 100%, 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColor('color(srgb 0 0.5 1 / 50%)')).toEqual({ r: 0, g: 128, b: 255, a: 0.5 });
    expect(parseColor('black')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(parseColor('not-a-color')).toBeNull();
  });

  it('computes accurate WCAG 2.2 luminance and contrast ratios', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    expect(getRelativeLuminance(black)).toBe(0);
    expect(getRelativeLuminance(white)).toBe(1);
    expect(getContrastRatio(black, white)).toBe(21);
    expect(meetsWcagContrast(4.5, 'AA', false)).toBe(true);
    expect(meetsWcagContrast(4.49, 'AA', false)).toBe(false);
    expect(meetsWcagContrast(3.0, 'AA', true)).toBe(true);
    expect(meetsWcagContrast(7.0, 'AAA', false)).toBe(true);
  });

  it('composites semi-transparent foreground over background accurately', () => {
    const halfBlack = { r: 0, g: 0, b: 0, a: 0.5 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const composited = compositeOver(halfBlack, white);
    expect(composited.r).toBeGreaterThanOrEqual(127);
    expect(composited.r).toBeLessThanOrEqual(128);
    expect(composited.a).toBe(1);
  });

  it('computes an accessible foreground color meeting WCAG AA', () => {
    const lowContrastGray = { r: 170, g: 170, b: 170, a: 1 };
    const whiteBg = { r: 255, g: 255, b: 255, a: 1 };
    expect(getContrastRatio(lowContrastGray, whiteBg)).toBeLessThan(4.5);

    const suggestion = findAccessibleForeground(lowContrastGray, whiteBg, 4.5);
    expect(suggestion).not.toBeNull();
    expect(suggestion!.ratio).toBeGreaterThanOrEqual(4.5);
  });
});

describe('@accessify/core — Validation, migrations, and privacy helpers', () => {
  it('validates default settings cleanly', () => {
    const defaults = createDefaultSettings();
    const parsed = AccessifySettingsSchema.safeParse(defaults);
    expect(parsed.success).toBe(true);
  });

  it('migrates legacy v0 settings and sanitizes invalid out-of-range fields', () => {
    const migrated = migrateSettings({
      schemaVersion: 0,
      fontSize: 140,
      highContrast: true,
    });
    expect(migrated.migrated).toBe(true);
    expect(migrated.settings.schemaVersion).toBe(1);
    expect(migrated.settings.visual.fontSizeScale).toBe(140);
    expect(migrated.settings.visual.theme).toBe('high-contrast');
    expect(migrated.settings.privacy.originOnlyPreferences).toBe(true);

    const invalidSanitized = migrateSettings({
      schemaVersion: 1,
      visual: { fontSizeScale: 99999, theme: 'dark', highlightLinks: true },
    });
    expect(invalidSanitized.settings.visual.fontSizeScale).toBe(100);
    // Field-level sanitization preserves valid sibling visual settings
    expect(invalidSanitized.settings.visual.theme).toBe('dark');
    expect(invalidSanitized.settings.visual.highlightLinks).toBe(true);
  });

  it('enforces origin-only URLs, rejects browser stores, and rejects paths/queries in schemas', () => {
    expect(extractOrigin('https://example.com/private/path?token=secret#hash')).toBe(
      'https://example.com'
    );
    expect(extractOrigin('chrome://extensions')).toBeNull();
    expect(isInspectableUrl('https://example.com/docs')).toBe(true);
    expect(isInspectableUrl('chrome://settings')).toBe(false);
    expect(isInspectableUrl('https://chromewebstore.google.com/detail/xyz')).toBe(false);
    expect(isInspectableUrl('https://addons.mozilla.org/en-US/firefox/')).toBe(false);

    const badPref = WebsitePreferenceSchema.safeParse({
      origin: 'https://example.com/some/path?a=1',
      enabled: false,
      updatedAt: new Date().toISOString(),
    });
    expect(badPref.success).toBe(false);

    const goodPref = WebsitePreferenceSchema.safeParse({
      origin: 'https://example.com',
      enabled: false,
      updatedAt: new Date().toISOString(),
    });
    expect(goodPref.success).toBe(true);

    expect(
      ExtensionMessageSchema.safeParse({
        type: 'OPEN_OPTIONS_PAGE',
        payload: { section: '../../evil' },
      }).success
    ).toBe(false);
    expect(
      ExtensionMessageSchema.safeParse({
        type: 'OPEN_OPTIONS_PAGE',
        payload: { section: 'reports' },
      }).success
    ).toBe(true);
  });

  it('validates typed extension messages and rejects malformed payloads', () => {
    expect(ExtensionMessageSchema.safeParse({ type: 'GET_SETTINGS' }).success).toBe(true);
    expect(ExtensionMessageSchema.safeParse({ type: 'UNKNOWN_MESSAGE' }).success).toBe(false);
    expect(
      ExtensionMessageSchema.safeParse({
        type: 'TTS_CONTROL',
        payload: { action: 'invalid-action' },
      }).success
    ).toBe(false);
  });

  it('identifies sensitive zones and builds deterministic CSS selectors', () => {
    document.body.innerHTML = `
      <main id="content">
        <p class="prose">Hello world</p>
        <pre><code>const x = 1;</code></pre>
        <div class="monaco-editor"><span id="editor-token">foo</span></div>
      </main>
    `;
    const prose = document.querySelector('.prose')!;
    const code = document.querySelector('code')!;
    const editorToken = document.getElementById('editor-token')!;

    expect(isInsideSensitiveZone(prose)).toBe(false);
    expect(isInsideSensitiveZone(code)).toBe(true);
    expect(isInsideSensitiveZone(editorToken)).toBe(true);
    expect(buildCssSelector(editorToken)).toBe('#editor-token');
  });

  it('redacts user-entered form values and secret data attributes from html snippets', () => {
    const emailSnippet = sanitizeHtmlSnippet(
      '<input type="email" name="email" value="alice@private.example" data-token="tok_secret_123">'
    );
    expect(emailSnippet).not.toContain('alice@private.example');
    expect(emailSnippet).not.toContain('tok_secret_123');
    expect(emailSnippet).toContain('value="[redacted]"');
    expect(emailSnippet).toContain('data-token="[redacted]"');

    const textareaSnippet = sanitizeHtmlSnippet(
      '<textarea name="notes">Top secret diary</textarea>'
    );
    expect(textareaSnippet).not.toContain('Top secret diary');
    expect(textareaSnippet).toContain('<textarea name="notes">[redacted]</textarea>');

    // Preserves harmless button labels on submit/button/reset inputs
    const submitSnippet = sanitizeHtmlSnippet('<input type="submit" value="Search">');
    expect(submitSnippet).toContain('value="Search"');
  });
});
