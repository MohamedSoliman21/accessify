import {
  ACCESSIFY_ROOT_ATTR,
  debounce,
  type DebouncedFunction,
  type InspectionElementBuckets,
} from '@accessify/core';

const CONTRAST_TAGS = new Set([
  'P',
  'SPAN',
  'A',
  'BUTTON',
  'LABEL',
  'LI',
  'TD',
  'TH',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'SMALL',
  'STRONG',
  'EM',
  'BLOCKQUOTE',
  'FIGCAPTION',
]);

const READABLE_TAGS = new Set(['P', 'LI', 'DD', 'DT', 'TD', 'TH', 'BLOCKQUOTE', 'SPAN', 'A']);
const HEADING_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);
const SKIP_INPUT_TYPES = new Set(['hidden', 'submit', 'reset', 'button', 'image']);
const SKIP_SUBTREE_TAGS = new Set(['HEAD', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

function createEmptyBuckets(): InspectionElementBuckets {
  return {
    images: [],
    buttons: [],
    formControls: [],
    contrastText: [],
    readableText: [],
    styledFocusables: [],
    headings: [],
    unclearInteractives: [],
    animatedCandidates: [],
    interactiveTargets: [],
  };
}

function classifyIntoBuckets(el: Element, buckets: InspectionElementBuckets): void {
  const tag = el.tagName;
  const role = el.getAttribute('role')?.toLowerCase();

  if (tag === 'IMG') {
    buckets.images.push(el);
  }
  if (tag === 'BUTTON' || role === 'button') {
    buckets.buttons.push(el);
  }
  if (
    tag === 'SELECT' ||
    tag === 'TEXTAREA' ||
    (tag === 'INPUT' && !SKIP_INPUT_TYPES.has((el.getAttribute('type') ?? 'text').toLowerCase()))
  ) {
    buckets.formControls.push(el);
  }
  if (CONTRAST_TAGS.has(tag)) {
    buckets.contrastText.push(el);
  }
  if (READABLE_TAGS.has(tag)) {
    buckets.readableText.push(el);
  }
  if (HEADING_TAGS.has(tag) || role === 'heading') {
    buckets.headings.push(el);
  }

  let pushedAnimated = false;
  if (el.hasAttribute('style')) {
    const isFocusable =
      (tag === 'A' && el.hasAttribute('href')) ||
      (tag === 'BUTTON' && !el.hasAttribute('disabled')) ||
      (tag === 'INPUT' &&
        !el.hasAttribute('disabled') &&
        (el.getAttribute('type') ?? '').toLowerCase() !== 'hidden') ||
      ((tag === 'SELECT' || tag === 'TEXTAREA') && !el.hasAttribute('disabled')) ||
      el.getAttribute('tabindex') === '0' ||
      role === 'button';
    if (isFocusable) {
      buckets.styledFocusables.push(el);
    }

    const styleAttr = el.getAttribute('style') ?? '';
    if (styleAttr.includes('animation') || styleAttr.toLowerCase().includes('animation')) {
      buckets.animatedCandidates.push(el);
      pushedAnimated = true;
    }
  }

  if (!pushedAnimated && (tag === 'MARQUEE' || (el as HTMLElement).dataset?.animate === 'true')) {
    buckets.animatedCandidates.push(el);
  }

  const isExplicitRoleCandidate =
    (role === 'button' && tag !== 'BUTTON' && tag !== 'A' && tag !== 'INPUT') ||
    (role === 'link' && tag !== 'A') ||
    (role === 'tab' && tag !== 'BUTTON' && tag !== 'A');
  const isOnclickCandidate = (tag === 'DIV' || tag === 'SPAN') && el.hasAttribute('onclick');
  if (isExplicitRoleCandidate || isOnclickCandidate) {
    buckets.unclearInteractives.push(el);
  }

  const isInteractiveTarget =
    tag === 'BUTTON' ||
    (tag === 'A' && el.hasAttribute('href')) ||
    (tag === 'INPUT' && (el.getAttribute('type') ?? 'text').toLowerCase() !== 'hidden') ||
    tag === 'SELECT' ||
    role === 'button' ||
    role === 'link';
  if (isInteractiveTarget) {
    buckets.interactiveTargets.push(el);
  }
}

export interface ElementInspectionMeta {
  lastInspectedAt: number;
  inspectionCount: number;
}

export interface InspectorStats {
  totalObservedMutations: number;
  totalBatchesProcessed: number;
  lastBatchSize: number;
  inaccessibleShadowRoots: number;
  crossOriginFrames: number;
  running: boolean;
}

export type IncrementalInspectHandler = (elements: Element[]) => void;

/**
 * Subsystem 1: Incremental DOM Inspector.
 * Uses MutationObserver + debouncing + requestAnimationFrame batching + WeakMap
 * metadata to avoid full-DOM rescanning and prevent self-mutation feedback loops.
 */
export class DomInspector {
  private readonly elementMeta = new WeakMap<Element, ElementInspectionMeta>();
  private readonly pendingElements = new Set<Element>();
  private mutationObserver: MutationObserver | null = null;
  private debouncedFlush: DebouncedFunction<[]> | null = null;
  private rafId: number | null = null;
  private running = false;
  private ignoreMutationDepth = 0;
  private boundariesScanned = false;

  private readonly stats: InspectorStats = {
    totalObservedMutations: 0,
    totalBatchesProcessed: 0,
    lastBatchSize: 0,
    inaccessibleShadowRoots: 0,
    crossOriginFrames: 0,
    running: false,
  };

  constructor(
    private readonly doc: Document,
    private readonly onElementsReady: IncrementalInspectHandler,
    private readonly debounceMs = 180
  ) {}

  /**
   * Executes Accessify's own DOM writes/rollbacks without triggering self-mutation loops.
   * Synchronous MutationObserver records generated during fn() are explicitly drained.
   */
  runWithoutObserving<T>(fn: () => T): T {
    this.ignoreMutationDepth += 1;
    try {
      return fn();
    } finally {
      this.mutationObserver?.takeRecords();
      this.ignoreMutationDepth = Math.max(0, this.ignoreMutationDepth - 1);
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.stats.running = true;

    this.debouncedFlush = debounce(() => {
      this.scheduleFlush();
    }, this.debounceMs);

    if (typeof MutationObserver !== 'undefined' && this.doc.documentElement) {
      this.mutationObserver = new MutationObserver((mutations) => {
        this.handleMutations(mutations);
      });

      // Observe documentElement so both <html lang> and body subtree mutations are captured
      this.mutationObserver.observe(this.doc.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          'alt',
          'aria-label',
          'aria-labelledby',
          'role',
          'style',
          'class',
          'lang',
          'tabindex',
        ],
      });
    }

    if (!this.boundariesScanned) {
      this.scanBoundaries();
    }
  }

  stop(): void {
    this.running = false;
    this.stats.running = false;
    this.mutationObserver?.disconnect();
    this.mutationObserver = null;
    this.debouncedFlush?.cancel();
    this.debouncedFlush = null;

    const win = this.doc.defaultView;
    if (this.rafId !== null && win && typeof win.cancelAnimationFrame === 'function') {
      win.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.pendingElements.clear();
  }

  /**
   * Collects candidate elements from the document and any accessible open Shadow DOM roots.
   */
  collectInspectableElements(maxElements = 2500): Element[] {
    const collected: Element[] = [];
    this.scanBoundaries();

    const walkRoot = (root: ParentNode): void => {
      const nodes = root.querySelectorAll('*');
      for (const el of Array.from(nodes)) {
        if (collected.length >= maxElements) return;
        if (this.shouldIgnoreElement(el)) continue;
        collected.push(el);
        this.markInspected(el);

        if (el.shadowRoot) {
          walkRoot(el.shadowRoot);
        }
      }
    };

    if (this.doc.documentElement) {
      collected.push(this.doc.documentElement);
      this.markInspected(this.doc.documentElement);
      walkRoot(this.doc.body ?? this.doc.documentElement);
    }

    return collected;
  }

  /**
   * Collects pre-classified element buckets for all accessibility rules in ONE single
   * TreeWalker pass, pruning Accessify UI and script/style subtrees in O(1).
   */
  collectElementBuckets(
    root: ParentNode,
    incrementalElements?: readonly Element[]
  ): InspectionElementBuckets {
    const buckets = createEmptyBuckets();
    const filter = {
      acceptNode: (node: Node): number => {
        const el = node as Element;
        if (el.hasAttribute(ACCESSIFY_ROOT_ATTR) || SKIP_SUBTREE_TAGS.has(el.tagName)) {
          return 2; // NodeFilter.FILTER_REJECT (skip entire subtree)
        }
        return 1; // NodeFilter.FILTER_ACCEPT
      },
    };

    if (incrementalElements && incrementalElements.length > 0) {
      const visited = new Set<Element>();
      for (const el of incrementalElements) {
        if (visited.has(el) || el.hasAttribute(ACCESSIFY_ROOT_ATTR)) continue;
        if (el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) continue;
        if (SKIP_SUBTREE_TAGS.has(el.tagName)) continue;

        visited.add(el);
        classifyIntoBuckets(el, buckets);

        if (el.childElementCount > 0) {
          const walker = this.doc.createTreeWalker(el, 1 /* SHOW_ELEMENT */, filter);
          let current = walker.nextNode() as Element | null;
          while (current) {
            if (!visited.has(current)) {
              visited.add(current);
              classifyIntoBuckets(current, buckets);
            }
            current = walker.nextNode() as Element | null;
          }
        }
      }
      return buckets;
    }

    const walker = this.doc.createTreeWalker(root, 1 /* SHOW_ELEMENT */, filter);
    let crossOriginFrames = 0;
    let closedShadowRoots = 0;
    let current = walker.nextNode() as Element | null;
    while (current) {
      classifyIntoBuckets(current, buckets);
      if (current.tagName === 'IFRAME') {
        try {
          if (!(current as HTMLIFrameElement).contentDocument) {
            crossOriginFrames += 1;
          }
        } catch {
          crossOriginFrames += 1;
        }
      } else if (
        current.tagName.includes('-') &&
        current.shadowRoot === null &&
        current.childElementCount === 0
      ) {
        closedShadowRoots += 1;
      }
      current = walker.nextNode() as Element | null;
    }
    this.stats.crossOriginFrames = crossOriginFrames;
    this.stats.inaccessibleShadowRoots = closedShadowRoots;
    this.boundariesScanned = true;
    return buckets;
  }

  getElementMeta(element: Element): ElementInspectionMeta | undefined {
    return this.elementMeta.get(element);
  }

  getStats(): InspectorStats {
    return { ...this.stats };
  }

  private handleMutations(mutations: MutationRecord[]): void {
    if (this.ignoreMutationDepth > 0) {
      return;
    }

    for (const mutation of mutations) {
      this.stats.totalObservedMutations += 1;

      if (mutation.type === 'childList') {
        for (const node of Array.from(mutation.addedNodes)) {
          this.handleAddedNode(node);
        }
      } else if (mutation.type === 'attributes' && mutation.target.nodeType === 1) {
        const el = mutation.target as Element;
        if (!this.shouldIgnoreElement(el)) {
          this.enqueueElement(el);
        }
      }
    }

    if (this.pendingElements.size > 0) {
      this.debouncedFlush?.();
    }
  }

  private handleAddedNode(node: Node): void {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (this.shouldIgnoreElement(el)) return;

    this.enqueueElement(el);
    // Also enqueue key interactive/media descendants incrementally
    const sub = el.querySelectorAll(
      'img, button, input, select, textarea, a[href], [role], h1, h2, h3, h4, h5, h6'
    );
    for (const child of Array.from(sub).slice(0, 150)) {
      if (!this.shouldIgnoreElement(child)) {
        this.enqueueElement(child);
      }
    }
  }

  private enqueueElement(element: Element): void {
    if (this.shouldIgnoreElement(element)) return;
    this.pendingElements.add(element);
  }

  private shouldIgnoreElement(element: Element): boolean {
    if (element.hasAttribute(ACCESSIFY_ROOT_ATTR)) return true;
    if (element.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return true;
    const tag = element.tagName.toLowerCase();
    return (
      tag === 'head' ||
      tag === 'script' ||
      tag === 'style' ||
      tag === 'noscript' ||
      tag === 'meta' ||
      tag === 'link'
    );
  }

  private scheduleFlush(): void {
    const win = this.doc.defaultView;
    const execute = (): void => {
      this.rafId = null;
      if (this.pendingElements.size === 0) return;
      const batch = Array.from(this.pendingElements).filter((el) => this.doc.contains(el));
      this.pendingElements.clear();
      if (batch.length === 0) return;

      for (const el of batch) {
        this.markInspected(el);
      }
      this.stats.totalBatchesProcessed += 1;
      this.stats.lastBatchSize = batch.length;
      this.onElementsReady(batch);
    };

    if (win && typeof win.requestAnimationFrame === 'function') {
      if (this.rafId !== null) return;
      this.rafId = win.requestAnimationFrame(execute);
    } else {
      execute();
    }
  }

  private markInspected(element: Element): void {
    const prev = this.elementMeta.get(element);
    this.elementMeta.set(element, {
      lastInspectedAt: Date.now(),
      inspectionCount: (prev?.inspectionCount ?? 0) + 1,
    });
  }

  private scanBoundaries(): void {
    let crossOriginFrames = 0;
    let closedShadowRoots = 0;
    const root = this.doc.body ?? this.doc.documentElement;
    if (root) {
      const walker = this.doc.createTreeWalker(root, 1 /* SHOW_ELEMENT */, {
        acceptNode: (node: Node): number => {
          const el = node as Element;
          if (el.hasAttribute(ACCESSIFY_ROOT_ATTR) || SKIP_SUBTREE_TAGS.has(el.tagName)) {
            return 2; // FILTER_REJECT
          }
          return 1;
        },
      });
      let current = walker.nextNode() as Element | null;
      while (current) {
        if (current.tagName === 'IFRAME') {
          try {
            if (!(current as HTMLIFrameElement).contentDocument) crossOriginFrames += 1;
          } catch {
            crossOriginFrames += 1;
          }
        } else if (
          current.tagName.includes('-') &&
          current.shadowRoot === null &&
          current.childElementCount === 0
        ) {
          closedShadowRoots += 1;
        }
        current = walker.nextNode() as Element | null;
      }
    }

    this.stats.crossOriginFrames = crossOriginFrames;
    this.stats.inaccessibleShadowRoots = closedShadowRoots;
    this.boundariesScanned = true;
  }
}
