import {
  ACCESSIFY_ROOT_ATTR,
  clamp,
  type AccessifySettings,
  type ReadingRulerMode,
} from '@accessify/core';
import { findMatchingGlossaryTerms } from './glossary.js';
import {
  detectSensitiveDocumentContext,
  estimateReadingTime,
  extractDocumentTitle,
  extractReadableBlocks,
} from './textExtractor.js';

const RULER_HOST_ID = 'accessify-reading-ruler-host';
const PROGRESS_HOST_ID = 'accessify-reading-progress-host';
const READER_HOST_ID = 'accessify-reading-mode-host';

export class ReadingRuler {
  private host: HTMLElement | null = null;
  private band: HTMLElement | null = null;
  private topCurtain: HTMLElement | null = null;
  private bottomCurtain: HTMLElement | null = null;
  private mouseHandler: ((e: MouseEvent) => void) | null = null;
  private focusHandler: ((e: FocusEvent) => void) | null = null;
  private heightPx = 44;
  private opacity = 0.22;
  private mode: ReadingRulerMode = 'highlight';
  private currentTopPx = 220;

  constructor(private readonly doc: Document) {}

  enable(heightPx: number, opacity: number, mode: ReadingRulerMode = 'highlight'): void {
    const modeChanged = this.mode !== mode;
    this.heightPx = heightPx;
    this.opacity = opacity;
    this.mode = mode;

    if (!this.host || !this.doc.contains(this.host) || modeChanged) {
      this.mount(heightPx, opacity, mode);
    } else if (mode === 'highlight' && this.band) {
      this.band.style.height = `${heightPx}px`;
      this.band.style.backgroundColor = `rgba(8, 108, 104, ${opacity.toFixed(2)})`;
    } else if (mode === 'mask') {
      this.updateMaskPosition(this.currentTopPx);
    }
  }

  private updateMaskPosition(topPx: number): void {
    const safeTop = Math.max(0, Math.round(topPx));
    this.currentTopPx = safeTop;
    const dimAlpha = clamp(this.opacity + 0.35, 0.4, 0.82).toFixed(2);
    if (this.topCurtain) {
      this.topCurtain.style.height = `${safeTop}px`;
      this.topCurtain.style.backgroundColor = `rgba(11, 16, 18, ${dimAlpha})`;
    }
    if (this.bottomCurtain) {
      this.bottomCurtain.style.top = `${safeTop + this.heightPx}px`;
      this.bottomCurtain.style.backgroundColor = `rgba(11, 16, 18, ${dimAlpha})`;
    }
  }

  private mount(heightPx: number, opacity: number, mode: ReadingRulerMode): void {
    this.disable();
    const host = this.doc.createElement('div');
    host.id = RULER_HOST_ID;
    host.setAttribute(ACCESSIFY_ROOT_ATTR, 'reading-ruler');
    host.setAttribute('aria-hidden', 'true');
    host.dataset.rulerMode = mode;
    Object.assign(host.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '2147483640',
    });

    const shadow = host.attachShadow({ mode: 'open' });
    const win = this.doc.defaultView;
    const initialTop = Math.max(0, Math.round(((win?.innerHeight ?? 720) - heightPx) * 0.4));
    this.currentTopPx = initialTop;

    if (mode === 'mask') {
      const topCurtain = this.doc.createElement('div');
      topCurtain.dataset.accessifyMaskCurtain = 'top';
      Object.assign(topCurtain.style, {
        position: 'fixed',
        left: '0',
        right: '0',
        top: '0',
        height: `${initialTop}px`,
        borderBottom: '2px solid rgba(48, 223, 207, 0.85)',
        pointerEvents: 'none',
        transition: 'height 40ms linear',
      });

      const bottomCurtain = this.doc.createElement('div');
      bottomCurtain.dataset.accessifyMaskCurtain = 'bottom';
      Object.assign(bottomCurtain.style, {
        position: 'fixed',
        left: '0',
        right: '0',
        top: `${initialTop + heightPx}px`,
        bottom: '0',
        borderTop: '2px solid rgba(48, 223, 207, 0.85)',
        pointerEvents: 'none',
        transition: 'top 40ms linear',
      });

      shadow.append(topCurtain, bottomCurtain);
      this.topCurtain = topCurtain;
      this.bottomCurtain = bottomCurtain;
      this.updateMaskPosition(initialTop);
    } else {
      const band = this.doc.createElement('div');
      band.dataset.accessifyRulerBand = 'true';
      Object.assign(band.style, {
        position: 'fixed',
        left: '0',
        right: '0',
        top: `${initialTop}px`,
        height: `${heightPx}px`,
        backgroundColor: `rgba(8, 108, 104, ${opacity.toFixed(2)})`,
        borderTop: '2px solid rgba(8, 108, 104, 0.7)',
        borderBottom: '2px solid rgba(8, 108, 104, 0.7)',
        pointerEvents: 'none',
        transition: 'top 40ms linear',
      });

      shadow.appendChild(band);
      this.band = band;
    }

    (this.doc.body ?? this.doc.documentElement)?.appendChild(host);
    this.host = host;

    const moveToCenterY = (centerY: number): void => {
      const topY = Math.max(0, centerY - this.heightPx / 2);
      if (this.mode === 'mask') {
        this.updateMaskPosition(topY);
      } else if (this.band) {
        this.band.style.top = `${topY}px`;
      }
    };

    this.mouseHandler = (e: MouseEvent) => {
      moveToCenterY(e.clientY);
    };
    this.focusHandler = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (!target || target.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return;
      if (typeof target.getBoundingClientRect === 'function') {
        const rect = target.getBoundingClientRect();
        moveToCenterY(rect.top + rect.height / 2);
      }
    };

    win?.addEventListener('mousemove', this.mouseHandler, { passive: true });
    this.doc.addEventListener('focusin', this.focusHandler, { passive: true });
  }

  disable(): void {
    const win = this.doc.defaultView;
    if (this.mouseHandler) {
      win?.removeEventListener('mousemove', this.mouseHandler);
      this.mouseHandler = null;
    }
    if (this.focusHandler) {
      this.doc.removeEventListener('focusin', this.focusHandler);
      this.focusHandler = null;
    }
    this.doc.getElementById(RULER_HOST_ID)?.remove();
    this.host = null;
    this.band = null;
    this.topCurtain = null;
    this.bottomCurtain = null;
  }
}

export class ReadingProgressBar {
  private host: HTMLElement | null = null;
  private bar: HTMLElement | null = null;
  private scrollHandler: (() => void) | null = null;
  private rafId: number | null = null;

  constructor(private readonly doc: Document) {}

  enable(): void {
    if (this.host && this.doc.contains(this.host)) return;
    this.disable();

    const host = this.doc.createElement('div');
    host.id = PROGRESS_HOST_ID;
    host.setAttribute(ACCESSIFY_ROOT_ATTR, 'reading-progress');
    host.setAttribute('aria-hidden', 'true');
    Object.assign(host.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      right: '0',
      height: '4px',
      pointerEvents: 'none',
      zIndex: '2147483641',
    });

    const shadow = host.attachShadow({ mode: 'open' });
    const track = this.doc.createElement('div');
    Object.assign(track.style, {
      width: '100%',
      height: '4px',
      backgroundColor: 'rgba(15, 23, 42, 0.14)',
    });

    const bar = this.doc.createElement('div');
    Object.assign(bar.style, {
      width: '0%',
      height: '100%',
      backgroundColor: '#086c68',
      transition: 'width 80ms ease-out',
    });

    track.appendChild(bar);
    shadow.appendChild(track);
    (this.doc.body ?? this.doc.documentElement)?.appendChild(host);

    this.host = host;
    this.bar = bar;

    const update = (): void => {
      this.rafId = null;
      if (!this.bar) return;
      const win = this.doc.defaultView;
      const docEl = this.doc.documentElement;
      const scrollTop = win?.scrollY ?? docEl.scrollTop ?? 0;
      const maxScroll = Math.max(1, docEl.scrollHeight - (win?.innerHeight ?? docEl.clientHeight));
      const pct = Math.min(100, Math.max(0, Math.round((scrollTop / maxScroll) * 100)));
      this.bar.style.width = `${pct}%`;
    };

    this.scrollHandler = () => {
      if (this.rafId !== null) return;
      const win = this.doc.defaultView;
      if (win && typeof win.requestAnimationFrame === 'function') {
        this.rafId = win.requestAnimationFrame(update);
      } else {
        update();
      }
    };

    this.doc.defaultView?.addEventListener('scroll', this.scrollHandler, { passive: true });
    update();
  }

  disable(): void {
    const win = this.doc.defaultView;
    if (this.scrollHandler) {
      win?.removeEventListener('scroll', this.scrollHandler);
      this.scrollHandler = null;
    }
    if (this.rafId !== null && win && typeof win.cancelAnimationFrame === 'function') {
      win.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.doc.getElementById(PROGRESS_HOST_ID)?.remove();
    this.host = null;
    this.bar = null;
  }
}

export interface ReadingModeCallbacks {
  onClose: () => void;
  onReadAloud: () => void;
}

/**
 * Isolated Shadow DOM Distraction-Free Reading Mode.
 * Always preserves complete access to the original page and never silently alters
 * legal, financial, medical, or transactional content.
 */
export class ReadingModeOverlay {
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private previousFocus: HTMLElement | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private active = false;

  constructor(private readonly doc: Document) {}

  isActive(): boolean {
    return this.active && this.host !== null && this.doc.contains(this.host);
  }

  open(settings: AccessifySettings, callbacks: ReadingModeCallbacks): void {
    this.close();
    this.previousFocus = this.doc.activeElement as HTMLElement | null;

    const blocks = extractReadableBlocks(this.doc);
    const title = extractDocumentTitle(this.doc);
    const sensitive = detectSensitiveDocumentContext(this.doc);
    const fullText = blocks.map((b) => b.text).join(' ');
    const readingTime = estimateReadingTime(fullText);
    const glossaryMatches = settings.cognitive.terminologyHelper
      ? findMatchingGlossaryTerms(fullText)
      : [];

    const host = this.doc.createElement('div');
    host.id = READER_HOST_ID;
    host.setAttribute(ACCESSIFY_ROOT_ATTR, 'reading-mode');
    Object.assign(host.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2147483644',
    });

    const shadow = host.attachShadow({ mode: 'open' });
    this.shadow = shadow;
    const readerFontFamily = settings.reading.readableTypography
      ? 'Georgia, Cambria, "Segoe UI", serif'
      : 'system-ui, -apple-system, "Segoe UI", sans-serif';
    const readerLineHeight = settings.reading.readableTypography
      ? Math.max(1.75, settings.visual.lineHeight)
      : settings.visual.lineHeight;
    const readerFontSizePx = Math.round(18 * (settings.visual.fontSizeScale / 100));

    const style = this.doc.createElement('style');
    style.textContent = `
      :host { all: initial; }
      .overlay {
        position: fixed;
        inset: 0;
        overflow-y: auto;
        scrollbar-width: none;
        -ms-overflow-style: none;
        background: #f6f8f7;
        color: #0e171a;
        font-family: ${readerFontFamily};
        line-height: ${readerLineHeight.toFixed(2)};
        font-size: ${Math.max(15, Math.min(32, readerFontSizePx))}px;
      }
      .overlay::-webkit-scrollbar { display: none; }
      .overlay[data-reader-theme="sepia"] {
        background: #f6efe2;
        color: #292524;
      }
      .overlay[data-reader-theme="dark"] {
        background: #0b1012;
        color: #f2f7f6;
      }
      .header {
        position: sticky;
        top: 0;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 24px;
        background: #ffffff;
        border-bottom: 1px solid #d6e0dd;
        font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
        font-size: 14px;
      }
      .overlay[data-reader-theme="dark"] .header {
        background: #12191c;
        border-bottom-color: #253439;
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      button {
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        padding: 8px 12px;
        border-radius: 8px;
        border: 1px solid #a7b8b5;
        background: #ffffff;
        color: #0e171a;
        cursor: pointer;
      }
      .overlay[data-reader-theme="dark"] button {
        background: #182226;
        border-color: #354950;
        color: #f2f7f6;
      }
      button:hover { background: #e3f6f4; border-color: #086c68; }
      .overlay[data-reader-theme="dark"] button:hover { background: #0d2b2a; border-color: #30dfcf; }
      button:focus-visible { outline: 2.5px solid #086c68; outline-offset: 2px; }
      .overlay[data-reader-theme="dark"] button:focus-visible { outline-color: #30dfcf; }
      button[aria-pressed="true"] {
        background: #086c68;
        border-color: #065552;
        color: #ffffff;
      }
      .overlay[data-reader-theme="dark"] button[aria-pressed="true"],
      .overlay[data-reader-theme="dark"] button.primary {
        background: #30dfcf;
        border-color: #30dfcf;
        color: #051a19;
      }
      button.primary {
        background: #086c68;
        border-color: #065552;
        color: #ffffff;
      }
      button.primary:hover { background: #065552; }
      .overlay[data-reader-theme="dark"] button.primary:hover { background: #5cead9; }
      .layout {
        display: flex;
        justify-content: center;
        gap: 32px;
        padding: 36px 24px 80px;
      }
      .article {
        width: 100%;
        max-width: ${settings.reading.textWidthCh}ch;
      }
      .notice {
        font-family: system-ui, sans-serif;
        font-size: 14px;
        padding: 12px 16px;
        border-radius: 10px;
        margin-bottom: 20px;
        background: #fef3c7;
        color: #78350f;
        border: 1px solid #f59e0b;
      }
      h1 { font-size: 1.9em; line-height: 1.25; margin: 0 0 18px; }
      h2, h3, h4, h5, h6 { margin: 1.4em 0 0.5em; line-height: 1.35; }
      p, li, blockquote { margin: 0 0 1.15em; }
      ul { padding-left: 1.4em; margin: 0 0 1.15em; }
      blockquote {
        border-left: 4px solid #086c68;
        padding-left: 16px;
        font-style: italic;
      }
      .overlay[data-reader-theme="dark"] blockquote {
        border-left-color: #30dfcf;
      }
      .glossary {
        width: 300px;
        flex-shrink: 0;
        font-family: system-ui, sans-serif;
        font-size: 14px;
        line-height: 1.5;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 12px;
        padding: 16px;
        align-self: flex-start;
      }
      .overlay[data-reader-theme="dark"] .glossary {
        background: #12191c;
        border-color: #253439;
      }
      .glossary h2 { font-size: 15px; margin: 0 0 12px; }
      .term-item { margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #d6e0dd; }
      .overlay[data-reader-theme="dark"] .term-item { border-bottom-color: #253439; }
      .term-item:last-child { border-bottom: none; margin-bottom: 0; }
      .term-name { font-weight: 700; display: block; margin-bottom: 2px; }
      .meta {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 600;
        padding: 3px 10px;
        border-radius: 999px;
        background: #e3f6f4;
        color: #065552;
        border: 1px solid #99dcd6;
      }
      .overlay[data-reader-theme="dark"] .meta {
        background: #0d2b2a;
        color: #30dfcf;
        border-color: #1f5c59;
      }
      .toc {
        width: 260px;
        flex-shrink: 0;
        font-family: Inter, system-ui, sans-serif;
        font-size: 13px;
        line-height: 1.4;
        background: #ffffff;
        border: 1px solid #d6e0dd;
        border-radius: 12px;
        padding: 14px;
        align-self: flex-start;
        position: sticky;
        top: 72px;
        max-height: calc(100vh - 100px);
        overflow-y: auto;
      }
      .overlay[data-reader-theme="dark"] .toc {
        background: #12191c;
        border-color: #253439;
      }
      .toc h2 { font-size: 14px; margin: 0 0 10px; }
      .toc-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
      .toc-btn {
        width: 100%;
        text-align: left;
        background: transparent;
        border: 1px solid transparent;
        color: inherit;
        padding: 6px 8px;
        border-radius: 6px;
        font-weight: 500;
        font-size: 13px;
      }
      .toc-btn:hover { background: rgba(8, 108, 104, 0.12); border-color: rgba(8, 108, 104, 0.4); }
      .overlay[data-reader-theme="dark"] .toc-btn:hover { background: rgba(48, 223, 207, 0.12); border-color: rgba(48, 223, 207, 0.4); }
      .toc-hidden { display: none; }
    `;

    const overlay = this.doc.createElement('div');
    overlay.className = 'overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', `Reading mode: ${title}`);
    overlay.dataset.readerTheme = 'light';

    const layout = this.doc.createElement('div');
    layout.className = 'layout';

    const article = this.doc.createElement('main');
    article.className = 'article';

    if (sensitive.isSensitive) {
      const notice = this.doc.createElement('div');
      notice.className = 'notice';
      notice.setAttribute('role', 'note');
      notice.textContent =
        `Original content preserved verbatim (${sensitive.reasons.join('; ')}). ` +
        'Always verify legal, financial, medical, or form details on the original page.';
      article.appendChild(notice);
    }

    const heading = this.doc.createElement('h1');
    heading.id = 'accessify-rm-h-0';
    heading.textContent = title;
    article.appendChild(heading);

    const tocEntries: Array<{ id: string; level: number; text: string; element: HTMLElement }> = [
      { id: heading.id, level: 1, text: title, element: heading },
    ];

    if (blocks.length === 0) {
      const empty = this.doc.createElement('p');
      empty.textContent =
        'No standalone article text was detected on this page. Return to the original page to view interactive content.';
      article.appendChild(empty);
    } else {
      this.appendArticleBlocks(article, blocks, title, tocEntries);
    }

    const prefersReduced =
      settings.cognitive.reduceAnimations ||
      Boolean(this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    const tocNav = tocEntries.length > 1 ? this.buildTocDrawer(tocEntries, prefersReduced) : null;
    if (tocNav) {
      layout.appendChild(tocNav);
    }

    layout.appendChild(article);

    if (glossaryMatches.length > 0) {
      layout.appendChild(this.buildGlossaryAside(glossaryMatches));
    }

    const { header, closeBtn } = this.buildHeader(overlay, callbacks, {
      readingTime,
      tocNav,
      tocCount: tocEntries.length,
    });

    overlay.append(header, layout);
    shadow.append(style, overlay);
    (this.doc.body ?? this.doc.documentElement)?.appendChild(host);

    this.host = host;
    this.active = true;

    this.attachKeyHandler(callbacks);
    closeBtn.focus();
  }

  private appendArticleBlocks(
    article: HTMLElement,
    blocks: ReturnType<typeof extractReadableBlocks>,
    title: string,
    tocEntries: Array<{ id: string; level: number; text: string; element: HTMLElement }>
  ): void {
    let currentList: HTMLUListElement | null = null;
    for (const block of blocks) {
      if (block.tag === 'h1' && block.text === title) continue;
      if (block.tag === 'li') {
        if (!currentList) {
          currentList = this.doc.createElement('ul');
          article.appendChild(currentList);
        }
        const li = this.doc.createElement('li');
        li.textContent = block.text;
        currentList.appendChild(li);
        continue;
      }
      currentList = null;
      const safeTag = ['h2', 'h3', 'h4', 'h5', 'h6', 'p', 'blockquote'].includes(block.tag)
        ? block.tag
        : 'p';
      const node = this.doc.createElement(safeTag);
      node.textContent = block.text;
      if (/^h[2-6]$/.test(safeTag)) {
        const id = `accessify-rm-h-${tocEntries.length}`;
        node.id = id;
        tocEntries.push({
          id,
          level: Number(safeTag.slice(1)),
          text: block.text,
          element: node,
        });
      }
      article.appendChild(node);
    }
  }

  private buildGlossaryAside(
    glossaryMatches: ReturnType<typeof findMatchingGlossaryTerms>
  ): HTMLElement {
    const aside = this.doc.createElement('aside');
    aside.className = 'glossary';
    aside.setAttribute('aria-label', 'Plain-language terminology explanations');
    const glossaryHeading = this.doc.createElement('h2');
    glossaryHeading.textContent = 'Terminology Explanations';
    aside.appendChild(glossaryHeading);

    for (const match of glossaryMatches) {
      const item = this.doc.createElement('div');
      item.className = 'term-item';
      const termEl = this.doc.createElement('span');
      termEl.className = 'term-name';
      termEl.textContent = match.term;
      const descEl = this.doc.createElement('span');
      descEl.textContent = match.plainExplanation;
      item.append(termEl, descEl);
      aside.appendChild(item);
    }
    return aside;
  }

  private attachKeyHandler(callbacks: ReadingModeCallbacks): void {
    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
        callbacks.onClose();
        return;
      }
      if (e.key === 'Tab' && this.shadow) {
        const focusables = Array.from(
          this.shadow.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables.at(-1)!;
        const current = this.shadow.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!current || current === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (!current || current === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    this.doc.addEventListener('keydown', this.keyHandler, true);
  }

  private buildTocDrawer(
    entries: ReadonlyArray<{ id: string; level: number; text: string; element: HTMLElement }>,
    prefersReduced: boolean
  ): HTMLElement {
    const nav = this.doc.createElement('nav');
    nav.id = 'accessify-rm-toc';
    nav.className = 'toc toc-hidden';
    nav.setAttribute('aria-label', 'Table of Contents');

    const title = this.doc.createElement('h2');
    title.textContent = 'Contents';
    nav.appendChild(title);

    const list = this.doc.createElement('ul');
    list.className = 'toc-list';

    for (const entry of entries) {
      const li = this.doc.createElement('li');
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = 'toc-btn';
      btn.style.paddingLeft = `${8 + Math.max(0, entry.level - 1) * 12}px`;
      btn.textContent = entry.text;
      btn.addEventListener('click', () => {
        entry.element.setAttribute('tabindex', '-1');
        entry.element.focus();
        if (typeof entry.element.scrollIntoView === 'function') {
          entry.element.scrollIntoView({
            behavior: prefersReduced ? 'auto' : 'smooth',
            block: 'start',
          });
        }
      });
      li.appendChild(btn);
      list.appendChild(li);
    }

    nav.appendChild(list);
    return nav;
  }

  private buildHeader(
    overlay: HTMLElement,
    callbacks: { onReadAloud: () => void; onClose: () => void },
    meta: {
      readingTime: { words: number; minutes: number };
      tocNav: HTMLElement | null;
      tocCount: number;
    }
  ): { header: HTMLElement; closeBtn: HTMLButtonElement } {
    const header = this.doc.createElement('header');
    header.className = 'header';

    const leftGroup = this.doc.createElement('div');
    leftGroup.className = 'controls';
    const brand = this.doc.createElement('strong');
    brand.textContent = 'Accessify Reading Mode';
    leftGroup.appendChild(brand);

    if (meta.readingTime.words > 0) {
      const badge = this.doc.createElement('span');
      badge.className = 'meta';
      badge.dataset.accessifyReadingTime = 'true';
      badge.textContent = `~${meta.readingTime.minutes} min read · ${meta.readingTime.words} words`;
      leftGroup.appendChild(badge);
    }

    const controls = this.doc.createElement('div');
    controls.className = 'controls';

    if (meta.tocNav) {
      const tocNav = meta.tocNav;
      const tocBtn = this.createButton(`Contents (${meta.tocCount})`, () => {
        const isHidden = tocNav.classList.toggle('toc-hidden');
        tocBtn.setAttribute('aria-expanded', String(!isHidden));
      });
      tocBtn.setAttribute('aria-expanded', 'false');
      tocBtn.setAttribute('aria-controls', tocNav.id);
      controls.appendChild(tocBtn);
    }

    const themeButtons: Array<{ theme: string; btn: HTMLButtonElement }> = [];
    const selectTheme = (theme: string): void => {
      overlay.dataset.readerTheme = theme;
      for (const entry of themeButtons) {
        entry.btn.setAttribute('aria-pressed', String(entry.theme === theme));
      }
    };

    const themeLight = this.createButton('Light', () => selectTheme('light'));
    const themeSepia = this.createButton('Sepia', () => selectTheme('sepia'));
    const themeDark = this.createButton('Dark', () => selectTheme('dark'));
    themeButtons.push(
      { theme: 'light', btn: themeLight },
      { theme: 'sepia', btn: themeSepia },
      { theme: 'dark', btn: themeDark }
    );
    selectTheme('light');

    const readBtn = this.createButton('Read Aloud', () => callbacks.onReadAloud());
    const closeBtn = this.createButton('', () => {
      this.close();
      callbacks.onClose();
    });
    closeBtn.className = 'primary';
    closeBtn.setAttribute('aria-label', 'Return to Original Page');
    closeBtn.title = 'Return to Original Page';
    closeBtn.style.display = 'inline-flex';
    closeBtn.style.alignItems = 'center';
    closeBtn.style.justifyContent = 'center';
    closeBtn.style.width = '34px';
    closeBtn.style.height = '34px';
    closeBtn.style.padding = '0';
    closeBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

    controls.append(themeLight, themeSepia, themeDark, readBtn, closeBtn);
    header.append(leftGroup, controls);
    return { header, closeBtn };
  }

  private createButton(label: string, onClick: () => void): HTMLButtonElement {
    const btn = this.doc.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  close(): void {
    if (this.keyHandler) {
      this.doc.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = null;
    }
    this.doc.getElementById(READER_HOST_ID)?.remove();
    this.host = null;
    this.shadow = null;
    this.active = false;
    if (this.previousFocus && this.doc.contains(this.previousFocus)) {
      this.previousFocus.focus();
    }
    this.previousFocus = null;
  }
}
