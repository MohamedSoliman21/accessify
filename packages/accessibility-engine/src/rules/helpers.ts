import {
  ACCESSIFY_ROOT_ATTR,
  compositeOver,
  isInsideSensitiveZone,
  parseColor,
  type InspectionCache,
  type InspectionContext,
  type ResolvedBackgroundCacheEntry,
  type RgbaColor,
} from '@accessify/core';

export function createInspectionCache(): InspectionCache {
  return {
    computedStyles: new WeakMap(),
    resolvedBackgrounds: new WeakMap(),
    sensitiveZones: new WeakMap(),
    hiddenFromAT: new WeakMap(),
  };
}

export function getCachedComputedStyle(
  element: Element,
  context: InspectionContext
): CSSStyleDeclaration | null {
  const cached = context.cache?.computedStyles.get(element);
  if (cached) return cached;

  const win = context.document.defaultView;
  if (!win || typeof win.getComputedStyle !== 'function') return null;
  const style = win.getComputedStyle(element);
  context.cache?.computedStyles.set(element, style);
  return style;
}

function isOwnHiddenNode(
  element: Element,
  context: InspectionContext,
  checkComputed: boolean
): boolean {
  if (
    element.hasAttribute(ACCESSIFY_ROOT_ATTR) ||
    element.getAttribute('aria-hidden') === 'true' ||
    element.hasAttribute('hidden') ||
    element.hasAttribute('inert')
  ) {
    return true;
  }

  const inlineStyle = (element as HTMLElement).style;
  if (inlineStyle?.display === 'none' || inlineStyle?.visibility === 'hidden') {
    return true;
  }

  if (!checkComputed) {
    return false;
  }

  const style = getCachedComputedStyle(element, context);
  return Boolean(style && (style.display === 'none' || style.visibility === 'hidden'));
}

export function isCachedHiddenFromAT(element: Element, context: InspectionContext): boolean {
  const cache = context.cache?.hiddenFromAT;
  const checkComputed = (context.document.styleSheets?.length ?? 0) > 0;
  const chain: Element[] = [];
  let current: Element | null = element;
  let hidden = false;

  while (current) {
    const cached = cache?.get(current);
    if (cached !== undefined) {
      hidden = cached;
      break;
    }
    chain.push(current);
    if (isOwnHiddenNode(current, context, checkComputed)) {
      hidden = true;
      break;
    }
    current = current.parentElement;
  }

  if (cache) {
    for (const node of chain) {
      cache.set(node, hidden);
    }
  }
  return hidden;
}

const SENSITIVE_TAGS = new Set([
  'CODE',
  'PRE',
  'KBD',
  'SAMP',
  'VAR',
  'MATH',
  'CANVAS',
  'SVG',
  'VIDEO',
  'AUDIO',
]);

const SENSITIVE_CLASSES = [
  'katex',
  'MathJax',
  'mjx-container',
  'monaco-editor',
  'CodeMirror',
  'cm-editor',
  'ace_editor',
  'prism-code',
];

function isOwnSensitiveNode(el: Element): boolean {
  if (el.hasAttribute(ACCESSIFY_ROOT_ATTR)) return true;
  if (SENSITIVE_TAGS.has(el.tagName)) return true;
  const ce = el.getAttribute('contenteditable');
  if (ce === 'true' || ce === '') return true;
  if (el.classList && el.classList.length > 0) {
    for (const cls of SENSITIVE_CLASSES) {
      if (el.classList.contains(cls)) return true;
    }
  }
  return false;
}

export function isEligibleForStyleRepair(element: Element, context?: InspectionContext): boolean {
  if (!context?.cache) {
    return !isInsideSensitiveZone(element);
  }

  const cache = context.cache.sensitiveZones;
  const chain: Element[] = [];
  let current: Element | null = element;
  let sensitive = false;

  while (current) {
    const cached = cache.get(current);
    if (cached !== undefined) {
      sensitive = cached;
      break;
    }
    chain.push(current);
    if (isOwnSensitiveNode(current)) {
      sensitive = true;
      break;
    }
    current = current.parentElement;
  }

  for (const node of chain) {
    cache.set(node, sensitive);
  }
  return !sensitive;
}

function collectIncrementalTargets(elements: readonly Element[], selector: string): Element[] {
  const matched = new Set<Element>();
  for (const el of elements) {
    if (el.hasAttribute(ACCESSIFY_ROOT_ATTR)) continue;
    if (el.matches(selector)) {
      matched.add(el);
    }
    if (el.childElementCount > 0) {
      for (const child of el.querySelectorAll(selector)) {
        if (!child.hasAttribute(ACCESSIFY_ROOT_ATTR)) {
          matched.add(child);
        }
      }
    }
  }
  return Array.from(matched);
}

export function selectTargetElements(context: InspectionContext, selector: string): Element[] {
  if (context.elements && context.elements.length > 0) {
    return collectIncrementalTargets(context.elements, selector);
  }

  const hasAccessifyRoots = context.root.querySelector(`[${ACCESSIFY_ROOT_ATTR}]`) !== null;
  if (!hasAccessifyRoots) {
    return Array.from(context.root.querySelectorAll(selector));
  }

  const filtered: Element[] = [];
  for (const el of context.root.querySelectorAll(selector)) {
    if (!el.hasAttribute(ACCESSIFY_ROOT_ATTR) && !el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) {
      filtered.push(el);
    }
  }
  return filtered;
}

/**
 * Returns true if the document has any stylesheets or if the element / any ancestor
 * carries an inline style attribute (or legacy styling tag) that could alter typography/color.
 * Avoids redundant getComputedStyle allocations on completely unstyled subtrees.
 */
export function hasPotentialCustomStyle(element: Element, context: InspectionContext): boolean {
  if ((context.document.styleSheets?.length ?? 0) > 0) {
    return true;
  }
  let current: Element | null = element;
  while (current) {
    if (
      current.hasAttribute('style') ||
      current.tagName === 'FONT' ||
      current.tagName === 'SMALL'
    ) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

/**
 * Resolves the effective opaque background color for an element by alpha-compositing
 * translucent ancestor layers over the nearest opaque surface (with per-cycle memoization).
 */
function collectBackgroundChain(
  element: Element,
  context: InspectionContext
): {
  chain: Element[];
  translucentLayers: RgbaColor[];
  base: ResolvedBackgroundCacheEntry;
} {
  const chain: Element[] = [];
  const translucentLayers: RgbaColor[] = [];
  let current: Element | null = element;
  let base: ResolvedBackgroundCacheEntry = {
    color: { r: 255, g: 255, b: 255, a: 1 },
    hasComplexBackground: false,
  };

  while (current) {
    const ancestorCached = context.cache?.resolvedBackgrounds.get(current);
    if (ancestorCached) {
      base = ancestorCached;
      break;
    }

    chain.push(current);
    const style = getCachedComputedStyle(current, context);
    if (!style) break;

    if (style.backgroundImage && style.backgroundImage !== 'none') {
      base = { color: { r: 255, g: 255, b: 255, a: 1 }, hasComplexBackground: true };
      break;
    }

    const parsed = parseColor(style.backgroundColor);
    if (parsed && parsed.a > 0.01) {
      if (parsed.a >= 0.99) {
        base = { color: { ...parsed, a: 1 }, hasComplexBackground: false };
        break;
      }
      translucentLayers.push(parsed);
    }

    current = current.parentElement;
  }

  return { chain, translucentLayers, base };
}

function cacheResolvedEntries(
  element: Element,
  chain: Element[],
  cacheAll: boolean,
  entry: ResolvedBackgroundCacheEntry,
  context: InspectionContext
): void {
  if (!context.cache) return;
  if (cacheAll) {
    for (const node of chain) {
      context.cache.resolvedBackgrounds.set(node, entry);
    }
  } else {
    context.cache.resolvedBackgrounds.set(element, entry);
  }
}

export function resolveEffectiveBackgroundColor(
  element: Element,
  context: InspectionContext
): ResolvedBackgroundCacheEntry {
  const cached = context.cache?.resolvedBackgrounds.get(element);
  if (cached) return cached;

  const { chain, translucentLayers, base } = collectBackgroundChain(element, context);

  if (base.hasComplexBackground) {
    cacheResolvedEntries(element, chain, true, base, context);
    return base;
  }

  // Composite translucent layers from outermost (closest to opaque base) to innermost
  let effectiveColor = base.color;
  for (let i = translucentLayers.length - 1; i >= 0; i -= 1) {
    effectiveColor = compositeOver(translucentLayers[i]!, effectiveColor);
  }
  const resolved: ResolvedBackgroundCacheEntry = {
    color: { ...effectiveColor, a: 1 },
    hasComplexBackground: false,
  };

  // Only memoize the exact element (and opaque base chain when no translucent layers intervened)
  cacheResolvedEntries(element, chain, translucentLayers.length === 0, resolved, context);
  return resolved;
}

export function humanizeIdentifier(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 48) return null;
  if (/^[a-z]?\d+$/i.test(trimmed)) return null;
  if (/[0-9a-f]{8,}/i.test(trimmed)) return null;
  if (/^(?:field|input|ctrl|el|item|btn)[_-]?\d+$/i.test(trimmed)) return null;

  const words = trimmed
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!/^[a-zA-Z][a-zA-Z\s]{1,40}$/.test(words)) return null;
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}
