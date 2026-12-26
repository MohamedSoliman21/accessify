import { SENSITIVE_EXCLUSION_SELECTOR } from './constants.js';

/**
 * Extracts only the scheme + host + optional port (origin) from a URL.
 * Never retains paths, query parameters, fragments, or credentials.
 */
export function extractOrigin(urlString: string): string | null {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
    if (parsed.protocol === 'file:') {
      return 'file://local';
    }
    return null;
  } catch {
    return null;
  }
}

const RESTRICTED_EXTENSION_HOSTS = new Set<string>([
  'chromewebstore.google.com',
  'addons.mozilla.org',
  'microsoftedge.microsoft.com',
]);

export function isInspectableUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol === 'file:') {
      return true;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (RESTRICTED_EXTENSION_HOSTS.has(host)) {
      return false;
    }
    if (host === 'chrome.google.com' && parsed.pathname.startsWith('/webstore')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function sanitizeText(input: string, maxLength = 240): string {
  const normalized = input
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

/**
 * Sanitizes an HTML element snippet before storing it in local scan reports.
 * Redacts user-entered form control values (<input value>, <textarea> content)
 * and common secret-bearing data-* attributes so PII/credentials never persist.
 */
export function sanitizeHtmlSnippet(html: string, maxLength = 240): string {
  if (!html) return '';

  let redacted = html.replace(/(<textarea\b[^>]*>)([\s\S]*?)(<\/textarea>)/gi, '$1[redacted]$3');

  redacted = redacted.replace(
    /<(input|textarea)\b([^>]*)>/gi,
    (_match, tag: string, attrs: string) => {
      const isButtonInput =
        tag.toLowerCase() === 'input' &&
        /\btype\s*=\s*(?:"(?:submit|button|reset)"|'(?:submit|button|reset)'|(?:submit|button|reset)\b)/i.test(
          attrs
        );
      if (isButtonInput) {
        return `<${tag}${attrs}>`;
      }
      const cleanedAttrs = attrs.replace(
        /\bvalue\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
        'value="[redacted]"'
      );
      return `<${tag}${cleanedAttrs}>`;
    }
  );

  const sensitiveDataAttrNames = new Set([
    'data-token',
    'data-secret',
    'data-password',
    'data-passwd',
    'data-auth',
    'data-apikey',
    'data-api-key',
    'data-api_key',
    'data-session',
    'data-csrf',
  ]);
  redacted = redacted.replace(
    /\b(data-[a-z_-]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    (match, attrName: string) =>
      sensitiveDataAttrNames.has(attrName.toLowerCase()) ? `${attrName}="[redacted]"` : match
  );

  return sanitizeText(redacted, maxLength);
}

let idCounter = 0;

export function generateId(prefix = 'acc'): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : idCounter.toString(36).padStart(6, '0');
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${randomPart}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function escapeCssIdentifier(ident: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(ident);
  }
  let escaped = ident.replace(/([^\w-])/g, String.raw`\$1`);
  if (/^\d/.test(escaped)) {
    escaped = String.raw`\3${escaped[0]} ${escaped.slice(1)}`;
  } else if (/^-\d/.test(escaped)) {
    escaped = String.raw`-\3${escaped[1]} ${escaped.slice(2)}`;
  }
  return escaped;
}

function hasUniqueId(element: Element): boolean {
  if (!element.id) return false;
  try {
    const escaped = escapeCssIdentifier(element.id);
    const root = element.getRootNode();
    if (root && 'querySelectorAll' in root) {
      return (root as ParentNode).querySelectorAll(`#${escaped}`).length === 1;
    }
  } catch {
    return false;
  }
  return true;
}

function getSegmentForElement(current: Element): string {
  const tag = current.tagName.toLowerCase();
  const parent = current.parentElement;
  if (!parent || parent.childElementCount <= 1) {
    return tag;
  }

  let sameTagCount = 0;
  let sameTagIndex = 0;
  let sibling = parent.firstElementChild;
  while (sibling) {
    if (sibling.tagName === current.tagName) {
      sameTagCount += 1;
      if (sibling === current) {
        sameTagIndex = sameTagCount;
      }
    }
    sibling = sibling.nextElementSibling;
  }
  return sameTagCount > 1 ? `${tag}:nth-of-type(${sameTagIndex})` : tag;
}

/**
 * Builds a deterministic, safe CSS selector for an element.
 */
export function buildCssSelector(element: Element): string {
  if (element.id && hasUniqueId(element)) {
    return `#${escapeCssIdentifier(element.id)}`;
  }

  const segments: string[] = [];
  let current: Element | null = element;
  let depth = 0;

  while (current && depth < 6) {
    const tag = current.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') {
      segments.unshift(tag);
      break;
    }

    if (current.id && hasUniqueId(current)) {
      segments.unshift(`#${escapeCssIdentifier(current.id)}`);
      break;
    }

    segments.unshift(getSegmentForElement(current));
    current = current.parentElement;
    depth++;
  }

  return segments.join(' > ') || element.tagName.toLowerCase();
}

/**
 * Determines whether an element resides inside a sensitive zone (code editor,
 * math markup, canvas, SVG, contenteditable, or Accessify's own UI),
 * including across open Shadow DOM boundaries.
 */
export function isInsideSensitiveZone(element: Element): boolean {
  try {
    let current: Element | null = element;
    while (current) {
      if (current.closest(SENSITIVE_EXCLUSION_SELECTOR) !== null) {
        return true;
      }
      const root = current.getRootNode();
      if (typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot) {
        current = root.host;
      } else {
        break;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export interface DebouncedFunction<TArgs extends unknown[]> {
  (...args: TArgs): void;
  cancel: () => void;
}

export function debounce<TArgs extends unknown[]>(
  fn: (...args: TArgs) => void,
  delayMs: number
): DebouncedFunction<TArgs> {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const debounced = (...args: TArgs): void => {
    if (timer !== null) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, delayMs);
  };

  debounced.cancel = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  return debounced;
}
