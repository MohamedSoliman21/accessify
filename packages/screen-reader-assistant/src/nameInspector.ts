import { ACCESSIFY_ROOT_ATTR, sanitizeText } from '@accessify/core';
import { explainAccessibleName, type AccessibleNameExplanation } from './accessibleName.js';

const INSPECTOR_HOST_ID = 'accessify-accname-inspector-host';
const INSPECTABLE_SELECTOR =
  'a[href], button, input, select, textarea, img, [role], h1, h2, h3, h4, h5, h6, summary';

/**
 * Opt-in Accessible-Name & ARIA Inspector Popover (P3-10).
 * Displays non-intrusive Shadow DOM AccName precedence breakdown for hovered or focused
 * elements so developers and assistive-technology users can see why a control is named
 * the way it is (or why its accessible name is missing).
 */
export class AccessibleNameInspector {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private active = false;
  private focusHandler: ((e: FocusEvent) => void) | null = null;
  private pointerHandler: ((e: MouseEvent) => void) | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private lastElement: Element | null = null;

  constructor(private readonly doc: Document) {}

  isEnabled(): boolean {
    return this.active;
  }

  enable(): void {
    if (this.active) return;
    this.active = true;

    const inspectEventTarget = (rawTarget: EventTarget | null): void => {
      const target = rawTarget as Element | null;
      if (target?.nodeType !== 1) return;
      if (target.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return;
      const candidate = target.closest(INSPECTABLE_SELECTOR) ?? target;
      if (
        candidate === this.lastElement ||
        candidate === this.doc.body ||
        candidate === this.doc.documentElement
      ) {
        return;
      }
      this.lastElement = candidate;
      const explanation = explainAccessibleName(candidate, this.doc);
      this.renderPopover(candidate, explanation);
    };

    this.focusHandler = (e: FocusEvent) => inspectEventTarget(e.target);
    this.pointerHandler = (e: MouseEvent) => inspectEventTarget(e.target);
    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        this.hidePopover();
      }
    };

    this.doc.addEventListener('focusin', this.focusHandler, { passive: true });
    this.doc.addEventListener('mouseover', this.pointerHandler, { passive: true });
    this.doc.addEventListener('keydown', this.keyHandler, { passive: true });
  }

  disable(): void {
    this.active = false;
    this.lastElement = null;
    if (this.focusHandler) {
      this.doc.removeEventListener('focusin', this.focusHandler);
      this.focusHandler = null;
    }
    if (this.pointerHandler) {
      this.doc.removeEventListener('mouseover', this.pointerHandler);
      this.pointerHandler = null;
    }
    if (this.keyHandler) {
      this.doc.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
    this.hidePopover();
  }

  private hidePopover(): void {
    this.doc.getElementById(INSPECTOR_HOST_ID)?.remove();
    this.host = null;
    this.shadow = null;
  }

  private ensureHost(): ShadowRoot | null {
    if (!this.doc.body) return null;
    if (!this.host || !this.doc.contains(this.host)) {
      this.doc.getElementById(INSPECTOR_HOST_ID)?.remove();
      const host = this.doc.createElement('div');
      host.id = INSPECTOR_HOST_ID;
      host.setAttribute(ACCESSIFY_ROOT_ATTR, 'accname-inspector');
      host.setAttribute('aria-hidden', 'true');
      Object.assign(host.style, {
        position: 'fixed',
        left: '16px',
        bottom: '16px',
        pointerEvents: 'none',
        zIndex: '2147483645',
      });
      this.host = host;
      this.shadow = host.attachShadow({ mode: 'open' });
      this.doc.body.appendChild(host);
    }
    return this.shadow;
  }

  private renderPopover(element: Element, explanation: AccessibleNameExplanation): void {
    const shadow = this.ensureHost();
    if (!shadow) return;
    shadow.textContent = '';

    const style = this.doc.createElement('style');
    style.textContent = `
      .card {
        width: 320px;
        max-width: calc(100vw - 32px);
        background: #0e171a;
        color: #f2f7f6;
        border: 1.5px solid #30dfcf;
        border-radius: 12px;
        padding: 12px;
        box-shadow: 0 14px 32px rgba(5, 14, 16, 0.52);
        font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 12px;
        line-height: 1.45;
      }
      .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
      .tag { font-family: monospace; font-weight: 700; color: #30dfcf; }
      .role { background: #182226; border: 1px solid #354950; border-radius: 999px; padding: 1px 8px; font-size: 11px; color: #b2c5c3; }
      .name { margin: 4px 0 8px; padding: 6px 8px; border-radius: 8px; background: #182226; font-weight: 600; color: #f2f7f6; }
      .missing { background: #341318; color: #ff6e7a; border: 1px solid #8e2a37; }
      .steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
      .step { display: flex; justify-content: space-between; gap: 8px; color: #89a1a0; }
      .step[data-winner="true"] { color: #42e6a4; font-weight: 700; }
      .hint { margin: 8px 0 0; font-size: 10px; color: #89a1a0; }
    `;

    const card = this.doc.createElement('div');
    card.className = 'card';

    const hdr = this.doc.createElement('div');
    hdr.className = 'hdr';
    const tagSpan = this.doc.createElement('span');
    tagSpan.className = 'tag';
    tagSpan.textContent = `<${element.tagName.toLowerCase()}>`;
    const roleSpan = this.doc.createElement('span');
    roleSpan.className = 'role';
    roleSpan.textContent = `role: ${explanation.role}`;
    hdr.append(tagSpan, roleSpan);

    const nameBox = this.doc.createElement('div');
    nameBox.className = explanation.name ? 'name' : 'name missing';
    nameBox.textContent = explanation.name
      ? `Name: "${sanitizeText(explanation.name, 90)}" (${explanation.source})`
      : 'Missing accessible name';

    const stepsList = this.doc.createElement('ul');
    stepsList.className = 'steps';
    for (const step of explanation.steps) {
      const li = this.doc.createElement('li');
      li.className = 'step';
      li.dataset.winner = String(step.step === explanation.source);
      const k = this.doc.createElement('span');
      k.textContent = step.step;
      const v = this.doc.createElement('span');
      v.textContent = step.matched ? sanitizeText(step.value, 36) : '—';
      li.append(k, v);
      stepsList.appendChild(li);
    }

    const hint = this.doc.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'Accessible-Name Inspector (press Esc to hide)';

    card.append(hdr, nameBox, stepsList, hint);
    shadow.append(style, card);
  }
}
