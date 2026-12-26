import {
  ACCESSIFY_ROOT_ATTR,
  ACCESSIFY_STYLE_ATTR,
  isInsideSensitiveZone,
  type AccessifySettings,
  type TtsPlaybackState,
} from '@accessify/core';
import { ReadingModeOverlay, ReadingProgressBar, ReadingRuler } from './readingOverlays.js';
import { TtsController, type TtsStateListener, type TtsVoiceInfo } from './ttsController.js';

const CLICK_TO_READ_STYLE_ID = 'accessify-tts-click-to-read-style';

export class ReadingEngine {
  private readonly tts: TtsController;
  private readonly ruler: ReadingRuler;
  private readonly progressBar: ReadingProgressBar;
  private readonly readerOverlay: ReadingModeOverlay;
  private latestSettings: AccessifySettings | null = null;
  private userDismissedAutoReadingMode = false;
  private clickToReadHandler: ((e: MouseEvent) => void) | null = null;

  constructor(private readonly doc: Document) {
    this.tts = new TtsController(doc);
    this.ruler = new ReadingRuler(doc);
    this.progressBar = new ReadingProgressBar(doc);
    this.readerOverlay = new ReadingModeOverlay(doc);
  }

  apply(settings: AccessifySettings): void {
    this.latestSettings = settings;
    if (!settings.enabled) {
      this.reset();
      return;
    }

    this.tts.updateSettings(settings.reading);

    if (settings.reading.readingRuler) {
      this.ruler.enable(
        settings.reading.readingRulerHeight,
        settings.reading.readingRulerOpacity,
        settings.reading.readingRulerMode
      );
    } else {
      this.ruler.disable();
    }

    if (settings.reading.ttsEnabled && settings.reading.ttsClickToRead) {
      this.enableClickToRead();
    } else {
      this.disableClickToRead();
    }

    if (settings.reading.readingProgress) {
      this.progressBar.enable();
    } else {
      this.progressBar.disable();
    }

    const wantsReadingMode = settings.reading.readingMode || settings.cognitive.simplifiedReading;
    if (wantsReadingMode) {
      if (!this.readerOverlay.isActive() && !this.userDismissedAutoReadingMode) {
        this.openReadingMode();
      }
    } else {
      this.userDismissedAutoReadingMode = false;
      if (this.readerOverlay.isActive()) {
        this.readerOverlay.close();
      }
    }
  }

  openReadingMode(onClose?: () => void): void {
    if (!this.latestSettings) return;
    this.userDismissedAutoReadingMode = false;
    this.readerOverlay.open(this.latestSettings, {
      onClose: () => {
        this.userDismissedAutoReadingMode = true;
        onClose?.();
      },
      onReadAloud: () => this.readPage(),
    });
  }

  closeReadingMode(): void {
    this.userDismissedAutoReadingMode = true;
    this.readerOverlay.close();
  }

  isReadingModeActive(): boolean {
    return this.readerOverlay.isActive();
  }

  readPage(): boolean {
    if (!this.latestSettings) return false;
    return this.tts.readPage(this.latestSettings.reading);
  }

  readSelection(): boolean {
    if (!this.latestSettings) return false;
    return this.tts.readSelection(this.latestSettings.reading);
  }

  readFromElement(element: Element): boolean {
    if (!this.latestSettings) return false;
    return this.tts.readFromElement(element, this.latestSettings.reading);
  }

  private enableClickToRead(): void {
    if (this.clickToReadHandler) return;

    if (!this.doc.getElementById(CLICK_TO_READ_STYLE_ID)) {
      const style = this.doc.createElement('style');
      style.id = CLICK_TO_READ_STYLE_ID;
      style.setAttribute(ACCESSIFY_STYLE_ATTR, 'tts-click-to-read');
      style.textContent = `
        :is(p, li, blockquote, h1, h2, h3, h4, h5, h6):not([${ACCESSIFY_ROOT_ATTR}]):not([${ACCESSIFY_ROOT_ATTR}] *):hover {
          cursor: pointer !important;
          outline: 1px dashed rgba(37, 99, 235, 0.5) !important;
          outline-offset: 2px !important;
        }
      `;
      (this.doc.head ?? this.doc.documentElement)?.appendChild(style);
    }

    this.clickToReadHandler = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey) return;
      const selectionText = this.doc.defaultView?.getSelection()?.toString().trim() ?? '';
      if (selectionText.length > 0) return;

      const target = event.target as Element | null;
      if (!target) return;
      if (target.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return;
      if (
        target.closest(
          'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [contenteditable]'
        )
      ) {
        return;
      }

      const block = target.closest('p, li, blockquote, h1, h2, h3, h4, h5, h6');
      if (!block || isInsideSensitiveZone(block) || !this.latestSettings) return;
      this.tts.readFromElement(block, this.latestSettings.reading);
    };

    this.doc.addEventListener('click', this.clickToReadHandler);
  }

  private disableClickToRead(): void {
    if (this.clickToReadHandler) {
      this.doc.removeEventListener('click', this.clickToReadHandler);
      this.clickToReadHandler = null;
    }
    this.doc.getElementById(CLICK_TO_READ_STYLE_ID)?.remove();
  }

  pauseSpeech(): void {
    this.tts.pause();
  }

  resumeSpeech(): void {
    this.tts.resume();
  }

  stopSpeech(): void {
    this.tts.stop();
  }

  getTtsState(): TtsPlaybackState {
    return this.tts.getState();
  }

  getVoices(): TtsVoiceInfo[] {
    return this.tts.getVoices();
  }

  subscribeTts(listener: TtsStateListener): () => void {
    return this.tts.subscribe(listener);
  }

  reset(): void {
    this.disableClickToRead();
    this.tts.stop();
    this.ruler.disable();
    this.progressBar.disable();
    this.readerOverlay.close();
  }
}
