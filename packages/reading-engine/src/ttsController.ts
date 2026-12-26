import {
  ACCESSIFY_STYLE_ATTR,
  clamp,
  sanitizeText,
  type ReadingSettings,
  type TtsPlaybackState,
} from '@accessify/core';
import { extractReadableBlocks, splitSentences } from './textExtractor.js';

const TTS_STYLE_ID = 'accessify-tts-highlight-style';
const TTS_PARAGRAPH_ATTR = 'data-accessify-tts-active';
const TTS_SENTENCE_HIGHLIGHT_NAME = 'accessify-tts-sentence';
const TTS_WORD_HIGHLIGHT_NAME = 'accessify-tts-word';

interface CustomHighlightRegistryLike {
  set: (name: string, highlight: unknown) => void;
  delete: (name: string) => boolean;
}

type HighlightCtorLike = new (...ranges: AbstractRange[]) => unknown;

function getCustomHighlightApi(
  doc: Document
): { highlights: CustomHighlightRegistryLike; HighlightCtor: HighlightCtorLike } | null {
  const win = doc.defaultView ?? (typeof window !== 'undefined' ? window : null);
  const cssObj = (win as unknown as { CSS?: { highlights?: CustomHighlightRegistryLike } })?.CSS;
  const HighlightCtor = (win as unknown as { Highlight?: HighlightCtorLike })?.Highlight;
  if (
    cssObj?.highlights &&
    typeof cssObj.highlights.set === 'function' &&
    typeof cssObj.highlights.delete === 'function' &&
    typeof HighlightCtor === 'function'
  ) {
    return { highlights: cssObj.highlights, HighlightCtor };
  }
  return null;
}

export interface TtsVoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

interface SpeechQueueItem {
  text: string;
  element: Element | null;
}

export type TtsStateListener = (state: TtsPlaybackState) => void;

export class TtsController {
  private queue: SpeechQueueItem[] = [];
  private currentIndex = 0;
  private playbackSessionId = 0;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private activeElement: Element | null = null;
  private activeHighlightMark: HTMLElement | null = null;
  private activeHighlightTextNode: Text | null = null;
  private activeHighlightOffset = 0;
  private activeHighlightLength = 0;
  private currentSettings: ReadingSettings | null = null;
  private readonly listeners = new Set<TtsStateListener>();
  private state: TtsPlaybackState;

  constructor(private readonly doc: Document) {
    const supported = this.isSupported();
    this.state = {
      supported,
      status: supported ? 'idle' : 'unsupported',
      progressPercent: 0,
      currentSentence: '',
    };
  }

  private getSpeechSynthesis(): SpeechSynthesis | null {
    const win = this.doc.defaultView ?? (typeof window !== 'undefined' ? window : null);
    if (!win || !('speechSynthesis' in win) || typeof SpeechSynthesisUtterance === 'undefined') {
      return null;
    }
    return win.speechSynthesis;
  }

  isSupported(): boolean {
    return this.getSpeechSynthesis() !== null;
  }

  getVoices(): TtsVoiceInfo[] {
    const synth = this.getSpeechSynthesis();
    if (!synth) return [];
    return synth.getVoices().map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
    }));
  }

  getState(): TtsPlaybackState {
    return { ...this.state };
  }

  subscribe(listener: TtsStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial: Partial<TtsPlaybackState>): void {
    this.state = { ...this.state, ...partial };
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private ensureHighlightStyles(): void {
    if (this.doc.getElementById(TTS_STYLE_ID)) return;
    const style = this.doc.createElement('style');
    style.id = TTS_STYLE_ID;
    style.setAttribute(ACCESSIFY_STYLE_ATTR, 'tts');
    style.textContent = `
      [${TTS_PARAGRAPH_ATTR}="true"] {
        background-color: rgba(37, 99, 235, 0.14) !important;
        outline: 2px solid rgba(37, 99, 235, 0.55) !important;
        outline-offset: 2px !important;
        border-radius: 4px !important;
      }
      mark[data-accessify-tts-sentence="true"] {
        background-color: #fde047 !important;
        color: #0f172a !important;
        border-radius: 2px !important;
        padding: 0 2px !important;
      }
      ::highlight(${TTS_SENTENCE_HIGHLIGHT_NAME}) {
        background-color: #fde047;
        color: #0f172a;
      }
      ::highlight(${TTS_WORD_HIGHLIGHT_NAME}) {
        background-color: #93c5fd;
        color: #0f172a;
      }
    `;
    (this.doc.head ?? this.doc.documentElement).appendChild(style);
  }

  readPage(settings: ReadingSettings): boolean {
    if (!settings.ttsEnabled) {
      this.stop();
      return false;
    }
    const synth = this.getSpeechSynthesis();
    if (!synth) {
      this.emit({
        supported: false,
        status: 'unsupported',
        errorMessage: 'Web Speech API text-to-speech is not supported in this browser environment.',
      });
      return false;
    }

    this.stop();
    this.currentSettings = settings;

    const blocks = extractReadableBlocks(this.doc);
    const items: SpeechQueueItem[] = [];
    for (const block of blocks) {
      for (const sentence of block.sentences) {
        items.push({ text: sentence, element: block.element });
      }
    }

    if (items.length === 0) {
      this.emit({
        status: 'idle',
        progressPercent: 0,
        currentSentence: '',
        errorMessage: 'No readable page text was found.',
      });
      return false;
    }

    this.queue = items;
    this.currentIndex = 0;
    this.ensureHighlightStyles();
    this.speakCurrent();
    return true;
  }

  readSelection(settings: ReadingSettings): boolean {
    if (!settings.ttsEnabled) {
      this.stop();
      return false;
    }
    const synth = this.getSpeechSynthesis();
    if (!synth) {
      this.emit({
        supported: false,
        status: 'unsupported',
        errorMessage: 'Web Speech API text-to-speech is not supported in this browser environment.',
      });
      return false;
    }

    const selection = this.doc.defaultView?.getSelection();
    const selectedText = selection?.toString().trim() ?? '';
    if (!selectedText) {
      return this.readPage(settings);
    }

    this.stop();
    this.currentSettings = settings;

    const anchorEl =
      selection?.anchorNode?.nodeType === 1
        ? (selection.anchorNode as Element)
        : (selection?.anchorNode?.parentElement ?? null);

    const sentences = splitSentences(selectedText);
    this.queue = sentences.map((sentence) => ({ text: sentence, element: anchorEl }));
    this.currentIndex = 0;
    this.ensureHighlightStyles();
    this.speakCurrent();
    return true;
  }

  /**
   * Starts speech synthesis from a specific clicked prose element and continues
   * smoothly through subsequent readable blocks on the page.
   */
  readFromElement(startElement: Element, settings: ReadingSettings): boolean {
    if (!settings.ttsEnabled) {
      this.stop();
      return false;
    }
    const synth = this.getSpeechSynthesis();
    if (!synth) {
      this.emit({
        supported: false,
        status: 'unsupported',
        errorMessage: 'Web Speech API text-to-speech is not supported in this browser environment.',
      });
      return false;
    }

    this.stop();
    this.currentSettings = settings;

    const blocks = extractReadableBlocks(this.doc);
    const startIdx = blocks.findIndex(
      (b) => b.element === startElement || b.element.contains(startElement)
    );

    const items: SpeechQueueItem[] = [];
    if (startIdx >= 0) {
      for (let i = startIdx; i < blocks.length; i += 1) {
        const block = blocks[i]!;
        for (const sentence of block.sentences) {
          items.push({ text: sentence, element: block.element });
        }
      }
    } else {
      const fallbackText = (startElement.textContent ?? '').replace(/\s+/g, ' ').trim();
      for (const sentence of splitSentences(fallbackText)) {
        items.push({ text: sentence, element: startElement });
      }
    }

    if (items.length === 0) {
      return false;
    }

    this.queue = items;
    this.currentIndex = 0;
    this.ensureHighlightStyles();
    this.speakCurrent();
    return true;
  }

  pause(): void {
    const synth = this.getSpeechSynthesis();
    if (!synth || this.state.status !== 'playing') return;
    synth.pause();
    this.emit({ status: 'paused' });
  }

  resume(): void {
    const synth = this.getSpeechSynthesis();
    if (!synth || this.state.status !== 'paused') return;
    synth.resume();
    this.emit({ status: 'playing' });
  }

  stop(): void {
    this.playbackSessionId += 1;
    this.currentUtterance = null;
    const synth = this.getSpeechSynthesis();
    if (synth) {
      synth.cancel();
    }
    this.queue = [];
    this.currentIndex = 0;
    this.clearHighlights();
    this.doc.getElementById(TTS_STYLE_ID)?.remove();
    this.emit({
      status: this.isSupported() ? 'idle' : 'unsupported',
      progressPercent: 0,
      currentSentence: '',
      errorMessage: undefined,
    });
  }

  updateSettings(settings: ReadingSettings): void {
    this.currentSettings = settings;
    if (
      !settings.ttsEnabled &&
      (this.state.status === 'playing' || this.state.status === 'paused')
    ) {
      this.stop();
    }
  }

  private highlightAndScrollItem(item: { text: string; element?: Element | null }): void {
    if (!item.element || !this.doc.contains(item.element) || !this.currentSettings) return;
    if (this.currentSettings.highlightParagraph) {
      item.element.setAttribute(TTS_PARAGRAPH_ATTR, 'true');
      this.activeElement = item.element;
    }
    if (this.currentSettings.highlightSentence) {
      this.highlightSentenceInElement(item.element, item.text);
    }
    if (typeof item.element.scrollIntoView === 'function') {
      const prefersReduced = Boolean(
        this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
      );
      item.element.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  }

  private speakCurrent(): void {
    const synth = this.getSpeechSynthesis();
    if (!synth) return;

    const item = this.queue[this.currentIndex];
    if (!item) {
      this.stop();
      return;
    }

    const sessionId = this.playbackSessionId;
    this.clearHighlights();
    this.highlightAndScrollItem(item);

    const utterance = new SpeechSynthesisUtterance(item.text);
    // Retain reference on controller to prevent Chromium GC stalling onend callbacks
    this.currentUtterance = utterance;
    const rate = clamp(this.currentSettings?.speechRate ?? 1.0, 0.5, 2.5);
    utterance.rate = rate;

    if (this.currentSettings?.voiceURI) {
      const matched = synth.getVoices().find((v) => v.voiceURI === this.currentSettings?.voiceURI);
      if (matched) {
        utterance.voice = matched;
      }
    }

    const progress = Math.round(((this.currentIndex + 1) / this.queue.length) * 100);
    this.emit({
      status: 'playing',
      progressPercent: progress,
      currentSentence: sanitizeText(item.text, 240),
      errorMessage: undefined,
    });

    utterance.onboundary = (event) => {
      if (sessionId !== this.playbackSessionId || this.currentUtterance !== utterance) return;
      if (event.name !== 'word') return;
      if (!this.activeHighlightTextNode || !this.doc.contains(this.activeHighlightTextNode)) return;
      const customApi = getCustomHighlightApi(this.doc);
      if (!customApi) return;

      const textLen = this.activeHighlightTextNode.data.length;
      const charIdx = Math.max(0, event.charIndex ?? 0);
      const wordStart = Math.min(textLen, this.activeHighlightOffset + charIdx);
      const remaining = this.activeHighlightTextNode.data.slice(wordStart);
      const explicitLen =
        typeof event.charLength === 'number' && event.charLength > 0
          ? event.charLength
          : (new RegExp(/^\S+/).exec(remaining)?.[0]?.length ?? 0);
      const wordEnd = Math.min(
        textLen,
        this.activeHighlightOffset + this.activeHighlightLength,
        wordStart + explicitLen
      );
      if (wordEnd > wordStart) {
        const range = this.doc.createRange();
        range.setStart(this.activeHighlightTextNode, wordStart);
        range.setEnd(this.activeHighlightTextNode, wordEnd);
        customApi.highlights.set(TTS_WORD_HIGHLIGHT_NAME, new customApi.HighlightCtor(range));
      }
    };

    utterance.onboundary = (event) => {
      if (sessionId !== this.playbackSessionId || this.currentUtterance !== utterance) return;
      if (event.name !== 'word') return;
      if (!this.activeHighlightTextNode || !this.doc.contains(this.activeHighlightTextNode)) return;
      const customApi = getCustomHighlightApi(this.doc);
      if (!customApi) return;

      const textLen = this.activeHighlightTextNode.data.length;
      const charIdx = Math.max(0, event.charIndex ?? 0);
      const wordStart = Math.min(textLen, this.activeHighlightOffset + charIdx);
      const remaining = this.activeHighlightTextNode.data.slice(wordStart);
      const explicitLen =
        typeof event.charLength === 'number' && event.charLength > 0
          ? event.charLength
          : (new RegExp(/^\S+/).exec(remaining)?.[0]?.length ?? 0);
      const wordEnd = Math.min(
        textLen,
        this.activeHighlightOffset + this.activeHighlightLength,
        wordStart + explicitLen
      );
      if (wordEnd > wordStart) {
        const range = this.doc.createRange();
        range.setStart(this.activeHighlightTextNode, wordStart);
        range.setEnd(this.activeHighlightTextNode, wordEnd);
        customApi.highlights.set(TTS_WORD_HIGHLIGHT_NAME, new customApi.HighlightCtor(range));
      }
    };

    utterance.onend = () => {
      if (
        sessionId !== this.playbackSessionId ||
        this.currentUtterance !== utterance ||
        this.queue.length === 0
      ) {
        return;
      }
      this.currentUtterance = null;
      this.currentIndex += 1;
      if (this.currentIndex < this.queue.length) {
        this.speakCurrent();
      } else {
        this.stop();
      }
    };

    utterance.onerror = (event) => {
      if (sessionId !== this.playbackSessionId || this.currentUtterance !== utterance) return;
      if (event.error === 'canceled' || event.error === 'interrupted') {
        return;
      }
      this.currentUtterance = null;
      this.clearHighlights();
      this.emit({
        status: 'error',
        errorMessage: `Speech synthesis error: ${event.error}`,
      });
    };

    synth.speak(utterance);
  }

  /**
   * Highlights the matching sentence cleanly. Prefers the zero-DOM-mutation CSS Custom
   * Highlight API (leaving React/Vue/SPA DOM trees untouched) and falls back to a
   * reversible <mark> wrapper where CSS.highlights is unavailable.
   */
  private highlightSentenceInElement(element: Element, sentence: string): void {
    const walker = this.doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const needle = sentence.slice(0, 80).trim();
    if (!needle) return;

    const customApi = getCustomHighlightApi(this.doc);

    let currentNode: Node | null = walker.nextNode();
    while (currentNode) {
      const textContent = currentNode.textContent ?? '';
      const idx = textContent.indexOf(needle);
      if (idx !== -1 && currentNode.parentNode) {
        const matchLen = Math.min(sentence.length, textContent.length - idx);

        if (customApi && currentNode.nodeType === 3) {
          const textNode = currentNode as Text;
          const range = this.doc.createRange();
          range.setStart(textNode, idx);
          range.setEnd(textNode, idx + matchLen);
          customApi.highlights.set(TTS_SENTENCE_HIGHLIGHT_NAME, new customApi.HighlightCtor(range));
          this.activeHighlightTextNode = textNode;
          this.activeHighlightOffset = idx;
          this.activeHighlightLength = matchLen;
          return;
        }

        const before = textContent.slice(0, idx);
        const target = textContent.slice(idx, idx + matchLen);
        const after = textContent.slice(idx + matchLen);

        const mark = this.doc.createElement('mark');
        mark.dataset.accessifyTtsSentence = 'true';
        mark.textContent = target;

        const frag = this.doc.createDocumentFragment();
        if (before) frag.appendChild(this.doc.createTextNode(before));
        frag.appendChild(mark);
        if (after) frag.appendChild(this.doc.createTextNode(after));

        currentNode.parentNode.replaceChild(frag, currentNode);
        this.activeHighlightMark = mark;
        return;
      }
      currentNode = walker.nextNode();
    }
  }

  private clearHighlights(): void {
    const customApi = getCustomHighlightApi(this.doc);
    if (customApi) {
      customApi.highlights.delete(TTS_SENTENCE_HIGHLIGHT_NAME);
      customApi.highlights.delete(TTS_WORD_HIGHLIGHT_NAME);
    }
    this.activeHighlightTextNode = null;
    this.activeHighlightOffset = 0;
    this.activeHighlightLength = 0;

    if (this.activeHighlightMark?.parentNode) {
      const parent = this.activeHighlightMark.parentNode;
      parent.replaceChild(
        this.doc.createTextNode(this.activeHighlightMark.textContent ?? ''),
        this.activeHighlightMark
      );
      parent.normalize();
    }
    this.activeHighlightMark = null;

    if (this.activeElement) {
      this.activeElement.removeAttribute(TTS_PARAGRAPH_ATTR);
      this.activeElement = null;
    }
  }
}
