import { ACCESSIFY_ROOT_ATTR, sanitizeText } from '@accessify/core';

const QUICK_JUMP_HOST_ID = 'accessify-quick-jump-host';

export type QuickJumpCategory = 'headings' | 'landmarks' | 'links';

export interface QuickJumpItem {
  label: string;
  meta: string;
  element: HTMLElement;
}

export interface QuickJumpCallbacks {
  isVisible: (el: Element) => boolean;
  onJump: (item: QuickJumpItem, category: QuickJumpCategory) => void;
}

/**
 * NVDA Elements-List inspired Landmark, Heading, and Link Quick-Jump Dialog (P3-10).
 * Renders inside an isolated Shadow DOM modal with full focus trapping, filter input,
 * arrow-key navigation, and opener focus restoration on Escape.
 */
export class QuickJumpDialog {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private previousFocus: HTMLElement | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private activeCategory: QuickJumpCategory = 'headings';
  private filterQuery = '';
  private selectedIndex = 0;

  constructor(
    private readonly doc: Document,
    private readonly callbacks: QuickJumpCallbacks
  ) {}

  isOpen(): boolean {
    return this.host !== null && this.doc.contains(this.host);
  }

  open(initialCategory: QuickJumpCategory = 'headings'): void {
    this.close();
    this.previousFocus = this.doc.activeElement as HTMLElement | null;
    this.activeCategory = initialCategory;
    this.filterQuery = '';
    this.selectedIndex = 0;

    const host = this.doc.createElement('div');
    host.id = QUICK_JUMP_HOST_ID;
    host.setAttribute(ACCESSIFY_ROOT_ATTR, 'quick-jump');
    Object.assign(host.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2147483646',
    });

    const shadow = host.attachShadow({ mode: 'open' });
    this.host = host;
    this.shadow = shadow;
    (this.doc.body ?? this.doc.documentElement)?.appendChild(host);

    this.render(true);
    this.attachKeyHandler();
  }

  close(restoreFocus = true): void {
    if (this.keyHandler) {
      this.doc.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = null;
    }
    this.doc.getElementById(QUICK_JUMP_HOST_ID)?.remove();
    this.host = null;
    this.shadow = null;
    if (restoreFocus && this.previousFocus && this.doc.contains(this.previousFocus)) {
      this.previousFocus.focus();
    }
    this.previousFocus = null;
  }

  collectItems(category: QuickJumpCategory): QuickJumpItem[] {
    if (category === 'headings') {
      return Array.from(
        this.doc.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, [role="heading"]')
      )
        .filter((el) => this.callbacks.isVisible(el))
        .map((el) => {
          const text = sanitizeText(el.textContent ?? '', 120);
          const level =
            el.getAttribute('aria-level') ||
            (/^H[1-6]$/.test(el.tagName) ? el.tagName.slice(1) : '2');
          return {
            label: text || `Heading level ${level}`,
            meta: `H${level}`,
            element: el,
          };
        });
    }

    if (category === 'landmarks') {
      return Array.from(
        this.doc.querySelectorAll<HTMLElement>(
          'main, nav, header, footer, aside, [role="main"], [role="navigation"], [role="banner"], [role="contentinfo"], [role="search"], [role="complementary"]'
        )
      )
        .filter((el) => this.callbacks.isVisible(el))
        .map((el) => {
          const role = el.getAttribute('role') || el.tagName.toLowerCase();
          const ariaLabel = el.getAttribute('aria-label')?.trim();
          return {
            label: ariaLabel ? `${ariaLabel} (${role})` : role,
            meta: role,
            element: el,
          };
        });
    }

    return Array.from(this.doc.querySelectorAll<HTMLElement>('a[href]'))
      .filter((el) => this.callbacks.isVisible(el))
      .slice(0, 150)
      .map((el) => {
        const text = sanitizeText(
          el.getAttribute('aria-label') || el.textContent || el.getAttribute('href') || 'Link',
          120
        );
        return {
          label: text,
          meta: 'Link',
          element: el,
        };
      });
  }

  private getFilteredItems(): QuickJumpItem[] {
    const all = this.collectItems(this.activeCategory);
    const q = this.filterQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) => item.label.toLowerCase().includes(q) || item.meta.toLowerCase().includes(q)
    );
  }

  private activateItem(item: QuickJumpItem): void {
    const cat = this.activeCategory;
    this.close(false);
    this.callbacks.onJump(item, cat);
  }

  private attachKeyHandler(): void {
    this.keyHandler = (e: KeyboardEvent) => {
      if (!this.shadow) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close(true);
        return;
      }

      if (e.key === 'Tab') {
        const focusables = Array.from(
          this.shadow.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

  private render(focusSearch = false): void {
    if (!this.shadow) return;
    const shadow = this.shadow;
    shadow.textContent = '';

    const items = this.getFilteredItems();
    this.selectedIndex = Math.min(this.selectedIndex, Math.max(0, items.length - 1));

    const style = this.doc.createElement('style');
    style.textContent = `
      :host { all: initial; }
      .backdrop {
        --qj-bg: #ffffff;
        --qj-surface: #f6f8f7;
        --qj-hover: #e3f6f4;
        --qj-text: #0e171a;
        --qj-muted: #506469;
        --qj-border: #d6e0dd;
        --qj-border-strong: #a7b8b5;
        --qj-primary: #086c68;
        --qj-badge-bg: #e3f6f4;
        --qj-badge-text: #065552;
        --qj-focus-halo: #ffffff;
        position: fixed;
        inset: 0;
        background: rgba(11, 16, 18, 0.62);
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding: 64px 16px 24px;
        font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      @media (prefers-color-scheme: dark) {
        .backdrop {
          --qj-bg: #12191c;
          --qj-surface: #182226;
          --qj-hover: #0d2b2a;
          --qj-text: #f2f7f6;
          --qj-muted: #89a1a0;
          --qj-border: #253439;
          --qj-border-strong: #354950;
          --qj-primary: #30dfcf;
          --qj-badge-bg: #0d2b2a;
          --qj-badge-text: #30dfcf;
          --qj-focus-halo: #0b1012;
        }
      }
      .modal {
        width: 100%;
        max-width: 540px;
        background: var(--qj-bg);
        color: var(--qj-text);
        border-radius: 16px;
        border: 1px solid var(--qj-border);
        box-shadow: 0 24px 54px rgba(5, 14, 16, 0.45);
        overflow: hidden;
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 13px 16px;
        background: #0b1012;
        color: #f2f7f6;
        border-bottom: 1px solid #223035;
      }
      .brand-row { display: flex; align-items: center; gap: 9px; }
      .title { margin: 0; font-size: 15px; font-weight: 700; color: #f2f7f6; }
      .close-btn {
        background: #182226;
        color: #f2f7f6;
        border: 1px solid #354950;
        border-radius: 8px;
        width: 28px;
        height: 28px;
        padding: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .close-btn:hover { background: #233137; border-color: #637e83; }
      .tabs {
        display: flex;
        gap: 6px;
        padding: 10px 16px 0;
        border-bottom: 1px solid var(--qj-border);
      }
      .tab {
        padding: 8px 12px;
        font-size: 13px;
        font-weight: 600;
        background: transparent;
        color: var(--qj-muted);
        border: none;
        border-bottom: 2px solid transparent;
        cursor: pointer;
      }
      .tab[aria-selected="true"] {
        color: var(--qj-primary);
        border-bottom-color: var(--qj-primary);
      }
      .search-wrap { padding: 12px 16px 8px; }
      .search {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 12px;
        border-radius: 9px;
        border: 1px solid var(--qj-border-strong);
        background: var(--qj-surface);
        font-size: 14px;
        color: var(--qj-text);
      }
      .list {
        list-style: none;
        margin: 0;
        padding: 4px 12px 14px;
        max-height: 320px;
        overflow-y: auto;
        scrollbar-width: none;
        -ms-overflow-style: none;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .list::-webkit-scrollbar { display: none; }
      .item-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        text-align: left;
        padding: 8px 10px;
        border-radius: 9px;
        border: 1px solid transparent;
        background: var(--qj-surface);
        color: var(--qj-text);
        font-size: 13px;
        cursor: pointer;
      }
      .item-btn:hover, .item-btn[data-active="true"] {
        background: var(--qj-hover);
        border-color: var(--qj-primary);
      }
      .badge {
        font-size: 11px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 6px;
        background: var(--qj-badge-bg);
        color: var(--qj-badge-text);
        flex-shrink: 0;
      }
      .empty {
        padding: 20px 16px;
        text-align: center;
        color: var(--qj-muted);
        font-size: 13px;
      }
      button:focus-visible, input:focus-visible {
        outline: 2.5px solid var(--qj-primary);
        outline-offset: 2px;
        box-shadow: 0 0 0 2px var(--qj-focus-halo), 0 0 0 4.5px var(--qj-primary);
      }
    `;

    const backdrop = this.doc.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close(true);
    });

    const modal = this.doc.createElement('div');
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Quick-Jump Navigation Dialog');

    const header = this.doc.createElement('div');
    header.className = 'header';
    const brandRow = this.doc.createElement('div');
    brandRow.className = 'brand-row';
    const ns = 'http://www.w3.org/2000/svg';
    const mark = this.doc.createElementNS(ns, 'svg');
    mark.setAttribute('viewBox', '0 0 64 64');
    mark.setAttribute('width', '18');
    mark.setAttribute('height', '18');
    mark.setAttribute('fill', 'none');
    mark.setAttribute('aria-hidden', 'true');
    const legs = this.doc.createElementNS(ns, 'path');
    legs.setAttribute(
      'd',
      'M27.4 23.4C28.2 21.6 30 20.5 32 20.5C34 20.5 35.8 21.6 36.6 23.4L52.6 53.5C53.5 55.3 52.2 57.5 50.2 57.5H43.4C41.9 57.5 40.6 56.6 40 55.2L32 37.6L24 55.2C23.4 56.6 22.1 57.5 20.6 57.5H13.8C11.8 57.5 10.5 55.3 11.4 53.5L27.4 23.4Z'
    );
    legs.setAttribute('fill', '#F2F7F6');
    const arms = this.doc.createElementNS(ns, 'path');
    arms.setAttribute(
      'd',
      'M8.55 28.54C6.88 27.47 6.39 25.25 7.46 23.58C8.53 21.91 10.75 21.42 12.42 22.49C18.57 26.43 25.09 28.2 32 28.2C38.91 28.2 45.43 26.43 51.58 22.49C53.25 21.42 55.47 21.91 56.54 23.58C57.61 25.25 57.12 27.47 55.45 28.54C48.17 33.21 40.31 35.4 32 35.4C23.69 35.4 15.83 33.21 8.55 28.54Z'
    );
    arms.setAttribute('fill', '#30DFCF');
    const node = this.doc.createElementNS(ns, 'circle');
    node.setAttribute('cx', '32');
    node.setAttribute('cy', '11.5');
    node.setAttribute('r', '6.2');
    node.setAttribute('fill', '#30DFCF');
    mark.append(legs, arms, node);

    const title = this.doc.createElement('h2');
    title.className = 'title';
    title.textContent = 'Quick-Jump Navigation';
    brandRow.append(mark, title);
    const closeBtn = this.doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'close-btn';
    closeBtn.setAttribute('aria-label', 'Close Quick-Jump Navigation');
    closeBtn.title = 'Close';
    closeBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    closeBtn.addEventListener('click', () => this.close(true));
    header.append(brandRow, closeBtn);

    const tabs = this.doc.createElement('div');
    tabs.className = 'tabs';
    tabs.setAttribute('role', 'tablist');
    const categories: Array<{ id: QuickJumpCategory; label: string }> = [
      { id: 'headings', label: 'Headings' },
      { id: 'landmarks', label: 'Landmarks' },
      { id: 'links', label: 'Links' },
    ];
    for (const cat of categories) {
      const tabBtn = this.doc.createElement('button');
      tabBtn.type = 'button';
      tabBtn.className = 'tab';
      tabBtn.setAttribute('role', 'tab');
      tabBtn.setAttribute('aria-selected', String(cat.id === this.activeCategory));
      tabBtn.textContent = cat.label;
      tabBtn.addEventListener('click', () => {
        this.activeCategory = cat.id;
        this.selectedIndex = 0;
        this.render(true);
      });
      tabs.appendChild(tabBtn);
    }

    const searchWrap = this.doc.createElement('div');
    searchWrap.className = 'search-wrap';
    const searchInput = this.doc.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'search';
    searchInput.placeholder = `Filter ${this.activeCategory}...`;
    searchInput.setAttribute('aria-label', `Filter ${this.activeCategory}`);
    searchInput.value = this.filterQuery;
    searchInput.addEventListener('input', () => {
      this.filterQuery = searchInput.value;
      this.selectedIndex = 0;
      this.renderList(listContainer);
    });
    searchInput.addEventListener('keydown', (e) => {
      const currentItems = this.getFilteredItems();
      if (e.key === 'ArrowDown' && currentItems.length > 0) {
        e.preventDefault();
        this.selectedIndex = (this.selectedIndex + 1) % currentItems.length;
        this.renderList(listContainer);
      } else if (e.key === 'ArrowUp' && currentItems.length > 0) {
        e.preventDefault();
        this.selectedIndex = (this.selectedIndex - 1 + currentItems.length) % currentItems.length;
        this.renderList(listContainer);
      } else if (e.key === 'Enter' && currentItems[this.selectedIndex]) {
        e.preventDefault();
        this.activateItem(currentItems[this.selectedIndex]!);
      }
    });
    searchWrap.appendChild(searchInput);

    const listContainer = this.doc.createElement('div');
    this.renderList(listContainer);

    modal.append(header, tabs, searchWrap, listContainer);
    backdrop.appendChild(modal);
    shadow.append(style, backdrop);

    if (focusSearch) {
      searchInput.focus();
    }
  }

  private renderList(container: HTMLElement): void {
    container.textContent = '';
    const items = this.getFilteredItems();

    if (items.length === 0) {
      const empty = this.doc.createElement('p');
      empty.className = 'empty';
      empty.textContent = `No matching ${this.activeCategory} found on this page.`;
      container.appendChild(empty);
      return;
    }

    const list = this.doc.createElement('ul');
    list.className = 'list';

    items.forEach((item, idx) => {
      const li = this.doc.createElement('li');
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = 'item-btn';
      btn.dataset.active = String(idx === this.selectedIndex);

      const labelSpan = this.doc.createElement('span');
      labelSpan.textContent = item.label;
      const badgeSpan = this.doc.createElement('span');
      badgeSpan.className = 'badge';
      badgeSpan.textContent = item.meta;

      btn.append(labelSpan, badgeSpan);
      btn.addEventListener('click', () => this.activateItem(item));
      li.appendChild(btn);
      list.appendChild(li);
    });

    container.appendChild(list);
  }
}
