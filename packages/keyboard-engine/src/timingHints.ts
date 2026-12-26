import { ACCESSIFY_ROOT_ATTR, ACCESSIFY_STYLE_ATTR, sanitizeText } from '@accessify/core';

const TIMING_HINTS_STYLE_ID = 'accessify-timing-hints-style';
const TIMING_HINTS_HOST_ID = 'accessify-timing-hints-host';
const MAX_PRESERVED_ALERTS = 5;
const TRANSIENT_WINDOW_MS = 15_000;

interface TrackedAlertNode {
  text: string;
  observedAt: number;
}

interface PreservedAlert {
  id: string;
  text: string;
  capturedAt: string;
}

const ALERT_SELECTOR =
  '[role="alert"], [role="status"], [aria-live="assertive"], [aria-live="polite"]';

/**
 * WCAG 2.2 SC 2.2.1 (Timing Adjustable) conservative helper for `motor.extendedTimingHints`.
 *
 * 1. Injects a reversible stylesheet that pauses CSS auto-dismiss animations/transitions on
 *    hovered or focused live-region alerts without ever monkey-patching page JS timers.
 * 2. Watches transient page alerts/toasts (`role="alert"`, `role="status"`, `aria-live`) and,
 *    when a notification disappears quickly (<15s), preserves a sanitized copy in a compact,
 *    keyboard-accessible Shadow DOM tray with explicit Dismiss controls so motor-impaired or
 *    screen-magnifier users do not lose disappearing feedback.
 */
export class TimingHintsController {
  private enabled = false;
  private observer: MutationObserver | null = null;
  private trackedNodes = new Map<Element, TrackedAlertNode>();
  private preservedAlerts: PreservedAlert[] = [];
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private alertSeq = 0;

  constructor(private readonly doc: Document) {}

  enable(): void {
    if (this.enabled) return;
    this.enabled = true;
    this.injectHoverPauseStyle();
    this.seedExistingAlerts();
    this.startObserver();
  }

  disable(): void {
    this.enabled = false;
    this.observer?.disconnect();
    this.observer = null;
    this.trackedNodes.clear();
    this.preservedAlerts = [];
    this.doc.getElementById(TIMING_HINTS_STYLE_ID)?.remove();
    this.host?.remove();
    this.host = null;
    this.shadow = null;
  }

  getPreservedAlerts(): readonly PreservedAlert[] {
    return this.preservedAlerts.map((item) => ({ ...item }));
  }

  private injectHoverPauseStyle(): void {
    if (this.doc.getElementById(TIMING_HINTS_STYLE_ID)) return;
    const style = this.doc.createElement('style');
    style.id = TIMING_HINTS_STYLE_ID;
    style.setAttribute(ACCESSIFY_STYLE_ATTR, 'timing-hints');
    style.textContent = `
      :is(${ALERT_SELECTOR}):not([${ACCESSIFY_ROOT_ATTR}]):not([${ACCESSIFY_ROOT_ATTR}] *):hover,
      :is(${ALERT_SELECTOR}):not([${ACCESSIFY_ROOT_ATTR}]):not([${ACCESSIFY_ROOT_ATTR}] *):focus-within,
      :is(${ALERT_SELECTOR}):not([${ACCESSIFY_ROOT_ATTR}]):not([${ACCESSIFY_ROOT_ATTR}] *):hover *,
      :is(${ALERT_SELECTOR}):not([${ACCESSIFY_ROOT_ATTR}]):not([${ACCESSIFY_ROOT_ATTR}] *):focus-within * {
        animation-play-state: paused !important;
        transition-duration: 0s !important;
      }
    `;
    (this.doc.head ?? this.doc.documentElement)?.appendChild(style);
  }

  private isAlertElement(el: Element): boolean {
    if (el.hasAttribute(ACCESSIFY_ROOT_ATTR) || el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) {
      return false;
    }
    const role = el.getAttribute('role')?.toLowerCase();
    const ariaLive = el.getAttribute('aria-live')?.toLowerCase();
    return (
      role === 'alert' || role === 'status' || ariaLive === 'assertive' || ariaLive === 'polite'
    );
  }

  private extractAlertText(el: Element): string {
    const raw = (el.textContent ?? '').trim();
    if (raw.length < 4) return '';
    return sanitizeText(raw, 220);
  }

  private trackElement(el: Element): void {
    if (!this.isAlertElement(el)) return;
    const text = this.extractAlertText(el);
    if (!text) return;
    this.trackedNodes.set(el, { text, observedAt: Date.now() });
  }

  private seedExistingAlerts(): void {
    const existing = this.doc.querySelectorAll(ALERT_SELECTOR);
    for (const el of Array.from(existing)) {
      this.trackElement(el);
    }
  }

  private startObserver(): void {
    if (typeof MutationObserver === 'undefined' || !this.doc.body) return;

    this.observer = new MutationObserver((mutations) => {
      if (!this.enabled) return;

      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          for (const added of Array.from(mutation.addedNodes)) {
            this.inspectAddedNode(added);
          }
          for (const removed of Array.from(mutation.removedNodes)) {
            this.inspectRemovedNode(removed);
          }
          if (mutation.target.nodeType === 1) {
            this.inspectContentChange(mutation.target as Element);
          }
        } else if (mutation.type === 'characterData') {
          const parentEl = mutation.target.parentElement;
          if (parentEl) {
            this.inspectContentChange(parentEl);
          }
        } else if (mutation.type === 'attributes' && mutation.target.nodeType === 1) {
          this.inspectVisibilityChange(mutation.target as Element);
        }
      }
    });

    this.observer.observe(this.doc.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'style', 'class'],
    });
  }

  private inspectAddedNode(node: Node): void {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.hasAttribute(ACCESSIFY_ROOT_ATTR) || el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return;

    this.trackElement(el);
    if (el.childElementCount > 0) {
      for (const child of Array.from(el.querySelectorAll(ALERT_SELECTOR))) {
        this.trackElement(child);
      }
    }
  }

  private inspectRemovedNode(node: Node): void {
    if (node.nodeType !== 1) return;
    const el = node as Element;

    this.captureIfTransient(el);
    for (const [trackedEl] of Array.from(this.trackedNodes.entries())) {
      if (el === trackedEl || el.contains(trackedEl) || !this.doc.contains(trackedEl)) {
        this.captureIfTransient(trackedEl);
      }
    }
  }

  private inspectContentChange(target: Element): void {
    const alertHost = this.isAlertElement(target) ? target : target.closest(ALERT_SELECTOR);
    if (!alertHost || alertHost.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return;

    const prev = this.trackedNodes.get(alertHost);
    const nextText = this.extractAlertText(alertHost);

    if (prev && !nextText) {
      // Transient alert text was cleared programmatically
      this.captureIfTransient(alertHost);
      return;
    }

    if (nextText) {
      this.trackedNodes.set(alertHost, {
        text: nextText,
        observedAt: Date.now(),
      });
    }
  }

  private inspectVisibilityChange(el: Element): void {
    const tracked = this.trackedNodes.get(el);
    if (!tracked) return;
    const htmlEl = el as HTMLElement;
    const isNowHidden =
      el.hasAttribute('hidden') ||
      el.getAttribute('aria-hidden') === 'true' ||
      htmlEl.style?.display === 'none' ||
      htmlEl.style?.visibility === 'hidden';
    if (isNowHidden) {
      this.captureIfTransient(el);
    }
  }

  private captureIfTransient(el: Element): void {
    const tracked = this.trackedNodes.get(el);
    if (!tracked) return;
    this.trackedNodes.delete(el);

    if (Date.now() - tracked.observedAt > TRANSIENT_WINDOW_MS) {
      return;
    }
    if (this.preservedAlerts.some((item) => item.text === tracked.text)) {
      return;
    }

    this.alertSeq += 1;
    this.preservedAlerts = [
      {
        id: `alert_${this.alertSeq}`,
        text: tracked.text,
        capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...this.preservedAlerts,
    ].slice(0, MAX_PRESERVED_ALERTS);

    this.renderTray();
  }

  private dismissAlert(id: string): void {
    this.preservedAlerts = this.preservedAlerts.filter((item) => item.id !== id);
    this.renderTray();
  }

  private clearAllAlerts(): void {
    this.preservedAlerts = [];
    this.renderTray();
  }

  private ensureHost(): ShadowRoot | null {
    if (!this.doc.body) return null;
    if (!this.host) {
      this.host = this.doc.createElement('div');
      this.host.id = TIMING_HINTS_HOST_ID;
      this.host.setAttribute(ACCESSIFY_ROOT_ATTR, 'timing-hints');
      this.shadow = this.host.attachShadow({ mode: 'open' });
      this.doc.body.appendChild(this.host);
    }
    return this.shadow;
  }

  private renderTray(): void {
    if (this.preservedAlerts.length === 0) {
      this.host?.remove();
      this.host = null;
      this.shadow = null;
      return;
    }

    const shadow = this.ensureHost();
    if (!shadow) return;
    shadow.textContent = '';

    const style = this.doc.createElement('style');
    style.textContent = `
      .tray {
        position: fixed;
        left: 20px;
        bottom: 20px;
        z-index: 2147483645;
        width: 320px;
        max-width: calc(100vw - 40px);
        background: #0e171a;
        color: #f2f7f6;
        border: 1.5px solid #30dfcf;
        border-radius: 12px;
        padding: 12px;
        box-shadow: 0 14px 32px rgba(5, 14, 16, 0.52);
        font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 13px;
        line-height: 1.45;
      }
      .hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }
      .title {
        margin: 0;
        font-size: 13px;
        font-weight: 700;
        color: #30dfcf;
      }
      .list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 220px;
        overflow-y: auto;
      }
      .item {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        padding: 8px;
        border-radius: 8px;
        background: #182226;
        border: 1px solid #253439;
      }
      .text {
        margin: 0;
        word-break: break-word;
      }
      button {
        background: #182226;
        color: #f2f7f6;
        border: 1px solid #354950;
        border-radius: 6px;
        padding: 4px 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        flex-shrink: 0;
      }
      button:hover {
        background: #233137;
        border-color: #637e83;
      }
      button:focus-visible {
        outline: 2.5px solid #30dfcf;
        outline-offset: 2px;
      }
    `;
    shadow.appendChild(style);

    const tray = this.doc.createElement('section');
    tray.className = 'tray';
    tray.setAttribute('aria-label', 'Saved transient page alerts');

    const hdr = this.doc.createElement('div');
    hdr.className = 'hdr';

    const title = this.doc.createElement('h2');
    title.className = 'title';
    title.textContent = `Saved page alerts (${this.preservedAlerts.length})`;

    const clearBtn = this.doc.createElement('button');
    clearBtn.type = 'button';
    clearBtn.textContent = 'Clear all';
    clearBtn.addEventListener('click', () => this.clearAllAlerts());

    hdr.append(title, clearBtn);
    tray.appendChild(hdr);

    const list = this.doc.createElement('ul');
    list.className = 'list';

    for (const alert of this.preservedAlerts) {
      const li = this.doc.createElement('li');
      li.className = 'item';

      const textEl = this.doc.createElement('p');
      textEl.className = 'text';
      textEl.textContent = alert.text;

      const dismissBtn = this.doc.createElement('button');
      dismissBtn.type = 'button';
      dismissBtn.style.display = 'inline-flex';
      dismissBtn.style.alignItems = 'center';
      dismissBtn.style.justifyContent = 'center';
      dismissBtn.style.width = '26px';
      dismissBtn.style.height = '26px';
      dismissBtn.style.padding = '0';
      dismissBtn.title = 'Dismiss';
      dismissBtn.setAttribute('aria-label', `Dismiss alert: ${alert.text.slice(0, 40)}`);
      dismissBtn.innerHTML =
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      dismissBtn.addEventListener('click', () => this.dismissAlert(alert.id));

      li.append(textEl, dismissBtn);
      list.appendChild(li);
    }

    tray.appendChild(list);
    shadow.appendChild(tray);
  }
}
