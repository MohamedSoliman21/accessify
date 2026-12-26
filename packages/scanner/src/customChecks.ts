import {
  ACCESSIFY_ROOT_ATTR,
  buildCssSelector,
  generateId,
  sanitizeHtmlSnippet,
  type AccessibilityIssue,
  type InspectionLimitations,
} from '@accessify/core';
import { isElementHiddenFromAT } from '@accessify/screen-reader-assistant';

/**
 * WCAG 2.2 SC 2.5.8 Target Size (Minimum): detects interactive controls
 * rendered smaller than 24x24 CSS pixels when layout geometry is available.
 */
function isExemptInlineLink(el: Element): boolean {
  if (el.tagName.toLowerCase() !== 'a') return false;
  if (el.closest('p, dd, blockquote')) return true;
  const listItem = el.closest('li');
  if (!listItem || el.closest('nav, [role="navigation"]')) return false;
  const listText = (listItem.textContent ?? '').trim();
  const linkText = (el.textContent ?? '').trim();
  return listText.length > linkText.length + 10;
}

export function detectSmallInteractiveTargets(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const controls = doc.querySelectorAll(
    'button, a[href], input:not([type="hidden"]), select, [role="button"], [role="link"]'
  );

  for (const el of Array.from(controls)) {
    if (isElementHiddenFromAT(el)) continue;
    if (typeof el.getBoundingClientRect !== 'function') continue;

    // Inline links within sentences/blocks of text are exempt under WCAG 2.2 SC 2.5.8,
    // whereas standalone navigation links inside <nav><ul><li><a> must still meet 24x24px.
    if (isExemptInlineLink(el)) continue;

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;

    if (rect.width < 24 || rect.height < 24) {
      issues.push({
        id: generateId('scan'),
        ruleId: 'target-size-minimum',
        wcagCriteria: ['2.5.8'],
        wcagLevel: 'AA',
        severity: 'moderate',
        category: 'motor',
        title: `Small interactive target (${Math.round(rect.width)}×${Math.round(rect.height)}px)`,
        description:
          'Interactive target is smaller than the WCAG 2.2 minimum recommended 24×24 CSS pixel hit area.',
        recommendation:
          'Increase target dimensions or padding to at least 24×24px (44×44px recommended for touch/motor comfort).',
        selector: buildCssSelector(el),
        htmlSnippet: sanitizeHtmlSnippet(el.outerHTML, 200),
        repairability: 'automatic',
        source: 'custom',
        manualVerificationRequired: false,
        repaired: false,
      });
    }
  }

  return issues;
}

/**
 * Detects elements explicitly suppressing focus outlines without replacement styles.
 */
export function detectSuppressedFocusIndicators(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const win = doc.defaultView;
  if (!win || typeof win.getComputedStyle !== 'function') return issues;

  const focusables = doc.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
  );

  for (const el of Array.from(focusables)) {
    if (isElementHiddenFromAT(el)) continue;
    if ((el as HTMLElement).dataset?.accessifyFocusRepaired === 'true') continue;

    const inlineStyle = (el.getAttribute('style') ?? '').toLowerCase();
    const suppressesOutline =
      /outline\s*:\s*(none|0(?:px)?)\b/.test(inlineStyle) ||
      /outline-style\s*:\s*none\b/.test(inlineStyle);

    if (suppressesOutline) {
      issues.push({
        id: generateId('scan'),
        ruleId: 'missing-focus-indicator',
        wcagCriteria: ['2.4.7', '2.4.11'],
        wcagLevel: 'AA',
        severity: 'serious',
        category: 'keyboard',
        title: 'Interactive element suppresses keyboard focus outline',
        description:
          'Inline styles disable the default focus outline (outline: none/0), making keyboard focus invisible.',
        recommendation:
          'Remove outline: none or provide a high-contrast :focus-visible outline or ring.',
        selector: buildCssSelector(el),
        htmlSnippet: sanitizeHtmlSnippet(el.outerHTML, 200),
        repairability: 'automatic',
        source: 'custom',
        manualVerificationRequired: true,
        repaired: false,
      });
    }
  }

  return issues;
}

function detectMarqueeIssues(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  for (const marquee of Array.from(doc.querySelectorAll<Element>('marquee'))) {
    if (marquee.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) continue;
    issues.push({
      id: generateId('scan'),
      ruleId: 'reduced-motion',
      wcagCriteria: ['2.2.2'],
      wcagLevel: 'A',
      severity: 'serious',
      category: 'motion',
      title: 'Deprecated continuously scrolling <marquee> element',
      description: 'Continuously moving text can cause discomfort and hinder reading.',
      recommendation: 'Remove <marquee> and present static content or provide a pause control.',
      selector: buildCssSelector(marquee),
      htmlSnippet: sanitizeHtmlSnippet(marquee.outerHTML, 200),
      repairability: 'automatic',
      source: 'custom',
      manualVerificationRequired: false,
      repaired: false,
    });
  }
  return issues;
}

function detectAutoplayVideoIssues(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  for (const video of Array.from(doc.querySelectorAll('video[autoplay]'))) {
    if (video.closest(`[${ACCESSIFY_ROOT_ATTR}]`) || video.hasAttribute('controls')) continue;
    issues.push({
      id: generateId('scan'),
      ruleId: 'reduced-motion',
      wcagCriteria: ['2.2.2'],
      wcagLevel: 'A',
      severity: 'moderate',
      category: 'motion',
      title: 'Autoplaying video lacks user pause controls',
      description:
        'An autoplaying video without visible controls cannot be easily paused by users sensitive to motion.',
      recommendation: 'Add the controls attribute or disable autoplay for decorative videos.',
      selector: buildCssSelector(video),
      htmlSnippet: sanitizeHtmlSnippet(video.outerHTML, 200),
      repairability: 'assisted',
      source: 'custom',
      manualVerificationRequired: true,
      repaired: false,
    });
  }
  return issues;
}

function detectInfiniteAnimationIssues(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const win = doc.defaultView;
  if (!win || typeof win.getComputedStyle !== 'function') return issues;

  for (const el of Array.from(doc.querySelectorAll('[style*="animation"]'))) {
    if (isElementHiddenFromAT(el)) continue;
    const style = win.getComputedStyle(el);
    const inline = (el.getAttribute('style') ?? '').toLowerCase();
    const isInfinite = style.animationIterationCount === 'infinite' || inline.includes('infinite');
    if (isInfinite && style.animationPlayState !== 'paused') {
      issues.push({
        id: generateId('scan'),
        ruleId: 'reduced-motion',
        wcagCriteria: ['2.2.2', '2.3.3'],
        wcagLevel: 'AAA',
        severity: 'minor',
        category: 'motion',
        title: 'Continuous infinite CSS animation detected',
        description:
          'An element runs an infinite CSS animation that may distract or affect motion-sensitive users.',
        recommendation:
          'Respect @media (prefers-reduced-motion: reduce) and provide a way to pause ongoing motion.',
        selector: buildCssSelector(el),
        htmlSnippet: sanitizeHtmlSnippet(el.outerHTML, 200),
        repairability: 'automatic',
        source: 'custom',
        manualVerificationRequired: false,
        repaired: false,
      });
    }
  }
  return issues;
}

/**
 * Detects continuous motion / autoplaying elements relevant to WCAG 2.2 SC 2.2.2.
 */
export function detectContinuousMotion(doc: Document): AccessibilityIssue[] {
  return [
    ...detectMarqueeIssues(doc),
    ...detectAutoplayVideoIssues(doc),
    ...detectInfiniteAnimationIssues(doc),
  ];
}

const IDENTITY_AUTOCOMPLETE_PATTERNS: ReadonlyArray<{ pattern: RegExp; token: string }> = [
  { pattern: /\b(?:e[-_]?mail)\b/i, token: 'email' },
  { pattern: /\b(?:tel|phone|mobile)\b/i, token: 'tel' },
  { pattern: /\b(?:first[-_]?name|given[-_]?name|fname)\b/i, token: 'given-name' },
  { pattern: /\b(?:last[-_]?name|family[-_]?name|surname|lname)\b/i, token: 'family-name' },
  { pattern: /\b(?:full[-_]?name|your[-_]?name)\b/i, token: 'name' },
  { pattern: /\b(?:postal[-_]?code|zip[-_]?code|zipcode)\b/i, token: 'postal-code' },
  { pattern: /\b(?:street[-_]?address|address[-_]?line)\b/i, token: 'street-address' },
];

const NON_IDENTITY_INPUT_TYPES = new Set([
  'hidden',
  'checkbox',
  'radio',
  'submit',
  'button',
  'reset',
  'file',
  'password',
  'search',
  'range',
  'color',
  'date',
  'time',
  'datetime-local',
]);

/**
 * WCAG 2.2 SC 1.3.5 (Identify Input Purpose, AA): conservatively flags personal identity
 * inputs (email, phone, name, address) missing an `autocomplete` attribute.
 */
function inferIdentityAutocompleteToken(input: HTMLInputElement, type: string): string | null {
  if (type === 'email') return 'email';
  if (type === 'tel') return 'tel';
  const signal = [
    input.getAttribute('name') ?? '',
    input.getAttribute('id') ?? '',
    input.getAttribute('placeholder') ?? '',
  ].join(' ');
  const match = IDENTITY_AUTOCOMPLETE_PATTERNS.find((entry) => entry.pattern.test(signal));
  return match ? match.token : null;
}

export function detectMissingAutocomplete(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const inputs = doc.querySelectorAll('input');

  for (const input of Array.from(inputs)) {
    if (isElementHiddenFromAT(input)) continue;
    const type = (input.getAttribute('type') ?? 'text').toLowerCase();
    if (NON_IDENTITY_INPUT_TYPES.has(type) || input.hasAttribute('autocomplete')) continue;

    const expectedToken = inferIdentityAutocompleteToken(input, type);
    if (!expectedToken) continue;

    issues.push({
      id: generateId('scan'),
      ruleId: 'identify-input-purpose',
      wcagCriteria: ['1.3.5'],
      wcagLevel: 'AA',
      severity: 'minor',
      category: 'forms',
      title: `Identity input missing autocomplete="${expectedToken}"`,
      description:
        'Input appears to collect personal identity information without an HTML autocomplete token to help browsers and assistive tools fill it.',
      recommendation: `Add autocomplete="${expectedToken}" if this field collects the user's own ${expectedToken} data.`,
      selector: buildCssSelector(input),
      htmlSnippet: sanitizeHtmlSnippet(input.outerHTML, 200),
      repairability: 'manual',
      source: 'custom',
      manualVerificationRequired: true,
      repaired: false,
    });
  }

  return issues;
}

/**
 * WCAG 2.2 SC 2.4.4 / H2: detects immediately adjacent links pointing to the exact same URL
 * (e.g., separate thumbnail link and title link), which create redundant keyboard tab stops
 * and duplicate screen-reader announcements.
 */
export function detectAdjacentDuplicateLinks(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const links = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href]'));
  const flagged = new Set<Element>();

  for (const link of links) {
    if (flagged.has(link) || isElementHiddenFromAT(link)) continue;
    const next = link.nextElementSibling;
    if (next?.tagName !== 'A' || !next.hasAttribute('href')) continue;
    if (isElementHiddenFromAT(next)) continue;

    const hrefA = (link.getAttribute('href') ?? '').trim();
    const hrefB = (next.getAttribute('href') ?? '').trim();
    if (!hrefA || hrefA === '#' || hrefA !== hrefB) continue;

    flagged.add(next);
    issues.push({
      id: generateId('scan'),
      ruleId: 'adjacent-duplicate-links',
      wcagCriteria: ['2.4.4'],
      wcagLevel: 'A',
      severity: 'minor',
      category: 'semantics',
      title: 'Adjacent links point to the same destination',
      description:
        'Two consecutive links point to the same URL, creating redundant keyboard tab stops and repeated screen-reader output.',
      recommendation:
        'Combine the adjacent image/icon and text into a single <a> link (with alt="" on the redundant icon/thumbnail).',
      selector: buildCssSelector(next),
      htmlSnippet: sanitizeHtmlSnippet(next.outerHTML, 200),
      repairability: 'manual',
      source: 'custom',
      manualVerificationRequired: true,
      repaired: false,
    });
  }

  return issues;
}

/**
 * Inspects document for cross-origin iframes and Shadow DOM boundaries
 * so scan reports honestly disclose non-inspectable regions.
 */
function isCrossOriginIframe(el: Element): boolean {
  if (el.tagName !== 'IFRAME') return false;
  try {
    return !(el as HTMLIFrameElement).contentDocument;
  } catch {
    return true;
  }
}

function isPotentialClosedShadowHost(el: Element): boolean {
  return el.tagName.includes('-') && el.shadowRoot === null && el.childElementCount === 0;
}

export function detectInspectionLimitations(doc: Document): InspectionLimitations {
  let crossOriginFramesDetected = 0;
  let closedShadowRootsDetected = 0;
  const notes: string[] = [];

  const root = doc.body ?? doc.documentElement;
  if (root) {
    const walker = doc.createTreeWalker(root, 1 /* NodeFilter.SHOW_ELEMENT */, {
      acceptNode: (node: Node): number =>
        (node as Element).hasAttribute(ACCESSIFY_ROOT_ATTR) ? 2 : 1,
    });
    let current = walker.nextNode() as Element | null;
    while (current) {
      if (isCrossOriginIframe(current)) {
        crossOriginFramesDetected += 1;
      } else if (isPotentialClosedShadowHost(current)) {
        closedShadowRootsDetected += 1;
      }
      current = walker.nextNode() as Element | null;
    }
  }

  if (crossOriginFramesDetected > 0) {
    notes.push(
      `${crossOriginFramesDetected} cross-origin iframe(s) could not be inspected due to browser same-origin security boundaries.`
    );
  }
  if (closedShadowRootsDetected > 0) {
    notes.push(
      `${closedShadowRootsDetected} custom element(s) may contain closed Shadow DOM roots that are inaccessible to page scripts.`
    );
  }

  return {
    closedShadowRootsDetected,
    crossOriginFramesDetected,
    notes,
  };
}
