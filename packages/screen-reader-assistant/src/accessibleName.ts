import { ACCESSIFY_ROOT_ATTR } from '@accessify/core';

/**
 * Checks whether an element is hidden from assistive technologies.
 */
export function isElementHiddenFromAT(element: Element): boolean {
  if (
    element.closest(`[${ACCESSIFY_ROOT_ATTR}], [aria-hidden="true"], [hidden], [inert]`) !== null
  ) {
    return true;
  }

  const win = element.ownerDocument.defaultView;
  let current: Element | null = element;
  while (current) {
    const inlineStyle = (current as HTMLElement).style;
    if (inlineStyle?.display === 'none' || inlineStyle?.visibility === 'hidden') {
      return true;
    }
    if (win && typeof win.getComputedStyle === 'function') {
      const style = win.getComputedStyle(current);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return true;
      }
    }
    current = current.parentElement;
  }
  return false;
}

/**
 * Computes a standards-informed accessible name following the core ARIA AccName precedence:
 * 1. aria-labelledby
 * 2. aria-label
 * 3. Native labeling (<label for>, wrapping <label>, alt, button/input value, legend)
 * 4. Descendant text content (including inner img alt)
 * 5. title attribute fallback
 */
function resolveLabelledByName(element: Element, doc: Document): string | null {
  const labelledBy = element.getAttribute('aria-labelledby');
  if (!labelledBy) return null;

  const parts = labelledBy
    .trim()
    .split(/\s+/)
    .map((id) => doc.getElementById(id)?.textContent?.trim() ?? '')
    .filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : null;
}

function resolveInputButtonOrImageName(element: Element): string | null {
  const type = (element.getAttribute('type') ?? 'text').toLowerCase();
  if (type === 'submit' || type === 'reset' || type === 'button') {
    const value = element.getAttribute('value')?.trim();
    if (value) return value;
    if (type === 'submit') return 'Submit';
    if (type === 'reset') return 'Reset';
  }
  if (type === 'image') {
    const alt = element.getAttribute('alt')?.trim();
    if (alt) return alt;
  }
  return null;
}

function resolveFormControlName(element: Element, doc: Document, tag: string): string | null {
  if (element.id) {
    const escapedId =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(element.id)
        : element.id.replace(/([^\w-])/g, String.raw`\$1`);
    let labels: Element[];
    try {
      labels = Array.from(doc.querySelectorAll(`label[for="${escapedId}"]`));
    } catch {
      labels = Array.from(doc.querySelectorAll('label[for]')).filter(
        (label) => label.getAttribute('for') === element.id
      );
    }
    const labelText = labels
      .map((l) => l.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    if (labelText) return labelText;
  }

  const parentLabel = element.closest('label');
  if (parentLabel) {
    const clone = parentLabel.cloneNode(true) as Element;
    clone.querySelectorAll('input, select, textarea').forEach((n) => n.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
  }

  return tag === 'input' ? resolveInputButtonOrImageName(element) : null;
}

export function computeAccessibleName(
  element: Element,
  doc: Document = element.ownerDocument
): string {
  const labelledByName = resolveLabelledByName(element, doc);
  if (labelledByName) return labelledByName;

  const ariaLabel = element.getAttribute('aria-label')?.trim();
  if (ariaLabel) return ariaLabel;

  const tag = element.tagName.toLowerCase();

  if (tag === 'img' || tag === 'area') {
    const alt = element.getAttribute('alt');
    if (alt !== null) return alt.trim();
  }

  if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    const controlName = resolveFormControlName(element, doc, tag);
    if (controlName) return controlName;
  }

  if (tag === 'fieldset') {
    const legend = element.querySelector(':scope > legend')?.textContent?.trim();
    if (legend) return legend;
  }

  if (
    tag === 'button' ||
    tag === 'a' ||
    tag === 'summary' ||
    /^h[1-6]$/.test(tag) ||
    element.hasAttribute('role')
  ) {
    const innerText = extractVisibleAccessibleText(element);
    if (innerText) return innerText;
  }

  const title = element.getAttribute('title')?.trim();
  if (title) {
    return title;
  }

  return '';
}

export interface AccessibleNameStep {
  step: 'aria-labelledby' | 'aria-label' | 'native-label' | 'subtree-text' | 'title';
  matched: boolean;
  value: string;
}

export interface AccessibleNameExplanation {
  name: string;
  role: string;
  source: AccessibleNameStep['step'] | 'none';
  steps: AccessibleNameStep[];
}

/**
 * Computes and explains ARIA AccName precedence step-by-step for developer diagnostics
 * and the Accessible-Name Inspector popover (P3-10).
 */
export function explainAccessibleName(
  element: Element,
  doc: Document = element.ownerDocument
): AccessibleNameExplanation {
  const tag = element.tagName.toLowerCase();
  const role = element.getAttribute('role')?.trim() || tag;
  const steps: AccessibleNameStep[] = [];

  const labelledBy = resolveLabelledByName(element, doc) ?? '';
  steps.push({ step: 'aria-labelledby', matched: labelledBy.length > 0, value: labelledBy });

  const ariaLabel = element.getAttribute('aria-label')?.trim() ?? '';
  steps.push({ step: 'aria-label', matched: ariaLabel.length > 0, value: ariaLabel });

  let nativeLabel = '';
  if (tag === 'img' || tag === 'area') {
    nativeLabel = element.getAttribute('alt')?.trim() ?? '';
  } else if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    nativeLabel = resolveFormControlName(element, doc, tag) ?? '';
  } else if (tag === 'fieldset') {
    nativeLabel = element.querySelector(':scope > legend')?.textContent?.trim() ?? '';
  }
  steps.push({ step: 'native-label', matched: nativeLabel.length > 0, value: nativeLabel });

  const supportsSubtree =
    tag === 'button' ||
    tag === 'a' ||
    tag === 'summary' ||
    /^h[1-6]$/.test(tag) ||
    element.hasAttribute('role');
  const subtreeText = supportsSubtree ? extractVisibleAccessibleText(element) : '';
  steps.push({ step: 'subtree-text', matched: subtreeText.length > 0, value: subtreeText });

  const title = element.getAttribute('title')?.trim() ?? '';
  steps.push({ step: 'title', matched: title.length > 0, value: title });

  const winner = steps.find((s) => s.matched);
  return {
    name: winner?.value ?? '',
    role,
    source: winner?.step ?? 'none',
    steps,
  };
}

function extractChildElementText(child: Element): string {
  if (child.getAttribute('aria-hidden') === 'true' || child.hasAttribute('hidden')) {
    return '';
  }
  const childTag = child.tagName.toLowerCase();
  if (childTag === 'img') {
    return child.getAttribute('alt')?.trim() ?? '';
  }
  if (childTag === 'svg') {
    return (
      child.getAttribute('aria-label')?.trim() ||
      child.querySelector('title')?.textContent?.trim() ||
      ''
    );
  }
  return extractVisibleAccessibleText(child);
}

function extractVisibleAccessibleText(element: Element): string {
  const chunks: string[] = [];

  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType === 3) {
      const txt = node.textContent?.trim();
      if (txt) chunks.push(txt);
    } else if (node.nodeType === 1) {
      const text = extractChildElementText(node as Element);
      if (text) chunks.push(text);
    }
  }

  return chunks.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Conservative heuristic to identify clearly decorative images (e.g., spacers,
 * tiny icon images inside already-labeled buttons/links, or presentation roles).
 * Never treats substantive content photos as decorative.
 */
export function isLikelyDecorativeImage(img: HTMLImageElement): boolean {
  const role = img.getAttribute('role')?.toLowerCase();
  if (role === 'presentation' || role === 'none') {
    return true;
  }

  const src = (img.getAttribute('src') ?? '').toLowerCase();
  const className = (img.getAttribute('class') ?? '').toLowerCase();

  // Explicit spacer / divider patterns
  if (/(?:spacer|divider|pixel|blank|transparent)\.(?:gif|png|svg)/.test(src)) {
    return true;
  }

  // Tiny 1x1 or 2x2 tracking/spacer pixel
  const attrW = Number(img.getAttribute('width') ?? img.width ?? 0);
  const attrH = Number(img.getAttribute('height') ?? img.height ?? 0);
  if (attrW > 0 && attrH > 0 && attrW <= 3 && attrH <= 3) {
    return true;
  }

  // Decorative icon inside an already-labeled button or link
  const interactiveParent = img.closest('a[href], button, [role="button"], [role="link"]');
  if (interactiveParent) {
    const parentText = (interactiveParent.textContent ?? '').trim();
    const parentAria = interactiveParent.getAttribute('aria-label')?.trim() ?? '';
    const isSmallIcon =
      (attrW > 0 && attrW <= 32 && attrH > 0 && attrH <= 32) ||
      /\b(?:icon|ico|chevron|arrow|caret|badge|bullet)\b/.test(className);
    if ((parentText.length > 0 || parentAria.length > 0) && isSmallIcon) {
      return true;
    }
  }

  return false;
}
