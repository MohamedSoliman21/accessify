import { ACCESSIFY_ROOT_ATTR, isInsideSensitiveZone, sanitizeText } from '@accessify/core';

export interface ReadableBlock {
  element: Element;
  tag: string;
  text: string;
  sentences: string[];
}

export interface SensitiveContextDetection {
  isSensitive: boolean;
  reasons: string[];
}

const SENSITIVE_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern:
      /\b(checkout|credit card|card number|cvv|billing address|wire transfer|bank account|routing number)\b/i,
    reason: 'Financial or payment transaction fields detected',
  },
  {
    pattern:
      /\b(terms of service|privacy policy|binding agreement|indemnif|liability waiver|legal notice)\b/i,
    reason: 'Legal or contractual terms detected',
  },
  {
    pattern: /\b(dosage|prescription|medical advice|diagnosis|patient portal|clinical)\b/i,
    reason: 'Medical or clinical information detected',
  },
];

const ABBREVIATION_END_REGEX =
  /(?:\b(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|fig|vol|no|approx|e\.g|i\.e|u\.s|u\.k|a\.m|p\.m))\.$/i;

const TRAILING_CLOSERS = new Set(['"', "'", '”', '’', ')', ']']);

function stripTrailingClosers(token: string): string {
  let end = token.length;
  while (end > 0 && TRAILING_CLOSERS.has(token[end - 1]!)) {
    end -= 1;
  }
  return end === token.length ? token : token.slice(0, end);
}

export function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const tokens = cleaned.split(' ');
  const sentences: string[] = [];
  let buffer: string[] = [];

  for (const token of tokens) {
    buffer.push(token);
    const trimmedToken = stripTrailingClosers(token);
    const lastChar = trimmedToken.at(-1);
    const endsSentence = lastChar === '.' || lastChar === '!' || lastChar === '?';
    const isDecimal = /^\d+\.\d+/.test(token);
    const isAbbrev = ABBREVIATION_END_REGEX.test(trimmedToken);
    if (endsSentence && !isDecimal && !isAbbrev) {
      sentences.push(buffer.join(' ').trim());
      buffer = [];
    }
  }

  if (buffer.length > 0) {
    sentences.push(buffer.join(' ').trim());
  }

  return sentences.filter((part) => part.length > 0);
}

/**
 * Detects legal, financial, medical, or transactional forms so Accessify
 * never silently rewrites or obscures critical original information.
 */
export function detectSensitiveDocumentContext(doc: Document): SensitiveContextDetection {
  const reasons: string[] = [];

  const hasPasswordOrCard = Boolean(
    doc.querySelector(
      'input[type="password"], input[autocomplete*="cc-"], input[name*="card"], input[name*="cvv"]'
    )
  );
  if (hasPasswordOrCard) {
    reasons.push('Authentication or payment form inputs detected');
  }

  const sampleText = sanitizeText(
    `${doc.title ?? ''} ${doc.querySelector('h1')?.textContent ?? ''} ${(doc.body?.textContent ?? '').slice(0, 2500)}`,
    2500
  );

  for (const check of SENSITIVE_PATTERNS) {
    if (check.pattern.test(sampleText) && !reasons.includes(check.reason)) {
      reasons.push(check.reason);
    }
  }

  return {
    isSensitive: reasons.length > 0,
    reasons,
  };
}

function shouldSkipReadableElement(el: Element): boolean {
  if (el.closest(`[${ACCESSIFY_ROOT_ATTR}]`)) return true;
  if (
    el.closest(
      'nav, footer, aside, script, style, noscript, template, [role="navigation"], [role="contentinfo"], [role="banner"]'
    )
  ) {
    return true;
  }
  if (isInsideSensitiveZone(el)) return true;
  return el.closest('[hidden], [aria-hidden="true"], [inert]') !== null;
}

function buildReadableBlock(
  el: Element,
  doc: Document,
  seenText: Set<string>
): ReadableBlock | null {
  if (shouldSkipReadableElement(el)) return null;

  // Skip elements containing nested block candidates to prevent duplicate reading
  if (el.tagName.toLowerCase() === 'li' && el.querySelector('p')) {
    return null;
  }

  const win = doc.defaultView;
  if (win && typeof win.getComputedStyle === 'function') {
    const style = win.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
  }

  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (text.length < 3) return null;

  const dedupeKey = `${el.tagName}:${text}`;
  if (seenText.has(dedupeKey)) return null;
  seenText.add(dedupeKey);

  const sentences = splitSentences(text);
  if (sentences.length === 0) return null;

  return {
    element: el,
    tag: el.tagName.toLowerCase(),
    text,
    sentences,
  };
}

export function extractReadableBlocks(doc: Document): ReadableBlock[] {
  const mainContainer = doc.querySelector('main, [role="main"]');
  const articles = doc.querySelectorAll('article');
  const container = mainContainer ?? (articles.length === 1 ? articles[0] : null) ?? doc.body;
  if (!container) return [];

  const candidates = Array.from(
    container.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption')
  );

  const blocks: ReadableBlock[] = [];
  const seenText = new Set<string>();

  for (const el of candidates) {
    const block = buildReadableBlock(el, doc, seenText);
    if (block) {
      blocks.push(block);
    }
  }

  return blocks;
}

export function extractDocumentTitle(doc: Document): string {
  const h1 = doc.querySelector('main h1, article h1, h1')?.textContent?.trim();
  if (h1 && h1.length >= 2) return sanitizeText(h1, 160);
  return sanitizeText(doc.title || 'Reading View', 160);
}

export interface ReadingTimeEstimate {
  words: number;
  minutes: number;
}

/**
 * Estimates word count and reading time locally (~200 WPM default),
 * with CJK character-density handling for Chinese, Japanese, and Korean text.
 */
export function estimateReadingTime(text: string, wordsPerMinute = 200): ReadingTimeEstimate {
  const trimmed = text.trim();
  if (!trimmed) {
    return { words: 0, minutes: 0 };
  }

  const cjkChars = trimmed.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g);
  const cjkCount = cjkChars ? cjkChars.length : 0;
  const nonCjkText = trimmed
    .replace(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]+/g, ' ')
    .trim();
  const latinWords = nonCjkText ? nonCjkText.split(/\s+/).filter(Boolean).length : 0;
  // ~2 CJK characters correspond roughly to 1 English word for reading speed pacing
  const words = latinWords + Math.ceil(cjkCount / 2);
  const minutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / Math.max(80, wordsPerMinute)));
  return { words, minutes };
}
