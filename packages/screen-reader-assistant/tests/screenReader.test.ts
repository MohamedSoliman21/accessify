import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSettings } from '@accessify/core';
import {
  ScreenReaderAssistant,
  computeAccessibleName,
  explainAccessibleName,
  isLikelyDecorativeImage,
  runScreenReaderAudit,
} from '@accessify/screen-reader-assistant';

describe('@accessify/screen-reader-assistant', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('lang');
    document.body.innerHTML = `
      <div id="content">
        <h3>Skipped First Heading</h3>
        <img id="photo" src="/uploads/IMG_4821.jpg" width="400" height="300" />
        <button id="icon-btn"><img id="btn-icon" src="/icons/arrow.svg" class="icon" width="16" height="16" />Next</button>
        <button id="empty-btn"></button>
        <input id="email" type="email" />
        <label for="named-field">Full Name</label>
        <input id="named-field" type="text" />
        <div role="made-up-role">Invalid role</div>
        <div aria-hidden="true"><button>Trapped focus</button></div>
        <div aria-labelledby="missing-id">Broken reference</div>
      </div>
    `;
  });

  it('computes accessible names according to AccName precedence', () => {
    expect(computeAccessibleName(document.getElementById('named-field')!, document)).toBe(
      'Full Name'
    );
    expect(computeAccessibleName(document.getElementById('icon-btn')!, document)).toBe('Next');
    expect(computeAccessibleName(document.getElementById('empty-btn')!, document)).toBe('');
  });

  it('distinguishes decorative icon images from substantive photos without filename guessing', () => {
    const photo = document.getElementById('photo') as HTMLImageElement;
    const btnIcon = document.getElementById('btn-icon') as HTMLImageElement;

    expect(isLikelyDecorativeImage(photo)).toBe(false);
    expect(isLikelyDecorativeImage(btnIcon)).toBe(true);
  });

  it('detects missing alt, empty buttons, unlabeled fields, headings, lang, landmarks, and ARIA bugs', () => {
    const settings = createDefaultSettings();
    const issues = runScreenReaderAudit(document, settings.screenReader);
    const ruleIds = new Set(issues.map((i) => i.ruleId));

    expect(ruleIds.has('missing-image-alt')).toBe(true);
    expect(ruleIds.has('empty-button')).toBe(true);
    expect(ruleIds.has('missing-form-label')).toBe(true);
    expect(ruleIds.has('heading-hierarchy')).toBe(true);
    expect(ruleIds.has('missing-document-lang')).toBe(true);
    expect(ruleIds.has('missing-main-landmark')).toBe(true);
    expect(ruleIds.has('invalid-aria-role')).toBe(true);
    expect(ruleIds.has('aria-hidden-focusable')).toBe(true);
    expect(ruleIds.has('broken-aria-reference')).toBe(true);
  });

  it('enhances #content with role="main" conservatively and respects ownership on reset', () => {
    const assistant = new ScreenReaderAssistant(document);
    assistant.apply(createDefaultSettings());

    const content = document.getElementById('content')!;
    expect(content.getAttribute('role')).toBe('main');

    assistant.reset();
    expect(content.hasAttribute('role')).toBe(false);
  });

  it('ignores descendants inside ancestor display:none/aria-hidden containers and recognizes role="heading" aria-level="1"', () => {
    document.documentElement.setAttribute('lang', 'en');
    document.body.innerHTML = `
      <main>
        <div role="heading" aria-level="1">ARIA Main Title</div>
        <div style="display: none;">
          <button id="hidden-empty"></button>
          <img id="hidden-img" src="/hidden.png" />
        </div>
        <div aria-hidden="true" style="display: none;">
          <button id="hidden-trap">Not focusable because display none</button>
        </div>
      </main>
    `;

    const issues = runScreenReaderAudit(document, createDefaultSettings().screenReader);
    expect(issues.some((i) => i.selector === '#hidden-empty')).toBe(false);
    expect(issues.some((i) => i.selector === '#hidden-img')).toBe(false);
    expect(issues.some((i) => i.ruleId === 'aria-hidden-focusable')).toBe(false);
    expect(issues.some((i) => i.ruleId === 'heading-hierarchy')).toBe(false);
  });

  it('explains AccName precedence, mounts Accessible-Name Inspector popover, and honors verbosity levels', () => {
    vi.useFakeTimers();
    try {
      const namedField = document.getElementById('named-field')!;
      const explanation = explainAccessibleName(namedField, document);
      expect(explanation.name).toBe('Full Name');
      expect(explanation.source).toBe('native-label');
      expect(explanation.steps).toHaveLength(5);

      const emptyBtn = document.getElementById('empty-btn')!;
      expect(explainAccessibleName(emptyBtn, document).source).toBe('none');

      const assistant = new ScreenReaderAssistant(document);
      const settings = createDefaultSettings();
      settings.screenReader.accessibleNameInspector = true;
      settings.screenReader.announcementVerbosity = 'minimal';
      assistant.apply(settings);

      // Focusing named field shows Shadow DOM AccName Inspector popover
      namedField.focus();
      const inspectorHost = document.getElementById('accessify-accname-inspector-host');
      expect(inspectorHost).not.toBeNull();
      expect(inspectorHost?.shadowRoot?.textContent).toContain('Full Name');
      expect(inspectorHost?.shadowRoot?.textContent).toContain('native-label');

      // Escape hides inspector popover cleanly
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(document.getElementById('accessify-accname-inspector-host')).toBeNull();

      // Minimal verbosity suppresses polite standard announcements but allows essential/assertive
      assistant.announce('Standard nav hint', 'polite', 'standard');
      vi.advanceTimersByTime(60);
      expect(document.getElementById('accessify-live-announcer')).toBeNull();

      assistant.announce('Essential scan complete', 'polite', 'essential');
      vi.advanceTimersByTime(60);
      expect(document.getElementById('accessify-live-announcer')?.textContent).toContain(
        'Essential scan complete'
      );

      assistant.reset();
    } finally {
      vi.useRealTimers();
    }
  });
});
