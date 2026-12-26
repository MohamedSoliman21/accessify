export interface RgbaColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

const NAMED_COLORS: Record<string, RgbaColor> = {
  transparent: { r: 0, g: 0, b: 0, a: 0 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  white: { r: 255, g: 255, b: 255, a: 1 },
  gray: { r: 128, g: 128, b: 128, a: 1 },
  grey: { r: 128, g: 128, b: 128, a: 1 },
  silver: { r: 192, g: 192, b: 192, a: 1 },
  lightgray: { r: 211, g: 211, b: 211, a: 1 },
  lightgrey: { r: 211, g: 211, b: 211, a: 1 },
  darkgray: { r: 169, g: 169, b: 169, a: 1 },
  red: { r: 255, g: 0, b: 0, a: 1 },
  green: { r: 0, g: 128, b: 0, a: 1 },
  blue: { r: 0, g: 0, b: 255, a: 1 },
  navy: { r: 0, g: 0, b: 128, a: 1 },
  yellow: { r: 255, g: 255, b: 0, a: 1 },
  orange: { r: 255, g: 165, b: 0, a: 1 },
  purple: { r: 128, g: 0, b: 128, a: 1 },
  teal: { r: 0, g: 128, b: 128, a: 1 },
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function clampUnit(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function parseHexColor(hex: string): RgbaColor | null {
  if (hex.length === 3 || hex.length === 4) {
    const r = Number.parseInt(hex[0]! + hex[0]!, 16);
    const g = Number.parseInt(hex[1]! + hex[1]!, 16);
    const b = Number.parseInt(hex[2]! + hex[2]!, 16);
    const a = hex.length === 4 ? Number.parseInt(hex[3]! + hex[3]!, 16) / 255 : 1;
    return [r, g, b, a].some(Number.isNaN) ? null : { r, g, b, a };
  }
  if (hex.length === 6 || hex.length === 8) {
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a].some(Number.isNaN) ? null : { r, g, b, a };
  }
  return null;
}

function parseRgbColor(trimmed: string): RgbaColor | null {
  const isRgba = trimmed.startsWith('rgba(');
  const isRgb = trimmed.startsWith('rgb(');
  if ((!isRgb && !isRgba) || !trimmed.endsWith(')')) {
    return null;
  }

  const inner = trimmed.slice(isRgba ? 5 : 4, -1).trim();
  const parts = inner.split(/[,/\s]+/).filter(Boolean);
  if (parts.length !== 3 && parts.length !== 4) {
    return null;
  }

  const parseChannel = (raw: string): number | null => {
    const isPercent = raw.endsWith('%');
    const num = Number.parseFloat(isPercent ? raw.slice(0, -1) : raw);
    if (Number.isNaN(num)) return null;
    return isPercent ? clampByte((num / 100) * 255) : clampByte(num);
  };

  const r = parseChannel(parts[0]!);
  const g = parseChannel(parts[1]!);
  const b = parseChannel(parts[2]!);
  if (r === null || g === null || b === null) return null;

  let a = 1;
  if (parts[3] !== undefined) {
    const isPercent = parts[3].endsWith('%');
    const rawAlpha = Number.parseFloat(isPercent ? parts[3].slice(0, -1) : parts[3]);
    if (Number.isNaN(rawAlpha)) return null;
    a = isPercent ? clampUnit(rawAlpha / 100) : clampUnit(rawAlpha);
  }

  return { r, g, b, a };
}

function parseHueUnit(rawH: string): number | null {
  let hDeg = Number.parseFloat(rawH);
  if (Number.isNaN(hDeg)) return null;
  if (rawH.endsWith('rad')) hDeg = (hDeg * 180) / Math.PI;
  else if (rawH.endsWith('grad')) hDeg = hDeg * 0.9;
  else if (rawH.endsWith('turn')) hDeg = hDeg * 360;
  return (((hDeg % 360) + 360) % 360) / 360;
}

function parseOptionalAlpha(raw: string | undefined): number | null {
  if (raw === undefined) return 1;
  const isPercent = raw.endsWith('%');
  const parsed = Number.parseFloat(isPercent ? raw.slice(0, -1) : raw);
  if (Number.isNaN(parsed)) return null;
  return isPercent ? clampUnit(parsed / 100) : clampUnit(parsed);
}

function parseHslColor(trimmed: string): RgbaColor | null {
  const isHsla = trimmed.startsWith('hsla(');
  if ((!isHsla && !trimmed.startsWith('hsl(')) || !trimmed.endsWith(')')) {
    return null;
  }

  const inner = trimmed.slice(isHsla ? 5 : 4, -1).trim();
  const parts = inner.split(/[,/\s]+/).filter(Boolean);
  if (parts.length !== 3 && parts.length !== 4) {
    return null;
  }

  const h = parseHueUnit(parts[0]!);
  const sVal = Number.parseFloat(parts[1]!.replace('%', ''));
  const lVal = Number.parseFloat(parts[2]!.replace('%', ''));
  const a = parseOptionalAlpha(parts[3]);
  if (h === null || a === null || Number.isNaN(sVal) || Number.isNaN(lVal)) return null;

  const rgb = hslToRgb(h, clampUnit(sVal / 100), clampUnit(lVal / 100));
  return { ...rgb, a };
}

function parseColorFunction(trimmed: string): RgbaColor | null {
  if (!trimmed.startsWith('color(') || !trimmed.endsWith(')')) {
    return null;
  }
  const inner = trimmed.slice(6, -1).trim();
  const parts = inner.split(/[/\s]+/).filter(Boolean);
  if (parts.length !== 4 && parts.length !== 5) return null;
  if (parts[0] !== 'srgb') return null;

  const r = Number.parseFloat(parts[1]!);
  const g = Number.parseFloat(parts[2]!);
  const b = Number.parseFloat(parts[3]!);
  if ([r, g, b].some(Number.isNaN)) return null;

  let a = 1;
  if (parts[4] !== undefined) {
    const isPercent = parts[4].endsWith('%');
    const rawAlpha = Number.parseFloat(isPercent ? parts[4].slice(0, -1) : parts[4]);
    if (Number.isNaN(rawAlpha)) return null;
    a = isPercent ? clampUnit(rawAlpha / 100) : clampUnit(rawAlpha);
  }

  return {
    r: clampByte(r * 255),
    g: clampByte(g * 255),
    b: clampByte(b * 255),
    a,
  };
}

export function parseColor(input: string): RgbaColor | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  const named = NAMED_COLORS[trimmed];
  if (named) {
    return { ...named };
  }

  if (trimmed.startsWith('#')) {
    return parseHexColor(trimmed.slice(1));
  }

  return parseRgbColor(trimmed) ?? parseHslColor(trimmed) ?? parseColorFunction(trimmed);
}

export function compositeOver(fg: RgbaColor, bg: RgbaColor): RgbaColor {
  const alpha = clampUnit(fg.a);
  const outA = alpha + bg.a * (1 - alpha);
  if (outA <= 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return {
    r: clampByte((fg.r * alpha + bg.r * bg.a * (1 - alpha)) / outA),
    g: clampByte((fg.g * alpha + bg.g * bg.a * (1 - alpha)) / outA),
    b: clampByte((fg.b * alpha + bg.b * bg.a * (1 - alpha)) / outA),
    a: clampUnit(outA),
  };
}

function linearizeChannel(channelByte: number): number {
  const s = clampByte(channelByte) / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * WCAG 2.2 relative luminance calculation.
 */
export function getRelativeLuminance(color: RgbaColor): number {
  const r = linearizeChannel(color.r);
  const g = linearizeChannel(color.g);
  const b = linearizeChannel(color.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes WCAG 2.2 contrast ratio between foreground and background colors.
 * Semi-transparent foregrounds are alpha-composited over the background.
 */
export function getContrastRatio(fg: RgbaColor, bg: RgbaColor): number {
  const opaqueBg = bg.a < 1 ? compositeOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const effectiveFg = fg.a < 1 ? compositeOver(fg, opaqueBg) : fg;
  const l1 = getRelativeLuminance(effectiveFg);
  const l2 = getRelativeLuminance(opaqueBg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  // Floor at 2 decimal places so borderline values like 4.496 never falsely round up to pass 4.50
  return Math.floor(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function meetsWcagContrast(
  ratio: number,
  level: 'AA' | 'AAA' = 'AA',
  isLargeText = false
): boolean {
  if (level === 'AAA') {
    return isLargeText ? ratio >= 4.5 : ratio >= 7.0;
  }
  return isLargeText ? ratio >= 3.0 : ratio >= 4.5;
}

export function rgbaToHex(color: RgbaColor): string {
  const toHex = (n: number): string => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

function rgbToHsl(rByte: number, gByte: number, bByte: number): [number, number, number] {
  const r = rByte / 255;
  const g = gByte / 255;
  const b = bByte / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): RgbaColor {
  if (s === 0) {
    const val = clampByte(l * 255);
    return { r: val, g: val, b: val, a: 1 };
  }
  const hue2rgb = (p: number, q: number, tInput: number): number => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: clampByte(hue2rgb(p, q, h + 1 / 3) * 255),
    g: clampByte(hue2rgb(p, q, h) * 255),
    b: clampByte(hue2rgb(p, q, h - 1 / 3) * 255),
    a: 1,
  };
}

export interface AccessibleColorSuggestion {
  color: RgbaColor;
  hex: string;
  ratio: number;
}

/**
 * Finds the closest accessible foreground color preserving hue when possible,
 * falling back to near-black or white if needed.
 */
function searchDirectionForContrast(
  h: number,
  s: number,
  l: number,
  dir: -1 | 1,
  opaqueBg: RgbaColor,
  minRatio: number
): { suggestion: AccessibleColorSuggestion; delta: number } | null {
  for (let step = 1; step <= 100; step++) {
    const candidateL = clampUnit(l + dir * (step / 100));
    const candidate = hslToRgb(h, s, candidateL);
    const ratio = getContrastRatio(candidate, opaqueBg);
    if (ratio >= minRatio) {
      return {
        suggestion: { color: candidate, hex: rgbaToHex(candidate), ratio },
        delta: Math.abs(candidateL - l),
      };
    }
  }
  return null;
}

export function findAccessibleForeground(
  fg: RgbaColor,
  bg: RgbaColor,
  minRatio = 4.5
): AccessibleColorSuggestion | null {
  const opaqueBg = bg.a < 1 ? compositeOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const currentRatio = getContrastRatio(fg, opaqueBg);
  if (currentRatio >= minRatio) {
    return { color: { ...fg, a: 1 }, hex: rgbaToHex(fg), ratio: currentRatio };
  }

  const bgLum = getRelativeLuminance(opaqueBg);
  const [h, s, l] = rgbToHsl(fg.r, fg.g, fg.b);

  // Choose primary direction away from background luminance, try both if needed
  const directions: Array<-1 | 1> = bgLum > 0.35 ? [-1, 1] : [1, -1];
  let best: AccessibleColorSuggestion | null = null;
  let bestDelta = Infinity;

  for (const dir of directions) {
    const found = searchDirectionForContrast(h, s, l, dir, opaqueBg, minRatio);
    if (found && found.delta < bestDelta) {
      bestDelta = found.delta;
      best = found.suggestion;
    }
  }

  if (best) return best;

  // High-contrast monochrome fallback
  const black: RgbaColor = { r: 15, g: 23, b: 42, a: 1 };
  const white: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };
  const blackRatio = getContrastRatio(black, opaqueBg);
  const whiteRatio = getContrastRatio(white, opaqueBg);
  const chosen = blackRatio >= whiteRatio ? black : white;
  const chosenRatio = Math.max(blackRatio, whiteRatio);

  return chosenRatio >= minRatio
    ? { color: chosen, hex: rgbaToHex(chosen), ratio: chosenRatio }
    : null;
}
