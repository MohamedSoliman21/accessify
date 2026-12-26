import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSettings, getContrastRatio, parseColor } from '@accessify/core';
import { DALTONIZATION_MATRICES, VisualEngine, generateVisualCss } from '@accessify/visual-engine';

describe('@accessify/visual-engine', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML =
      '<main><h1>Title</h1><p>Body text</p><code>const a = 1;</code></main>';
  });

  it('generates scoped CSS excluding sensitive zones, nested code descendants, and Accessify UI without compounding em scaling', () => {
    const settings = createDefaultSettings();
    settings.visual.fontSizeScale = 135;
    settings.visual.fontFamily = 'opendyslexic';
    settings.visual.lineHeight = 1.9;
    settings.visual.letterSpacing = 0.08;
    settings.visual.wordSpacing = 0.16;
    settings.visual.theme = 'high-contrast';
    settings.visual.grayscale = 50;
    settings.visual.colorFilter = 'protanopia';
    settings.visual.highlightLinks = true;
    settings.visual.highlightButtons = true;
    settings.visual.largerCursor = true;
    settings.visual.readingWidthCh = 70;
    settings.visual.simplifyBackground = true;
    settings.cognitive.reduceAnimations = true;
    settings.motor.largerTargets = true;
    settings.motor.targetMinSize = 48;

    const css = generateVisualCss(settings);
    expect(css).toContain('font-size: 135%');
    expect(css).toContain('font-size: max(1rem, 1em)');
    expect(css).not.toContain('1.35em');
    expect(css).toContain('OpenDyslexic');
    expect(css).toContain('line-height: 1.90');
    expect(css).toContain('letter-spacing: 0.080em');
    expect(css).toContain('word-spacing: 0.160em');
    expect(css).toContain('body > :not([data-accessify-root])');
    expect(css).toContain('grayscale(50%) url(#accessify-cvd-protanopia)');
    expect(css).toContain(':not(code):not(code *):not(pre):not(pre *)');
    expect(css).toContain(':not([data-accessify-root])');
    expect(css).toContain('min-height: 48px');
    // High-contrast mode must not use a blanket `body *` background override that blacks out overlays on dark sites
    expect(css).not.toContain('body *:not([data-accessify-root])');
    expect(css).toContain(':not(:empty):not([aria-hidden="true"])');
  });

  it('uses true neutral-preserving Daltonization enhancement matrices (row sums equal 1.0)', () => {
    for (const key of ['protanopia', 'deuteranopia', 'tritanopia'] as const) {
      const nums = DALTONIZATION_MATRICES[key].trim().split(/\s+/).map(Number);
      expect(nums).toHaveLength(20);
      // Every RGB row sums to 1.0 so white/gray/black stay completely neutral
      const row0 = nums[0]! + nums[1]! + nums[2]!;
      const row1 = nums[5]! + nums[6]! + nums[7]!;
      const row2 = nums[10]! + nums[11]! + nums[12]!;
      expect(row0).toBeCloseTo(1, 2);
      expect(row1).toBeCloseTo(1, 2);
      expect(row2).toBeCloseTo(1, 2);
    }
  });

  it('applies and cleanly removes injected styles and SVG color filters on reset', () => {
    const engine = new VisualEngine(document);
    const settings = createDefaultSettings();
    settings.visual.theme = 'dark';
    settings.visual.colorFilter = 'deuteranopia';

    engine.apply(settings);
    expect(engine.isApplied()).toBe(true);
    expect(document.getElementById('accessify-svg-color-filters')).not.toBeNull();
    expect(document.getElementById('accessify-cvd-deuteranopia')).not.toBeNull();

    engine.reset();
    expect(engine.isApplied()).toBe(false);
    expect(document.getElementById('accessify-svg-color-filters')).toBeNull();
  });

  it('resets automatically when settings.enabled is false', () => {
    const engine = new VisualEngine(document);
    const settings = createDefaultSettings();
    settings.visual.highlightLinks = true;
    engine.apply(settings);
    expect(engine.isApplied()).toBe(true);

    settings.enabled = false;
    engine.apply(settings);
    expect(engine.isApplied()).toBe(false);
  });

  it('supports WCAG 1.4.12 paragraph spacing, RTL-aware start alignment, and WCAG AA warm/sepia themes', () => {
    const settings = createDefaultSettings();
    settings.visual.paragraphSpacingEm = 2.0;
    settings.visual.forceLeftAlign = true;
    settings.visual.theme = 'sepia';

    const sepiaCss = generateVisualCss(settings);
    expect(sepiaCss).toContain('margin-bottom: 2.00em !important');
    expect(sepiaCss).toContain('text-align: start !important');
    expect(sepiaCss).toContain('#f6efe2');
    expect(sepiaCss).toContain('#292524');

    // Verify sepia & warm-dark foreground/background pairs exceed WCAG AAA (7:1)
    expect(getContrastRatio(parseColor('#292524')!, parseColor('#f6efe2')!)).toBeGreaterThanOrEqual(
      7
    );
    expect(getContrastRatio(parseColor('#f5f0e6')!, parseColor('#1c1917')!)).toBeGreaterThanOrEqual(
      7
    );

    settings.visual.theme = 'warm-dark';
    const warmDarkCss = generateVisualCss(settings);
    expect(warmDarkCss).toContain('#1c1917');
    expect(warmDarkCss).toContain('#f5f0e6');
  });
});
