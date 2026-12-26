import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSettings } from '@accessify/core';
import {
  ReadingEngine,
  detectSensitiveDocumentContext,
  estimateReadingTime,
  extractReadableBlocks,
  findMatchingGlossaryTerms,
  splitSentences,
} from '@accessify/reading-engine';

describe('@accessify/reading-engine', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = `
      <header><nav><a href="/">Home</a></nav></header>
      <main>
        <h1>Understanding WCAG Standards</h1>
        <p>Screen reader support and proper contrast ratio improve everyday readability. ARIA landmarks help navigation.</p>
        <pre><code>ignore code snippet</code></pre>
      </main>
    `;
  });

  it('extracts readable main-content blocks while excluding nav and code blocks', () => {
    const blocks = extractReadableBlocks(document);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]?.text).toContain('Understanding WCAG Standards');
    expect(blocks[1]?.sentences.length).toBe(2);
    expect(blocks.some((b) => b.text.includes('ignore code snippet'))).toBe(false);
  });

  it('splits sentences and matches local offline glossary terms', () => {
    expect(splitSentences('First sentence. Second sentence! Third?')).toHaveLength(3);
    const matches = findMatchingGlossaryTerms(
      'WCAG guidelines explain contrast ratio and ARIA roles.'
    );
    expect(matches.map((m) => m.term)).toEqual(
      expect.arrayContaining(['WCAG', 'ARIA', 'contrast ratio'])
    );
  });

  it('detects sensitive legal/financial contexts so original content is flagged for preservation', () => {
    document.body.innerHTML = `
      <main>
        <h1>Checkout & Terms of Service</h1>
        <form><input type="text" name="cardNumber" /><input type="password" /></form>
      </main>
    `;
    const detection = detectSensitiveDocumentContext(document);
    expect(detection.isSensitive).toBe(true);
    expect(detection.reasons.length).toBeGreaterThan(0);
  });

  it('mounts and cleans up Reading Ruler, Progress Bar, and Shadow DOM Reading Mode', () => {
    const engine = new ReadingEngine(document);
    const settings = createDefaultSettings();
    settings.reading.readingRuler = true;
    settings.reading.readingProgress = true;
    settings.reading.readingMode = true;
    settings.cognitive.terminologyHelper = true;

    engine.apply(settings);
    expect(document.getElementById('accessify-reading-ruler-host')).not.toBeNull();
    expect(document.getElementById('accessify-reading-progress-host')).not.toBeNull();
    expect(engine.isReadingModeActive()).toBe(true);

    // Handle unsupported Web Speech API gracefully in jsdom
    expect(engine.getTtsState().supported).toBe(false);
    expect(engine.readPage()).toBe(false);

    engine.reset();
    expect(document.getElementById('accessify-reading-ruler-host')).toBeNull();
    expect(document.getElementById('accessify-reading-progress-host')).toBeNull();
    expect(engine.isReadingModeActive()).toBe(false);
  });

  it('preserves abbreviations and decimals in sentence splitting, skips ancestor-hidden text, and restores focus when Reading Mode closes', () => {
    expect(splitSentences('Dr. Smith scored 4.5 points. Next sentence!')).toEqual([
      'Dr. Smith scored 4.5 points.',
      'Next sentence!',
    ]);

    document.body.innerHTML = `
      <button id="opener">Open Reader</button>
      <article><p>First card text.</p></article>
      <article><p>Second card text.</p></article>
      <div aria-hidden="true"><p>Hidden from AT paragraph.</p></div>
      <ul><li>Item one</li><li>Item two</li></ul>
    `;
    const blocks = extractReadableBlocks(document);
    expect(blocks.some((b) => b.text.includes('First card text'))).toBe(true);
    expect(blocks.some((b) => b.text.includes('Second card text'))).toBe(true);
    expect(blocks.some((b) => b.text.includes('Hidden from AT'))).toBe(false);

    const opener = document.getElementById('opener')!;
    opener.focus();

    const engine = new ReadingEngine(document);
    const settings = createDefaultSettings();
    settings.reading.readingMode = true;
    engine.apply(settings);

    const host = document.getElementById('accessify-reading-mode-host')!;
    expect(host.shadowRoot?.querySelectorAll('ul > li').length).toBe(2);
    expect(host.shadowRoot?.querySelector('button[aria-pressed="true"]')?.textContent).toBe(
      'Light'
    );

    // Closing reading mode via Escape restores focus and prevents auto-reopen on next unrelated settings change
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(engine.isReadingModeActive()).toBe(false);
    expect(document.activeElement).toBe(opener);

    engine.apply({ ...settings, visual: { ...settings.visual, fontSizeScale: 110 } });
    expect(engine.isReadingModeActive()).toBe(false);
  });

  it('renders Reading Mode Table of Contents, estimated reading time, and Reading Mask aperture mode', () => {
    document.body.innerHTML = `
      <main>
        <h1>Accessibility Handbook</h1>
        <h2>Visual Contrast</h2>
        <p>${'Readable content words '.repeat(120)}</p>
        <h3>Color Vision</h3>
        <p>Daltonization helps distinguish hues cleanly.</p>
      </main>
    `;

    const est = estimateReadingTime(`${'word '.repeat(400)}`);
    expect(est.words).toBe(400);
    expect(est.minutes).toBe(2);
    expect(estimateReadingTime('日本語のテキストを読みやすくする').words).toBeGreaterThan(0);

    const engine = new ReadingEngine(document);
    const settings = createDefaultSettings();
    settings.reading.readingRuler = true;
    settings.reading.readingRulerMode = 'mask';
    settings.reading.readingMode = true;
    engine.apply(settings);

    // Mask mode renders top & bottom curtains with pointer-events: none
    const rulerHost = document.getElementById('accessify-reading-ruler-host')!;
    expect(rulerHost.dataset.rulerMode).toBe('mask');
    expect(
      rulerHost.shadowRoot?.querySelector('[data-accessify-mask-curtain="top"]')
    ).not.toBeNull();
    expect(
      rulerHost.shadowRoot?.querySelector('[data-accessify-mask-curtain="bottom"]')
    ).not.toBeNull();

    // Reading Mode renders reading time badge & interactive ToC drawer
    const readerHost = document.getElementById('accessify-reading-mode-host')!;
    expect(
      readerHost.shadowRoot?.querySelector('[data-accessify-reading-time="true"]')?.textContent
    ).toContain('min read');
    const tocToggle = Array.from(readerHost.shadowRoot!.querySelectorAll('button')).find((b) =>
      b.textContent?.startsWith('Contents (')
    )!;
    expect(tocToggle).toBeDefined();
    tocToggle.click();
    expect(tocToggle.getAttribute('aria-expanded')).toBe('true');

    const tocJumpBtn = Array.from(readerHost.shadowRoot!.querySelectorAll('.toc-btn')).find(
      (b) => b.textContent === 'Visual Contrast'
    ) as HTMLButtonElement;
    tocJumpBtn.click();
    expect(readerHost.shadowRoot!.activeElement?.textContent).toBe('Visual Contrast');

    engine.reset();
  });

  it('uses CSS Custom Highlight API without mutating DOM nodes and supports click-to-read paragraph mode', () => {
    const highlightMap = new Map<string, unknown>();
    const prevCSS = (window as unknown as { CSS?: unknown }).CSS;
    const prevHighlight = (window as unknown as { Highlight?: unknown }).Highlight;
    const prevSynth = (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
    const prevUtterance = (globalThis as unknown as { SpeechSynthesisUtterance?: unknown })
      .SpeechSynthesisUtterance;

    const spoken: string[] = [];
    class FakeHighlight {
      ranges: unknown[];
      constructor(...ranges: unknown[]) {
        this.ranges = ranges;
      }
    }
    class FakeUtterance {
      text: string;
      rate = 1;
      voice = null;
      onend: (() => void) | null = null;
      onerror: ((e: { error: string }) => void) | null = null;
      onboundary: ((e: { name: string; charIndex: number }) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    (window as unknown as { CSS: unknown }).CSS = {
      highlights: {
        set: (name: string, val: unknown) => highlightMap.set(name, val),
        delete: (name: string) => highlightMap.delete(name),
      },
    };
    (window as unknown as { Highlight: unknown }).Highlight = FakeHighlight;
    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
      FakeUtterance;
    (window as unknown as { speechSynthesis: unknown }).speechSynthesis = {
      speak: vi.fn((u: FakeUtterance) => spoken.push(u.text)),
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      getVoices: () => [],
    };

    try {
      document.body.innerHTML = `
        <main>
          <p id="p1">First paragraph sentence.</p>
          <p id="p2">Second paragraph clicked directly.</p>
        </main>
      `;
      const engine = new ReadingEngine(document);
      const settings = createDefaultSettings();
      settings.reading.ttsEnabled = true;
      settings.reading.ttsClickToRead = true;
      engine.apply(settings);

      const p2 = document.getElementById('p2')!;
      p2.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));

      expect(spoken[0]).toBe('Second paragraph clicked directly.');
      // Zero DOM mutation: no <mark> injected because CSS.highlights was used
      expect(p2.querySelector('mark')).toBeNull();
      expect(highlightMap.has('accessify-tts-sentence')).toBe(true);

      engine.reset();
      expect(highlightMap.has('accessify-tts-sentence')).toBe(false);
    } finally {
      (window as unknown as { CSS?: unknown }).CSS = prevCSS;
      (window as unknown as { Highlight?: unknown }).Highlight = prevHighlight;
      (window as unknown as { speechSynthesis?: unknown }).speechSynthesis = prevSynth;
      (globalThis as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance =
        prevUtterance;
    }
  });
});
