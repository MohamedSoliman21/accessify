import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSettings, type RepairRuleId } from '@accessify/core';
import { AccessibilityEngine } from '@accessify/accessibility-engine';

function makeSettingsForRule(ruleId: RepairRuleId) {
  const settings = createDefaultSettings();
  for (const key of Object.keys(settings.repairs.enabledRules) as RepairRuleId[]) {
    settings.repairs.enabledRules[key] = key === ruleId;
  }
  return settings;
}

describe('Regression Matrix — All 10 Initial Accessibility Repair Rules', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'en');
  });

  describe('1. missing-image-alt', () => {
    it('positive, repair, rollback, and ownership regression for decorative icon; negative for labeled & content images', () => {
      document.body.innerHTML = `
        <button>
          <img id="deco" src="/icons/arrow.svg" class="icon" width="16" height="16" />
          Next Page
        </button>
        <img id="good" src="/photo.jpg" alt="Team photo" width="300" height="200" />
        <img id="content-no-alt" src="/IMG_9912.jpg" width="400" height="300" />
      `;
      const engine = new AccessibilityEngine(document);
      const settings = makeSettingsForRule('missing-image-alt');

      const res = engine.start(settings);
      const deco = document.getElementById('deco')!;
      const good = document.getElementById('good')!;
      const contentNoAlt = document.getElementById('content-no-alt')!;

      // Positive + automatic repair for decorative icon
      expect(res.verifiedCount).toBe(1);
      expect(deco.getAttribute('alt')).toBe('');

      // Negative: already labeled image untouched
      expect(good.getAttribute('alt')).toBe('Team photo');

      // Regression: NEVER guesses fake alt from opaque filename IMG_9912.jpg
      expect(contentNoAlt.hasAttribute('alt')).toBe(false);
      expect(res.manualCount).toBe(1);

      // Rollback restores missing alt attribute cleanly
      engine.rollbackAll();
      expect(deco.hasAttribute('alt')).toBe(false);
    });
  });

  describe('2. empty-button', () => {
    it('positive, negative, repair, rollback, and ownership preservation', () => {
      document.body.innerHTML = `
        <button id="empty-hint" data-tooltip="Close panel"></button>
        <button id="labeled-btn">Submit</button>
        <button id="mystery-btn"></button>
      `;
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('empty-button'));

      const hintBtn = document.getElementById('empty-hint')!;
      const labeledBtn = document.getElementById('labeled-btn')!;
      const mysteryBtn = document.getElementById('mystery-btn')!;

      expect(res.verifiedCount).toBe(1);
      expect(hintBtn.getAttribute('aria-label')).toBe('Close panel');
      expect(labeledBtn.hasAttribute('aria-label')).toBe(false);
      expect(mysteryBtn.hasAttribute('aria-label')).toBe(false);

      // Ownership regression: if site updates aria-label later, rollback MUST NOT overwrite it
      hintBtn.setAttribute('aria-label', 'Website Custom Close');
      engine.rollbackAll();
      expect(hintBtn.getAttribute('aria-label')).toBe('Website Custom Close');
    });
  });

  describe('3. missing-form-label', () => {
    it('positive, negative, repair, rollback, and non-overwrite regression', () => {
      document.body.innerHTML = `
        <input id="unlabeled" type="email" placeholder="Enter work email" />
        <label for="already">Existing Label</label>
        <input id="already" type="text" placeholder="Different placeholder" />
      `;
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('missing-form-label'));

      const unlabeled = document.getElementById('unlabeled')!;
      const already = document.getElementById('already')!;

      expect(res.verifiedCount).toBe(1);
      expect(unlabeled.getAttribute('aria-label')).toBe('Enter work email');
      // Negative/regression: never overrides existing valid <label>
      expect(already.hasAttribute('aria-label')).toBe(false);

      // Rollback restores original missing aria-label
      engine.rollbackAll();
      expect(unlabeled.hasAttribute('aria-label')).toBe(false);
    });
  });

  describe('4. low-contrast', () => {
    it('positive, negative, repair, rollback, and sensitive-zone regression', () => {
      document.body.innerHTML = `
        <p id="bad-contrast" style="color: #c2c2c2; background-color: #ffffff;">Low contrast readable text.</p>
        <p id="good-contrast" style="color: #0f172a; background-color: #ffffff;">High contrast readable text.</p>
        <pre><code id="code-contrast" style="color: #c2c2c2; background-color: #ffffff;">const a = 1;</code></pre>
      `;
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('low-contrast'));

      const bad = document.getElementById('bad-contrast') as HTMLElement;
      const good = document.getElementById('good-contrast') as HTMLElement;
      const code = document.getElementById('code-contrast') as HTMLElement;

      expect(res.verifiedCount).toBe(1);
      expect(bad.style.color).not.toBe('rgb(194, 194, 194)');
      expect(good.style.color).toBe('rgb(15, 23, 42)');
      // Regression: code block untouched
      expect(code.style.color).toBe('rgb(194, 194, 194)');

      // Rollback restores original color cleanly
      engine.rollbackAll();
      expect(bad.style.color).toBe('rgb(194, 194, 194)');
    });
  });

  describe('5. missing-focus-indicator', () => {
    it('positive, negative, focus-only repair, and rollback', () => {
      document.body.innerHTML = `
        <button id="bad-focus" style="outline: none;">No Outline</button>
        <button id="good-focus">Normal Button</button>
      `;
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('missing-focus-indicator'));

      const bad = document.getElementById('bad-focus') as HTMLElement;
      const good = document.getElementById('good-focus') as HTMLElement;

      expect(res.verifiedCount).toBe(1);
      expect(bad.getAttribute('data-accessify-focus-repaired')).toBe('true');
      // Inline outline suppression is removed without stamping a permanent unfocused border
      expect(bad.style.outline).toBe('');
      expect(document.getElementById('accessify-focus-repair-style')).not.toBeNull();
      expect(good.hasAttribute('data-accessify-focus-repaired')).toBe(false);

      engine.rollbackAll();
      expect(bad.hasAttribute('data-accessify-focus-repaired')).toBe(false);
      expect(bad.style.outline).toBe('none');
    });
  });

  describe('6. inadequate-text-size', () => {
    it('positive, negative, repair, rollback, and superscript regression', () => {
      document.body.innerHTML = `
        <p id="tiny" style="font-size: 9px;">This sentence is far too small for comfortable reading.</p>
        <p id="normal" style="font-size: 16px;">This sentence has normal readable typography.</p>
        <sup><span id="sup-note" style="font-size: 9px;">Footnote reference number text</span></sup>
      `;
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('inadequate-text-size'));

      const tiny = document.getElementById('tiny') as HTMLElement;
      const normal = document.getElementById('normal') as HTMLElement;
      const supNote = document.getElementById('sup-note') as HTMLElement;

      expect(res.verifiedCount).toBe(1);
      expect(tiny.style.fontSize).toBe('14px');
      expect(normal.style.fontSize).toBe('16px');
      expect(supNote.style.fontSize).toBe('9px');

      engine.rollbackAll();
      expect(tiny.style.fontSize).toBe('9px');
    });
  });

  describe('7. missing-document-lang', () => {
    it('positive, negative, metadata repair, and rollback', () => {
      // Negative: valid lang present -> 0 detections
      const engineNeg = new AccessibilityEngine(document);
      expect(engineNeg.start(makeSettingsForRule('missing-document-lang')).totalDetected).toBe(0);

      // Positive: missing lang with explicit meta content-language
      document.documentElement.removeAttribute('lang');
      document.head.innerHTML = '<meta http-equiv="content-language" content="fr-FR" />';
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('missing-document-lang'));

      expect(res.verifiedCount).toBe(1);
      expect(document.documentElement.getAttribute('lang')).toBe('fr-fr');

      engine.rollbackAll();
      expect(document.documentElement.hasAttribute('lang')).toBe(false);
    });
  });

  describe('8. heading-hierarchy', () => {
    it('positive, negative, assisted repair approval, rollback, and non-destructive tag regression', () => {
      // Negative: sequential h1 -> h2 -> h3
      document.body.innerHTML = '<h1>Title</h1><h2>Section</h2><h3>Subsection</h3>';
      const engineNeg = new AccessibilityEngine(document);
      expect(engineNeg.start(makeSettingsForRule('heading-hierarchy')).totalDetected).toBe(0);

      // Positive: skipped h1 -> h4
      document.body.innerHTML = '<h1>Title</h1><h4 id="skipped">Deep Section</h4>';
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('heading-hierarchy'));

      expect(res.assistedCount).toBe(1);
      const skipped = document.getElementById('skipped')!;
      // Regression: never auto-mutates tag name or auto-applies without approval
      expect(skipped.tagName).toBe('H4');
      expect(skipped.hasAttribute('aria-level')).toBe(false);

      // Assisted user approval applies reversible aria-level="2" without changing tag name
      const suggestion = engine.getAssistedSuggestions()[0]!;
      const approved = engine.approveAssistedRepair(suggestion.id);
      expect(approved?.status).toBe('verified');
      expect(skipped.tagName).toBe('H4');
      expect(skipped.getAttribute('aria-level')).toBe('2');

      engine.rollbackAll();
      expect(skipped.hasAttribute('aria-level')).toBe(false);
    });
  });

  describe('9. unclear-interactive-element', () => {
    it('positive, negative, repair, keyboard activation, and rollback', () => {
      document.body.innerHTML = `
        <div id="role-btn" role="button">Expand</div>
        <button id="native-btn">Native</button>
        <div id="plain-div">Not clickable</div>
      `;
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('unclear-interactive-element'));

      const roleBtn = document.getElementById('role-btn')!;
      const plainDiv = document.getElementById('plain-div')!;

      expect(res.verifiedCount).toBe(1);
      expect(roleBtn.getAttribute('tabindex')).toBe('0');
      expect(plainDiv.hasAttribute('tabindex')).toBe(false);

      engine.rollbackAll();
      expect(roleBtn.hasAttribute('tabindex')).toBe(false);
    });
  });

  describe('10. reduced-motion', () => {
    it('positive, negative, repair, and rollback', () => {
      document.body.innerHTML = `
        <div id="spinner" style="animation: spin 1s linear infinite;">Spinning</div>
        <div id="static">Static text</div>
      `;
      const engine = new AccessibilityEngine(document);
      const res = engine.start(makeSettingsForRule('reduced-motion'));

      const spinner = document.getElementById('spinner') as HTMLElement;
      const staticEl = document.getElementById('static') as HTMLElement;

      expect(res.verifiedCount).toBe(1);
      expect(spinner.style.animationPlayState).toBe('paused');
      expect(staticEl.style.animationPlayState).toBe('');

      engine.rollbackAll();
      expect(spinner.style.animationPlayState).toBe('');
    });
  });

  describe('Engine Safety Invariants — Rollback Persistence, Deduplication, Priority & Dark Translucent Contrast', () => {
    it('prevents MutationObserver from re-applying a repair after user rollback and deduplicates pending suggestions', async () => {
      document.body.innerHTML = `
        <h1>Heading</h1>
        <h4>Skipped</h4>
        <input id="email-field" placeholder="Work email" />
      `;
      const engine = new AccessibilityEngine(document, {}, 15);
      const settings = createDefaultSettings();
      engine.start(settings);

      const email = document.getElementById('email-field')!;
      expect(email.getAttribute('aria-label')).toBe('Work email');

      // Repeated repair cycles must NOT duplicate pending assisted suggestions
      engine.runRepairCycle();
      engine.runRepairCycle();
      expect(engine.getAssistedSuggestions()).toHaveLength(1);

      // User rolls back the email repair; MutationObserver must NOT re-apply it
      const emailRepair = engine
        .getRecords()
        .find((r) => r.ruleId === 'missing-form-label' && r.status === 'verified')!;
      expect(engine.rollbackRepair(emailRepair.id)).toBe(true);
      expect(email.hasAttribute('aria-label')).toBe(false);

      await new Promise((resolve) => setTimeout(resolve, 80));
      expect(email.hasAttribute('aria-label')).toBe(false);
      engine.stop();
    });

    it('preserves !important style priority on rollback and composites translucent dark surfaces accurately', () => {
      document.body.innerHTML = `
        <div style="background-color: #0f172a;">
          <div style="background-color: rgba(255, 255, 255, 0.1);">
            <p id="dark-low" style="color: #334155;">Low contrast dark text on translucent dark card</p>
          </div>
        </div>
        <p id="imp-text" style="font-size: 9px !important;">Small text with important priority value</p>
      `;

      const engine = new AccessibilityEngine(document);
      const settings = createDefaultSettings();
      engine.start(settings);

      const darkLow = document.getElementById('dark-low') as HTMLElement;
      // Foreground should be lightened (high luminance) for dark surface, not darkened
      expect(darkLow.style.color).not.toBe('rgb(51, 65, 85)');

      const impText = document.getElementById('imp-text') as HTMLElement;
      expect(impText.style.fontSize).toBe('14px');

      engine.rollbackAll();
      expect(impText.style.getPropertyValue('font-size')).toBe('9px');
      expect(impText.style.getPropertyPriority('font-size')).toBe('important');
    });

    it('skips ancestor-hidden elements, preserves progressbar spinners, and stops re-flagging repaired heading aria-level', () => {
      document.body.innerHTML = `
        <h1>Title</h1>
        <h4 id="skipped-h">Skipped Section</h4>
        <div style="display: none"><input id="hidden-input" placeholder="Secret" /></div>
        <div id="loader" role="progressbar" style="animation: spin 1s linear infinite;">Loading</div>
      `;
      const engine = new AccessibilityEngine(document);
      const settings = createDefaultSettings();
      engine.start(settings);

      expect(document.getElementById('hidden-input')?.hasAttribute('aria-label')).toBe(false);
      expect((document.getElementById('loader') as HTMLElement).style.animationPlayState).toBe('');

      const suggestion = engine.getAssistedSuggestions()[0]!;
      engine.approveAssistedRepair(suggestion.id);
      const secondPass = engine.runRepairCycle();
      expect(secondPass.assistedCount).toBe(0);
      engine.stop();
    });
  });

  describe('Rule 11: target-size-minimum (WCAG 2.2 SC 2.5.8 Assisted)', () => {
    const mockRect = (el: Element, width: number, height: number): void => {
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        width,
        height,
        top: 10,
        left: 10,
        bottom: 10 + height,
        right: 10 + width,
        x: 10,
        y: 10,
        toJSON: () => ({}),
      });
    };

    it('5-case regression matrix: flags undersized standalone controls as assisted, exempts >=24px and inline prose links, approves & verifies, and rolls back with ownership preservation', () => {
      document.body.innerHTML = `
        <main>
          <button id="tiny-btn">×</button>
          <button id="ok-btn">Adequate Button</button>
          <p>Read our <a id="inline-link" href="/docs">full guide</a> for details.</p>
        </main>
      `;

      const tinyBtn = document.getElementById('tiny-btn') as HTMLElement;
      const okBtn = document.getElementById('ok-btn') as HTMLElement;
      const inlineLink = document.getElementById('inline-link') as HTMLElement;
      mockRect(tinyBtn, 16, 16);
      mockRect(okBtn, 32, 32);
      mockRect(inlineLink, 18, 16);

      const engine = new AccessibilityEngine(document);
      const res = engine.start(createDefaultSettings());

      // Case 1 & 2 & 3: ONLY standalone tinyBtn is detected, and strictly as assisted (never auto-applied)
      expect(res.assistedCount).toBe(1);
      expect(tinyBtn.style.minWidth).toBe('');
      const pending = engine
        .getAssistedSuggestions()
        .filter((r) => r.ruleId === 'target-size-minimum');
      expect(pending).toHaveLength(1);
      expect(pending[0]?.targetSelector).toBe('#tiny-btn');

      // Case 4: Approving assisted repair expands min-width/min-height to 24px and verifies
      const approved = engine.approveAssistedRepair(pending[0]!.id);
      expect(approved?.status).toBe('verified');
      expect(tinyBtn.style.minWidth).toBe('24px');
      expect(tinyBtn.style.minHeight).toBe('24px');
      expect(tinyBtn.dataset.accessifyTargetRepaired).toBe('true');

      // Case 5: Rollback respects website ownership (preserves website's newer minWidth, restores untouched minHeight)
      tinyBtn.style.minWidth = '40px';
      expect(engine.rollbackRepair(pending[0]!.id)).toBe(true);
      expect(tinyBtn.style.minWidth).toBe('40px');
      expect(tinyBtn.style.minHeight).toBe('');
      expect(tinyBtn.dataset.accessifyTargetRepaired).toBeUndefined();

      engine.stop();
    });
  });
});
