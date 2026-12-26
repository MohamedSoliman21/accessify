import { ACCESSIFY_ROOT_ATTR, isInsideSensitiveZone } from '@accessify/core';

const DWELL_INDICATOR_ID = 'accessify-dwell-indicator';
const STILLNESS_THRESHOLD_PX = 12;
const CLICKABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), summary, [role="button"], [role="link"], [role="tab"]';

/**
 * Optional browser-scoped dwell-click assistance.
 * Hovering steadily (within a small stillness radius) over an interactive element
 * activates a visual countdown timer and triggers click. Manual clicks, pointer
 * movement beyond the jitter threshold, or pressing Escape immediately cancel dwell
 * to prevent accidental or double activations.
 */
export class DwellClickController {
  private enabled = false;
  private delayMs = 1000;
  private activeTarget: HTMLElement | null = null;
  private anchorX = 0;
  private anchorY = 0;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private indicatorHost: HTMLElement | null = null;
  private overHandler: ((e: MouseEvent) => void) | null = null;
  private outHandler: ((e: MouseEvent) => void) | null = null;
  private moveHandler: ((e: MouseEvent) => void) | null = null;
  private pointerDownHandler: (() => void) | null = null;
  private keyDownHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(private readonly doc: Document) {}

  enable(delayMs: number): void {
    this.delayMs = Math.max(400, Math.min(2500, delayMs));
    if (this.enabled) return;
    this.enabled = true;

    this.overHandler = (e: MouseEvent) => {
      const target = (e.target as Element | null)?.closest<HTMLElement>(CLICKABLE_SELECTOR);
      if (!target || !this.isEligibleTarget(target)) return;
      if (target === this.activeTarget) return;
      this.startDwell(target, e.clientX, e.clientY);
    };

    this.outHandler = (e: MouseEvent) => {
      if (!this.activeTarget) return;
      const related = e.relatedTarget as Node | null;
      if (related && this.activeTarget.contains(related)) return;
      this.cancelDwell();
    };

    this.moveHandler = (e: MouseEvent) => {
      if (!this.activeTarget) return;
      const dx = e.clientX - this.anchorX;
      const dy = e.clientY - this.anchorY;
      // Reset timer when user actively moves cursor across a large target rather than dwelling
      if (Math.hypot(dx, dy) > STILLNESS_THRESHOLD_PX) {
        this.startDwell(this.activeTarget, e.clientX, e.clientY);
      } else if (this.indicatorHost) {
        this.indicatorHost.style.left = `${e.clientX + 14}px`;
        this.indicatorHost.style.top = `${e.clientY + 14}px`;
      }
    };

    // Prevent double-clicks when user manually clicks before dwell finishes
    this.pointerDownHandler = () => {
      this.cancelDwell();
    };

    this.keyDownHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        this.cancelDwell();
      }
    };

    this.doc.addEventListener('mouseover', this.overHandler, true);
    this.doc.addEventListener('mouseout', this.outHandler, true);
    this.doc.addEventListener('mousemove', this.moveHandler, { passive: true });
    this.doc.addEventListener('pointerdown', this.pointerDownHandler, true);
    this.doc.addEventListener('mousedown', this.pointerDownHandler, true);
    this.doc.addEventListener('keydown', this.keyDownHandler, true);
  }

  private isEligibleTarget(target: HTMLElement): boolean {
    if (target.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return false;
    if (isInsideSensitiveZone(target)) return false;
    if (target.getAttribute('aria-disabled') === 'true') return false;
    if (target.closest('[aria-hidden="true"], [hidden], [inert]')) return false;
    return true;
  }

  private startDwell(target: HTMLElement, x: number, y: number): void {
    this.cancelDwell();
    this.activeTarget = target;
    this.anchorX = x;
    this.anchorY = y;
    this.showIndicator(x, y);

    this.timerId = setTimeout(() => {
      const el = this.activeTarget;
      this.cancelDwell();
      if (el && this.doc.contains(el) && this.isEligibleTarget(el)) {
        el.focus();
        el.click();
      }
    }, this.delayMs);
  }

  private showIndicator(x: number, y: number): void {
    this.removeIndicator();
    const host = this.doc.createElement('div');
    host.id = DWELL_INDICATOR_ID;
    host.setAttribute(ACCESSIFY_ROOT_ATTR, 'dwell-indicator');
    host.setAttribute('aria-hidden', 'true');
    Object.assign(host.style, {
      position: 'fixed',
      left: `${x + 14}px`,
      top: `${y + 14}px`,
      width: '30px',
      height: '30px',
      pointerEvents: 'none',
      zIndex: '2147483645',
    });

    const shadow = host.attachShadow({ mode: 'open' });
    const style = this.doc.createElement('style');
    style.textContent = `
      :host { all: initial; }
      .ring {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 3px solid #086c68;
        background: rgba(8, 108, 104, 0.16);
        box-sizing: border-box;
        position: relative;
        overflow: hidden;
      }
      .fill {
        position: absolute;
        inset: 0;
        background: rgba(48, 223, 207, 0.55);
        transform-origin: center;
        transform: scale(0);
        border-radius: 50%;
        animation: dwell-fill ${this.delayMs}ms linear forwards;
      }
      @keyframes dwell-fill {
        from { transform: scale(0); }
        to { transform: scale(1); }
      }
    `;
    const ring = this.doc.createElement('div');
    ring.className = 'ring';
    const fill = this.doc.createElement('div');
    fill.className = 'fill';
    ring.appendChild(fill);
    shadow.append(style, ring);

    (this.doc.body ?? this.doc.documentElement)?.appendChild(host);
    this.indicatorHost = host;
  }

  private removeIndicator(): void {
    this.doc.getElementById(DWELL_INDICATOR_ID)?.remove();
    this.indicatorHost = null;
  }

  private cancelDwell(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.activeTarget = null;
    this.removeIndicator();
  }

  disable(): void {
    this.cancelDwell();
    if (this.overHandler) {
      this.doc.removeEventListener('mouseover', this.overHandler, true);
      this.overHandler = null;
    }
    if (this.outHandler) {
      this.doc.removeEventListener('mouseout', this.outHandler, true);
      this.outHandler = null;
    }
    if (this.moveHandler) {
      this.doc.removeEventListener('mousemove', this.moveHandler);
      this.moveHandler = null;
    }
    if (this.pointerDownHandler) {
      this.doc.removeEventListener('pointerdown', this.pointerDownHandler, true);
      this.doc.removeEventListener('mousedown', this.pointerDownHandler, true);
      this.pointerDownHandler = null;
    }
    if (this.keyDownHandler) {
      this.doc.removeEventListener('keydown', this.keyDownHandler, true);
      this.keyDownHandler = null;
    }
    this.enabled = false;
  }
}
