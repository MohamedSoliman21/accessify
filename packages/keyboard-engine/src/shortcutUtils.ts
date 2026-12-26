export interface ParsedShortcutCombo {
  alt: boolean;
  ctrl: boolean;
  shift: boolean;
  meta: boolean;
  key: string;
}

export interface ShortcutConflict {
  kind: 'reserved' | 'duplicate' | 'invalid';
  detail: string;
}

const RESERVED_SHORTCUTS = new Set<string>([
  'ctrl+w',
  'ctrl+t',
  'ctrl+n',
  'ctrl+r',
  'ctrl+l',
  'ctrl+q',
  'ctrl+tab',
  'ctrl+shift+t',
  'ctrl+shift+n',
  'ctrl+shift+i',
  'ctrl+shift+q',
  'alt+f4',
  'alt+left',
  'alt+right',
  'meta+w',
  'meta+t',
  'meta+n',
  'meta+r',
  'meta+l',
  'meta+q',
]);

const MODIFIER_KEYS = new Set(['control', 'ctrl', 'alt', 'shift', 'meta', 'os', 'command']);

export function normalizeShortcutCombo(raw: string): string {
  const parsed = parseShortcutCombo(raw);
  if (!parsed) return raw.trim();
  const parts: string[] = [];
  if (parsed.ctrl) parts.push('Ctrl');
  if (parsed.alt) parts.push('Alt');
  if (parsed.shift) parts.push('Shift');
  if (parsed.meta) parts.push('Meta');
  parts.push(parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key);
  return parts.join('+');
}

export function parseShortcutCombo(combo: string): ParsedShortcutCombo | null {
  const tokens = combo
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);
  if (tokens.length < 2) return null;

  let alt = false;
  let ctrl = false;
  let shift = false;
  let meta = false;
  let key = '';

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower === 'alt' || lower === 'option') {
      alt = true;
    } else if (lower === 'ctrl' || lower === 'control') {
      ctrl = true;
    } else if (lower === 'shift') {
      shift = true;
    } else if (lower === 'meta' || lower === 'cmd' || lower === 'command') {
      meta = true;
    } else {
      key = lower;
    }
  }

  if (!key || (!alt && !ctrl && !meta)) {
    return null;
  }

  return { alt, ctrl, shift, meta, key };
}

export function matchesShortcutCombo(event: KeyboardEvent, combo: string): boolean {
  const parsed = parseShortcutCombo(combo);
  if (!parsed) return false;

  const pressedKey = event.key.toLowerCase();
  const keyMatches =
    pressedKey === parsed.key ||
    (parsed.key.length === 1 && event.code.toLowerCase() === `key${parsed.key}`);

  return (
    event.altKey === parsed.alt &&
    event.ctrlKey === parsed.ctrl &&
    event.shiftKey === parsed.shift &&
    event.metaKey === parsed.meta &&
    keyMatches
  );
}

export function formatKeyboardEventCombo(event: KeyboardEvent): string | null {
  const lowerKey = event.key.toLowerCase();
  if (MODIFIER_KEYS.has(lowerKey) || lowerKey === 'escape' || lowerKey === 'tab') {
    return null;
  }
  if (!event.altKey && !event.ctrlKey && !event.metaKey) {
    return null;
  }

  const parts: string[] = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');

  const keyLabel = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  parts.push(keyLabel);
  return parts.join('+');
}

export function detectShortcutConflict(
  actionKey: string,
  combo: string,
  allShortcuts: Record<string, string>
): ShortcutConflict | null {
  const parsed = parseShortcutCombo(combo);
  if (!parsed) {
    return {
      kind: 'invalid',
      detail: 'Use a modifier (Alt, Ctrl, or Meta) plus a key.',
    };
  }

  const normalized = normalizeShortcutCombo(combo).toLowerCase();
  if (RESERVED_SHORTCUTS.has(normalized)) {
    return {
      kind: 'reserved',
      detail: `${normalizeShortcutCombo(combo)} is commonly reserved by the browser.`,
    };
  }

  for (const [otherKey, otherCombo] of Object.entries(allShortcuts)) {
    if (otherKey === actionKey) continue;
    if (normalizeShortcutCombo(otherCombo).toLowerCase() === normalized) {
      return {
        kind: 'duplicate',
        detail: `${normalizeShortcutCombo(combo)} is already assigned to another navigation action.`,
      };
    }
  }

  return null;
}
