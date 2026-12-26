import { ACCESSIFY_ROOT_ATTR } from '@accessify/core';

const SKIP_LINK_ID = 'accessify-skip-to-main';
const MAIN_TARGET_ID = 'accessify-main-target';

const SKIP_LINK_PHRASES = [
  'skip to',
  'jump to',
  'main content',
  'zum hauptinhalt',
  'aller au contenu',
  'ir al contenido',
  'التخطي إلى',
  '跳转到',
  'メインコンテンツへ',
  '본문으로',
] as const;

export class SkipLinkManager {
  private addedTabIndexTarget: HTMLElement | null = null;
  private addedIdTarget: HTMLElement | null = null;

  constructor(private readonly doc: Document) {}

  private hasNativeSkipLink(): boolean {
    const firstLinks = Array.from(this.doc.querySelectorAll('a[href^="#"]')).slice(0, 6);
    return firstLinks.some((link) => {
      if (link.id === SKIP_LINK_ID) return false;
      const text = `${link.textContent ?? ''} ${link.getAttribute('aria-label') ?? ''}`
        .toLowerCase()
        .replace(/\s+/g, ' ');
      return SKIP_LINK_PHRASES.some((phrase) => text.includes(phrase));
    });
  }

  findMainTarget(): HTMLElement | null {
    const candidate = this.doc.querySelector<HTMLElement>(
      'main, [role="main"], article, #main, #content, h1'
    );
    return candidate;
  }

  enable(): void {
    if (this.doc.getElementById(SKIP_LINK_ID)) return;
    if (this.hasNativeSkipLink()) return;

    const target = this.findMainTarget();
    if (!target || !this.doc.body) return;

    if (!target.id) {
      target.id = MAIN_TARGET_ID;
      this.addedIdTarget = target;
    }

    const link = this.doc.createElement('a');
    link.id = SKIP_LINK_ID;
    link.href = `#${target.id}`;
    link.setAttribute(ACCESSIFY_ROOT_ATTR, 'skip-link');
    link.textContent = 'Skip to main content';

    Object.assign(link.style, {
      position: 'fixed',
      top: '-100px',
      left: '16px',
      zIndex: '2147483646',
      padding: '10px 16px',
      backgroundColor: '#086c68',
      color: '#ffffff',
      fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
      fontSize: '14px',
      fontWeight: '600',
      borderRadius: '8px',
      textDecoration: 'none',
      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.25)',
      outline: '3px solid #ffffff',
      transition: 'top 120ms ease',
    });

    link.addEventListener('focus', () => {
      link.style.top = '16px';
    });
    link.addEventListener('blur', () => {
      link.style.top = '-100px';
    });
    link.addEventListener('click', (event) => {
      event.preventDefault();
      this.focusMainTarget();
    });

    this.doc.body.insertBefore(link, this.doc.body.firstChild);
  }

  focusMainTarget(reduceMotion = false): boolean {
    const target = this.findMainTarget();
    if (!target) return false;
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      this.addedTabIndexTarget = target;
    }
    target.focus();
    if (typeof target.scrollIntoView === 'function') {
      const prefersReduced =
        reduceMotion ||
        Boolean(this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
      target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
    return true;
  }

  disable(): void {
    this.doc.getElementById(SKIP_LINK_ID)?.remove();
    if (this.addedIdTarget?.id === MAIN_TARGET_ID) {
      this.addedIdTarget.removeAttribute('id');
    }
    if (this.addedTabIndexTarget?.getAttribute('tabindex') === '-1') {
      this.addedTabIndexTarget.removeAttribute('tabindex');
    }
    this.addedIdTarget = null;
    this.addedTabIndexTarget = null;
  }
}
