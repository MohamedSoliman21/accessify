import { ACCESSIFY_STYLE_ATTR, type AccessifySettings } from '@accessify/core';
import { ensureColorFilterSvg, removeColorFilterSvg } from './colorFilters.js';
import { generateVisualCss } from './cssGenerator.js';

const VISUAL_STYLE_ID = 'accessify-visual-engine-style';

export class VisualEngine {
  private lastCss = '';

  constructor(private readonly doc: Document) {}

  apply(settings: AccessifySettings): void {
    if (!settings.enabled) {
      this.reset();
      return;
    }

    ensureColorFilterSvg(this.doc, settings.visual.colorFilter);
    const css = generateVisualCss(settings);
    this.lastCss = css;

    let styleEl = this.doc.getElementById(VISUAL_STYLE_ID) as HTMLStyleElement | null;
    if (!css) {
      styleEl?.remove();
      return;
    }

    if (!styleEl) {
      styleEl = this.doc.createElement('style');
      styleEl.id = VISUAL_STYLE_ID;
      styleEl.setAttribute(ACCESSIFY_STYLE_ATTR, 'visual');
      (this.doc.head ?? this.doc.documentElement).appendChild(styleEl);
    }

    if (styleEl.textContent !== css) {
      styleEl.textContent = css;
    }
  }

  reset(): void {
    this.doc.getElementById(VISUAL_STYLE_ID)?.remove();
    removeColorFilterSvg(this.doc);
    this.lastCss = '';
  }

  isApplied(): boolean {
    return this.doc.getElementById(VISUAL_STYLE_ID) !== null;
  }

  getAppliedCss(): string {
    return this.lastCss;
  }
}
