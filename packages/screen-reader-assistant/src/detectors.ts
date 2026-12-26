import {
  ACCESSIFY_ROOT_ATTR,
  buildCssSelector,
  generateId,
  sanitizeHtmlSnippet,
  sanitizeText,
  type AccessibilityIssue,
  type ScreenReaderSettings,
} from '@accessify/core';
import {
  computeAccessibleName,
  isElementHiddenFromAT,
  isLikelyDecorativeImage,
} from './accessibleName.js';

const VALID_ARIA_ROLES = new Set<string>([
  'alert',
  'alertdialog',
  'application',
  'article',
  'banner',
  'blockquote',
  'button',
  'caption',
  'cell',
  'checkbox',
  'code',
  'columnheader',
  'combobox',
  'complementary',
  'contentinfo',
  'definition',
  'deletion',
  'dialog',
  'directory',
  'document',
  'emphasis',
  'feed',
  'figure',
  'form',
  'generic',
  'grid',
  'gridcell',
  'group',
  'heading',
  'img',
  'insertion',
  'link',
  'list',
  'listbox',
  'listitem',
  'log',
  'main',
  'mark',
  'marquee',
  'math',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'meter',
  'navigation',
  'none',
  'note',
  'option',
  'paragraph',
  'presentation',
  'progressbar',
  'radio',
  'radiogroup',
  'region',
  'row',
  'rowgroup',
  'rowheader',
  'scrollbar',
  'search',
  'searchbox',
  'separator',
  'slider',
  'spinbutton',
  'status',
  'strong',
  'subscript',
  'superscript',
  'switch',
  'tab',
  'table',
  'tablist',
  'tabpanel',
  'term',
  'textbox',
  'time',
  'timer',
  'toolbar',
  'tooltip',
  'tree',
  'treegrid',
  'treeitem',
]);

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function snippetFor(el: Element): string {
  const outer = el.outerHTML ?? `<${el.tagName.toLowerCase()}>`;
  return sanitizeHtmlSnippet(outer, 240);
}

export function detectMissingImageDescriptions(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const images = doc.querySelectorAll('img');

  for (const img of Array.from(images)) {
    if (isElementHiddenFromAT(img)) continue;
    const hasAlt = img.hasAttribute('alt');
    const role = img.getAttribute('role')?.toLowerCase();
    if (hasAlt || role === 'presentation' || role === 'none') continue;

    const decorative = isLikelyDecorativeImage(img);
    issues.push({
      id: generateId('sr'),
      ruleId: 'missing-image-alt',
      wcagCriteria: ['1.1.1'],
      wcagLevel: 'A',
      severity: decorative ? 'moderate' : 'critical',
      category: 'images',
      title: decorative
        ? 'Decorative image missing empty alt attribute'
        : 'Image missing alternative text description',
      description: decorative
        ? 'An image that appears decorative lacks alt="" so screen readers may announce its filename.'
        : 'This image lacks an alt attribute. Screen-reader users cannot tell what this image conveys.',
      recommendation: decorative
        ? 'Mark purely decorative images with alt="" so assistive technologies skip them.'
        : 'Add a concise, meaningful alt attribute describing the purpose of the image. Do not use raw filenames.',
      selector: buildCssSelector(img),
      htmlSnippet: snippetFor(img),
      repairability: decorative ? 'automatic' : 'manual',
      source: 'custom',
      manualVerificationRequired: !decorative,
      repaired: false,
    });
  }

  return issues;
}

export function detectEmptyButtons(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const buttons = doc.querySelectorAll('button, [role="button"]');

  for (const button of Array.from(buttons)) {
    if (isElementHiddenFromAT(button)) continue;
    const name = computeAccessibleName(button, doc);
    if (name.length > 0) continue;

    const hasContextualHint = Boolean(
      (button as HTMLElement).dataset?.tooltip?.trim() ||
      (button as HTMLElement).dataset?.label?.trim() ||
      button.getAttribute('name')?.trim()
    );

    issues.push({
      id: generateId('sr'),
      ruleId: 'empty-button',
      wcagCriteria: ['4.1.2', '1.1.1'],
      wcagLevel: 'A',
      severity: 'critical',
      category: 'aria',
      title: 'Button has no accessible name',
      description:
        'A button control has no discernible text or ARIA label for screen-reader users.',
      recommendation:
        'Provide visible text inside the button or add an explicit aria-label describing the action.',
      selector: buildCssSelector(button),
      htmlSnippet: snippetFor(button),
      repairability: hasContextualHint ? 'assisted' : 'manual',
      source: 'custom',
      manualVerificationRequired: true,
      repaired: false,
    });
  }

  return issues;
}

export function detectUnlabeledControls(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const controls = doc.querySelectorAll(
    'input:not([type="hidden"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="image"]), select, textarea'
  );

  for (const control of Array.from(controls)) {
    if (isElementHiddenFromAT(control)) continue;
    const name = computeAccessibleName(control, doc);
    if (name.length > 0) continue;

    const placeholder = control.getAttribute('placeholder')?.trim();
    issues.push({
      id: generateId('sr'),
      ruleId: 'missing-form-label',
      wcagCriteria: ['1.3.1', '3.3.2', '4.1.2'],
      wcagLevel: 'A',
      severity: 'serious',
      category: 'forms',
      title: 'Form control is missing an accessible label',
      description:
        'This form field has no associated <label>, aria-label, or aria-labelledby attribute.',
      recommendation:
        'Associate a visible <label for="..."> element with this control rather than relying on placeholder text alone.',
      selector: buildCssSelector(control),
      htmlSnippet: snippetFor(control),
      repairability: placeholder ? 'automatic' : 'manual',
      source: 'custom',
      manualVerificationRequired: !placeholder,
      repaired: false,
    });
  }

  return issues;
}

function createMissingH1Issue(firstHeading: Element): AccessibilityIssue {
  return {
    id: generateId('sr'),
    ruleId: 'heading-hierarchy',
    wcagCriteria: ['1.3.1', '2.4.6'],
    wcagLevel: 'AA',
    severity: 'moderate',
    category: 'headings',
    title: 'Page is missing a primary level-1 heading (<h1>)',
    description:
      'Headings exist on this page, but none are marked as <h1>, making top-level document structure harder to navigate with screen readers.',
    recommendation: 'Use a single descriptive <h1> for the primary title of the page.',
    selector: buildCssSelector(firstHeading),
    htmlSnippet: snippetFor(firstHeading),
    repairability: 'manual',
    source: 'custom',
    manualVerificationRequired: true,
    repaired: false,
  };
}

function getEffectiveHeadingLevel(heading: Element): number {
  const ariaLevel = Number.parseInt(heading.getAttribute('aria-level') ?? '', 10);
  if (!Number.isNaN(ariaLevel) && ariaLevel >= 1 && ariaLevel <= 6) {
    return ariaLevel;
  }
  const tag = heading.tagName.toLowerCase();
  if (/^h[1-6]$/.test(tag)) {
    return Number(tag.slice(1));
  }
  return 2; // ARIA default aria-level for role="heading" when omitted
}

export function detectHeadingHierarchyIssues(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const headings = Array.from(
    doc.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')
  ).filter((h) => !isElementHiddenFromAT(h));

  if (headings.length === 0) {
    return issues;
  }

  const hasH1 = headings.some((h) => getEffectiveHeadingLevel(h) === 1);
  if (!hasH1) {
    issues.push(createMissingH1Issue(headings[0]!));
  }

  let previousLevel = 0;
  for (const heading of headings) {
    const level = getEffectiveHeadingLevel(heading);
    const text = computeAccessibleName(heading, doc);
    if (!text) {
      issues.push({
        id: generateId('sr'),
        ruleId: 'heading-hierarchy',
        wcagCriteria: ['2.4.6'],
        wcagLevel: 'AA',
        severity: 'moderate',
        category: 'headings',
        title: `Empty <h${level}> heading element`,
        description:
          'An empty heading creates a confusing stop for screen-reader heading navigation.',
        recommendation: 'Remove empty heading tags or provide meaningful heading text.',
        selector: buildCssSelector(heading),
        htmlSnippet: snippetFor(heading),
        repairability: 'manual',
        source: 'custom',
        manualVerificationRequired: true,
        repaired: false,
      });
    }

    if (previousLevel > 0 && level > previousLevel + 1) {
      issues.push({
        id: generateId('sr'),
        ruleId: 'heading-hierarchy',
        wcagCriteria: ['1.3.1'],
        wcagLevel: 'AA',
        severity: 'minor',
        category: 'headings',
        title: `Skipped heading level (<h${previousLevel}> to <h${level}>)`,
        description: `Heading hierarchy jumps from <h${previousLevel}> directly to <h${level}>.`,
        recommendation:
          'Order headings sequentially without skipping levels for clear document outlines.',
        selector: buildCssSelector(heading),
        htmlSnippet: snippetFor(heading),
        repairability: 'manual',
        source: 'custom',
        manualVerificationRequired: true,
        repaired: false,
      });
    }
    previousLevel = level;
  }

  return issues;
}

export function detectMissingDocumentLang(doc: Document): AccessibilityIssue[] {
  const html = doc.documentElement;
  if (!html) return [];
  const lang = html.getAttribute('lang')?.trim() ?? '';
  const validLangPattern = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;

  if (lang && validLangPattern.test(lang)) {
    return [];
  }

  return [
    {
      id: generateId('sr'),
      ruleId: 'missing-document-lang',
      wcagCriteria: ['3.1.1'],
      wcagLevel: 'A',
      severity: 'serious',
      category: 'language',
      title: lang
        ? `Invalid document language attribute ("${lang}")`
        : 'Missing document language (<html lang>)',
      description:
        'Without a valid lang attribute on <html>, screen readers may pronounce content using the wrong language voice.',
      recommendation: 'Set a valid BCP 47 language code on <html>, such as <html lang="en">.',
      selector: 'html',
      htmlSnippet: lang ? `<html lang="${sanitizeText(lang, 30)}">` : '<html>',
      repairability: 'assisted',
      source: 'custom',
      manualVerificationRequired: false,
      repaired: false,
    },
  ];
}

export function detectMissingLandmarks(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const hasMain = Boolean(doc.querySelector('main, [role="main"]'));
  if (!hasMain) {
    issues.push({
      id: generateId('sr'),
      ruleId: 'missing-main-landmark',
      wcagCriteria: ['1.3.1', '2.4.1'],
      wcagLevel: 'A',
      severity: 'moderate',
      category: 'landmarks',
      title: 'Page is missing a <main> landmark',
      description:
        'Screen-reader users rely on landmarks such as <main> to jump directly to the primary page content.',
      recommendation: 'Wrap primary page content in a semantic <main> element (or role="main").',
      selector: 'body',
      htmlSnippet: '<body>',
      repairability: 'assisted',
      source: 'custom',
      manualVerificationRequired: true,
      repaired: false,
    });
  }
  return issues;
}

function detectInvalidAriaRoles(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  for (const el of Array.from(doc.querySelectorAll('[role]'))) {
    if (el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) continue;
    const rawRole = el.getAttribute('role')?.trim() ?? '';
    const tokens = rawRole.split(/\s+/).filter(Boolean);
    const invalidTokens = tokens.filter((token) => !VALID_ARIA_ROLES.has(token.toLowerCase()));
    if (invalidTokens.length > 0) {
      issues.push({
        id: generateId('sr'),
        ruleId: 'invalid-aria-role',
        wcagCriteria: ['4.1.2'],
        wcagLevel: 'A',
        severity: 'serious',
        category: 'aria',
        title: `Invalid ARIA role "${invalidTokens.join(', ')}"`,
        description: `Element uses an unrecognized ARIA role value ("${rawRole}").`,
        recommendation: 'Use only valid WAI-ARIA 1.2 role tokens or semantic HTML elements.',
        selector: buildCssSelector(el),
        htmlSnippet: snippetFor(el),
        repairability: 'manual',
        source: 'custom',
        manualVerificationRequired: true,
        repaired: false,
      });
    }
  }
  return issues;
}

function isRenderedForKeyboardFocus(el: Element): boolean {
  if (el.closest('[hidden], [inert]')) return false;
  const win = el.ownerDocument.defaultView;
  let current: Element | null = el;
  while (current) {
    const inlineStyle = (current as HTMLElement).style;
    if (inlineStyle?.display === 'none' || inlineStyle?.visibility === 'hidden') return false;
    if (win && typeof win.getComputedStyle === 'function') {
      const style = win.getComputedStyle(current);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    current = current.parentElement;
  }
  return true;
}

function detectAriaHiddenFocusables(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  const reported = new Set<Element>();

  for (const hiddenEl of Array.from(doc.querySelectorAll('[aria-hidden="true"]'))) {
    if (hiddenEl.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) continue;
    const candidates: Element[] = [];
    if (hiddenEl.matches(FOCUSABLE_SELECTOR)) {
      candidates.push(hiddenEl);
    }
    candidates.push(...Array.from(hiddenEl.querySelectorAll(FOCUSABLE_SELECTOR)));

    for (const focusableDescendant of candidates) {
      if (reported.has(focusableDescendant)) continue;
      if (!isRenderedForKeyboardFocus(focusableDescendant)) continue;
      reported.add(focusableDescendant);
      issues.push({
        id: generateId('sr'),
        ruleId: 'aria-hidden-focusable',
        wcagCriteria: ['4.1.2', '2.4.3'],
        wcagLevel: 'A',
        severity: 'serious',
        category: 'aria',
        title: 'Focusable element hidden from assistive technology via aria-hidden="true"',
        description:
          'Keyboard users can still focus this control while screen readers ignore it, causing silent focus stops.',
        recommendation:
          'Either remove aria-hidden="true" or make nested controls non-focusable (tabindex="-1" / inert).',
        selector: buildCssSelector(focusableDescendant),
        htmlSnippet: snippetFor(focusableDescendant),
        repairability: 'manual',
        source: 'custom',
        manualVerificationRequired: true,
        repaired: false,
      });
    }
  }
  return issues;
}

function detectBrokenAriaReferences(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  for (const el of Array.from(doc.querySelectorAll('[aria-labelledby], [aria-describedby]'))) {
    if (el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) continue;
    for (const attr of ['aria-labelledby', 'aria-describedby'] as const) {
      const val = el.getAttribute(attr)?.trim();
      if (!val) continue;
      const missingIds = val.split(/\s+/).filter((id) => !doc.getElementById(id));
      if (missingIds.length > 0) {
        issues.push({
          id: generateId('sr'),
          ruleId: 'broken-aria-reference',
          wcagCriteria: ['1.3.1', '4.1.2'],
          wcagLevel: 'A',
          severity: 'moderate',
          category: 'aria',
          title: `Broken ${attr} ID reference (${missingIds.join(', ')})`,
          description: `${attr} points to element ID(s) that do not exist in the document.`,
          recommendation: `Ensure referenced IDs exist or remove broken ${attr} references.`,
          selector: buildCssSelector(el),
          htmlSnippet: snippetFor(el),
          repairability: 'manual',
          source: 'custom',
          manualVerificationRequired: true,
          repaired: false,
        });
      }
    }
  }
  return issues;
}

export function detectAriaIssues(doc: Document): AccessibilityIssue[] {
  return [
    ...detectInvalidAriaRoles(doc),
    ...detectAriaHiddenFocusables(doc),
    ...detectBrokenAriaReferences(doc),
  ];
}

export function detectMissingAccessibleNames(doc: Document): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];

  // Links without accessible names
  for (const link of Array.from(doc.querySelectorAll('a[href]'))) {
    if (isElementHiddenFromAT(link)) continue;
    if (!computeAccessibleName(link, doc)) {
      issues.push({
        id: generateId('sr'),
        ruleId: 'link-missing-name',
        wcagCriteria: ['2.4.4', '4.1.2'],
        wcagLevel: 'A',
        severity: 'serious',
        category: 'semantics',
        title: 'Link has no discernible accessible name',
        description:
          'A hyperlink contains no text, alt attribute, or aria-label describing its destination.',
        recommendation: 'Add clear link text or an aria-label describing where the link leads.',
        selector: buildCssSelector(link),
        htmlSnippet: snippetFor(link),
        repairability: 'manual',
        source: 'custom',
        manualVerificationRequired: true,
        repaired: false,
      });
    }
  }

  // Iframes without titles
  for (const iframe of Array.from(doc.querySelectorAll('iframe'))) {
    if (isElementHiddenFromAT(iframe)) continue;
    if (!computeAccessibleName(iframe, doc)) {
      issues.push({
        id: generateId('sr'),
        ruleId: 'iframe-missing-title',
        wcagCriteria: ['4.1.2'],
        wcagLevel: 'A',
        severity: 'moderate',
        category: 'semantics',
        title: 'Embedded frame (<iframe>) is missing a title',
        description:
          'Screen-reader users need a descriptive title attribute to identify embedded frame content.',
        recommendation: 'Add a descriptive title attribute to the <iframe> element.',
        selector: buildCssSelector(iframe),
        htmlSnippet: snippetFor(iframe),
        repairability: 'manual',
        source: 'custom',
        manualVerificationRequired: true,
        repaired: false,
      });
    }
  }

  return issues;
}

export function runScreenReaderAudit(
  doc: Document,
  settings: ScreenReaderSettings
): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];
  if (settings.detectMissingAlt) {
    issues.push(...detectMissingImageDescriptions(doc));
  }
  if (settings.detectEmptyButtons) {
    issues.push(...detectEmptyButtons(doc));
  }
  if (settings.detectUnlabeledControls) {
    issues.push(...detectUnlabeledControls(doc));
  }
  if (settings.detectHeadingIssues) {
    issues.push(...detectHeadingHierarchyIssues(doc));
  }
  if (settings.detectMissingLang) {
    issues.push(...detectMissingDocumentLang(doc));
  }
  if (settings.detectMissingLandmarks) {
    issues.push(...detectMissingLandmarks(doc));
  }
  if (settings.detectAriaIssues) {
    issues.push(...detectAriaIssues(doc), ...detectMissingAccessibleNames(doc));
  }
  return issues;
}
