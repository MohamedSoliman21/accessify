import { ACCESSIFY_ROOT_ATTR, type ColorVisionFilter } from '@accessify/core';

const SVG_FILTER_CONTAINER_ID = 'accessify-svg-color-filters';

/**
 * True Daltonization color-vision enhancement matrices (linearRGB).
 * Derived via D = I + M(I - S), where S is the CVD simulation matrix and M shifts
 * lost color-channel error into perceptible channels. Every row sums to 1.000 so
 * neutral grays, white, and black remain completely untinted while confused hues
 * (red/green for protanopia & deuteranopia; blue/yellow for tritanopia) separate clearly.
 */
export const DALTONIZATION_MATRICES: Record<Exclude<ColorVisionFilter, 'none'>, string> = {
  protanopia: '1.000 0.000 0.000 0 0  0.303 0.697 0.000 0 0  0.303 -0.303 1.000 0 0  0 0 0 1 0',
  deuteranopia: '0.510 0.490 0.000 0 0  0.000 1.000 0.000 0 0  -0.490 0.490 1.000 0 0  0 0 0 1 0',
  tritanopia: '1.000 -0.333 0.333 0 0  0.000 1.333 -0.333 0 0  0.000 0.000 1.000 0 0  0 0 0 1 0',
};

export function getColorFilterId(filter: Exclude<ColorVisionFilter, 'none'>): string {
  return `accessify-cvd-${filter}`;
}

export function ensureColorFilterSvg(doc: Document, filter: ColorVisionFilter): void {
  const existing = doc.getElementById(SVG_FILTER_CONTAINER_ID);
  if (filter === 'none') {
    existing?.remove();
    return;
  }

  const svgNS = 'http://www.w3.org/2000/svg';
  if (existing) {
    existing.remove();
  }

  const svg = doc.createElementNS(svgNS, 'svg');
  svg.setAttribute('id', SVG_FILTER_CONTAINER_ID);
  svg.setAttribute(ACCESSIFY_ROOT_ATTR, 'color-filters');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.style.position = 'fixed';
  svg.style.width = '0';
  svg.style.height = '0';
  svg.style.pointerEvents = 'none';
  svg.style.opacity = '0';

  const defs = doc.createElementNS(svgNS, 'defs');
  const filterEl = doc.createElementNS(svgNS, 'filter');
  filterEl.setAttribute('id', getColorFilterId(filter));
  filterEl.setAttribute('color-interpolation-filters', 'linearRGB');

  const matrix = doc.createElementNS(svgNS, 'feColorMatrix');
  matrix.setAttribute('type', 'matrix');
  matrix.setAttribute('values', DALTONIZATION_MATRICES[filter]);

  filterEl.appendChild(matrix);
  defs.appendChild(filterEl);
  svg.appendChild(defs);

  (doc.body ?? doc.documentElement)?.appendChild(svg);
}

export function removeColorFilterSvg(doc: Document): void {
  doc.getElementById(SVG_FILTER_CONTAINER_ID)?.remove();
}
