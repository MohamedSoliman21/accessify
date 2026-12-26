import { ACCESSIFY_ROOT_ATTR } from '@accessify/core';

const ANNOUNCER_ID = 'accessify-live-announcer';
const DUPLICATE_SUPPRESSION_MS = 400;

/**
 * Manages polite and assertive ARIA live regions for screen readers
 * (NVDA, VoiceOver, Windows Narrator) with separate channels and duplicate throttling.
 */
export class LiveRegionAnnouncer {
  private politeEl: HTMLElement | null = null;
  private assertiveEl: HTMLElement | null = null;
  private politeTimer: ReturnType<typeof setTimeout> | null = null;
  private assertiveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMessage = '';
  private lastAnnouncedAt = 0;

  constructor(private readonly doc: Document) {}

  private ensureMount(): void {
    if (this.politeEl && this.assertiveEl && this.doc.contains(this.politeEl)) {
      return;
    }

    const existing = this.doc.getElementById(ANNOUNCER_ID);
    existing?.remove();

    const container = this.doc.createElement('div');
    container.id = ANNOUNCER_ID;
    container.setAttribute(ACCESSIFY_ROOT_ATTR, 'announcer');
    Object.assign(container.style, {
      position: 'fixed',
      width: '1px',
      height: '1px',
      margin: '-1px',
      padding: '0',
      overflow: 'hidden',
      clip: 'rect(0, 0, 0, 0)',
      whiteSpace: 'nowrap',
      border: '0',
    });

    const polite = this.doc.createElement('div');
    polite.setAttribute('role', 'status');
    polite.setAttribute('aria-live', 'polite');
    polite.setAttribute('aria-atomic', 'true');

    const assertive = this.doc.createElement('div');
    assertive.setAttribute('role', 'alert');
    assertive.setAttribute('aria-live', 'assertive');
    assertive.setAttribute('aria-atomic', 'true');

    container.appendChild(polite);
    container.appendChild(assertive);
    (this.doc.body ?? this.doc.documentElement)?.appendChild(container);

    this.politeEl = polite;
    this.assertiveEl = assertive;
  }

  announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    const trimmed = message.trim();
    if (!trimmed) return;

    const now = Date.now();
    if (trimmed === this.lastMessage && now - this.lastAnnouncedAt < DUPLICATE_SUPPRESSION_MS) {
      return;
    }
    this.lastMessage = trimmed;
    this.lastAnnouncedAt = now;

    this.ensureMount();

    const target = priority === 'assertive' ? this.assertiveEl : this.politeEl;
    if (!target) return;

    // Clear first so screen readers re-announce repeated messages reliably without channel collisions
    target.textContent = '';
    if (priority === 'assertive') {
      if (this.assertiveTimer) clearTimeout(this.assertiveTimer);
      this.assertiveTimer = setTimeout(() => {
        target.textContent = trimmed;
        this.assertiveTimer = null;
      }, 30);
    } else {
      if (this.politeTimer) clearTimeout(this.politeTimer);
      this.politeTimer = setTimeout(() => {
        target.textContent = trimmed;
        this.politeTimer = null;
      }, 30);
    }
  }

  destroy(): void {
    if (this.politeTimer) {
      clearTimeout(this.politeTimer);
      this.politeTimer = null;
    }
    if (this.assertiveTimer) {
      clearTimeout(this.assertiveTimer);
      this.assertiveTimer = null;
    }
    this.doc.getElementById(ANNOUNCER_ID)?.remove();
    this.politeEl = null;
    this.assertiveEl = null;
  }
}
