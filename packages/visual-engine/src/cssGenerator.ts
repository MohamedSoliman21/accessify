import {
  ACCESSIFY_ROOT_ATTR,
  type AccessifySettings,
  type FontFamilyOption,
} from '@accessify/core';
import { getColorFilterId } from './colorFilters.js';

const EXCLUDE_SELF = `:not([${ACCESSIFY_ROOT_ATTR}]):not([${ACCESSIFY_ROOT_ATTR}] *)`;
const EXCLUDE_SENSITIVE =
  ':not(code):not(code *):not(pre):not(pre *):not(kbd):not(kbd *):not(samp):not(samp *):not(var):not(var *):not(math):not(math *):not(.katex):not(.katex *):not(.MathJax):not(.MathJax *):not(.mjx-container):not(.mjx-container *):not(.monaco-editor):not(.monaco-editor *):not(.CodeMirror):not(.CodeMirror *):not(.cm-editor):not(.cm-editor *):not(.ace_editor):not(.ace_editor *):not(.prism-code):not(.prism-code *):not(canvas):not(svg):not(svg *):not(video):not(audio):not([contenteditable="true"]):not([contenteditable="true"] *):not([contenteditable=""]):not([contenteditable=""] *)';

const FONT_STACKS: Record<Exclude<FontFamilyOption, 'default'>, string> = {
  'system-sans':
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  atkinson:
    '"Atkinson Hyperlegible", "Atkinson Hyperlegible Next", Verdana, "Segoe UI", Tahoma, sans-serif',
  lexend: '"Lexend", "Segoe UI", Verdana, Arial, sans-serif',
  verdana: 'Verdana, Geneva, Tahoma, sans-serif',
  georgia: 'Georgia, "Cambria", "Times New Roman", serif',
  opendyslexic:
    '"OpenDyslexic", "OpenDyslexic3", "Comic Sans MS", Verdana, "Trebuchet MS", sans-serif',
};

const LARGE_CURSOR_SVG = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">' +
    '<path d="M5 3 L5 36 L14 27 L21 40 L27 37 L20 24 L33 24 Z" fill="#0f172a" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/>' +
    '</svg>'
);

const LARGE_POINTER_SVG = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">' +
    '<circle cx="22" cy="22" r="14" fill="rgba(37,99,235,0.28)" stroke="#ffffff" stroke-width="3"/>' +
    '<circle cx="22" cy="22" r="11" fill="none" stroke="#1d4ed8" stroke-width="3"/>' +
    '<circle cx="22" cy="22" r="3.5" fill="#0f172a"/>' +
    '</svg>'
);

function buildThemeCss(theme: AccessifySettings['visual']['theme']): string {
  const highContrastRules = `
    html, body {
      background-color: #000000 !important;
      color: #ffffff !important;
      color-scheme: dark !important;
    }
    body :is(main, article, section, aside, header, footer, nav, dialog, [role="dialog"], [role="menu"], [role="listbox"], table, thead, tbody, tr, td, th, form, fieldset, blockquote, ul, ol, li)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE}:not(:empty):not([aria-hidden="true"]):not([role="presentation"]):not([role="none"]) {
      background-color: #000000 !important;
      color: #ffffff !important;
      border-color: #facc15 !important;
      box-shadow: none !important;
      text-shadow: none !important;
    }
    body :is(p, span, h1, h2, h3, h4, h5, h6, label, dt, dd, figcaption, small, strong, em)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      color: #ffffff !important;
      text-shadow: none !important;
    }
    a${EXCLUDE_SELF}, a${EXCLUDE_SELF} * {
      color: #38bdf8 !important;
      text-decoration: underline !important;
    }
    button${EXCLUDE_SELF}, [role="button"]${EXCLUDE_SELF}, input[type="submit"]${EXCLUDE_SELF} {
      background-color: #111827 !important;
      color: #facc15 !important;
      border: 2px solid #facc15 !important;
    }
    input${EXCLUDE_SELF}, textarea${EXCLUDE_SELF}, select${EXCLUDE_SELF} {
      background-color: #0f172a !important;
      color: #ffffff !important;
      border: 2px solid #94a3b8 !important;
    }
  `;

  const darkRules = `
    html, body {
      background-color: #0f172a !important;
      color: #f1f5f9 !important;
      color-scheme: dark !important;
    }
    body :is(div, section, article, main, aside, header, footer, nav, ul, ol, li, table, tr, td, th, form, fieldset, blockquote)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      background-color: #0f172a !important;
      color: #f1f5f9 !important;
      border-color: #334155 !important;
    }
    body :is(p, span, h1, h2, h3, h4, h5, h6, label, dt, dd, figcaption, small, strong, em)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      color: #f1f5f9 !important;
    }
    a${EXCLUDE_SELF} {
      color: #93c5fd !important;
    }
    button${EXCLUDE_SELF}, input${EXCLUDE_SELF}, textarea${EXCLUDE_SELF}, select${EXCLUDE_SELF} {
      background-color: #1e293b !important;
      color: #f8fafc !important;
      border-color: #475569 !important;
    }
  `;

  const lightRules = `
    html, body {
      background-color: #ffffff !important;
      color: #0f172a !important;
      color-scheme: light !important;
    }
    body :is(div, section, article, main, aside, header, footer, nav, ul, ol, li, table, tr, td, th, form, fieldset, blockquote)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      background-color: #ffffff !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }
    body :is(p, span, h1, h2, h3, h4, h5, h6, label, dt, dd, figcaption, small, strong, em)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      color: #0f172a !important;
    }
    a${EXCLUDE_SELF} {
      color: #1d4ed8 !important;
    }
    button${EXCLUDE_SELF}, input${EXCLUDE_SELF}, textarea${EXCLUDE_SELF}, select${EXCLUDE_SELF} {
      background-color: #f8fafc !important;
      color: #0f172a !important;
      border-color: #64748b !important;
    }
  `;

  const sepiaRules = `
    html, body {
      background-color: #f6efe2 !important;
      color: #292524 !important;
      color-scheme: light !important;
    }
    body :is(div, section, article, main, aside, header, footer, nav, ul, ol, li, table, tr, td, th, form, fieldset, blockquote)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      background-color: #f6efe2 !important;
      color: #292524 !important;
      border-color: #d6cbb8 !important;
    }
    body :is(p, span, h1, h2, h3, h4, h5, h6, label, dt, dd, figcaption, small, strong, em)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      color: #292524 !important;
    }
    a${EXCLUDE_SELF} {
      color: #1e40af !important;
    }
    button${EXCLUDE_SELF}, input${EXCLUDE_SELF}, textarea${EXCLUDE_SELF}, select${EXCLUDE_SELF} {
      background-color: #efe5d3 !important;
      color: #292524 !important;
      border-color: #a89880 !important;
    }
  `;

  const warmDarkRules = `
    html, body {
      background-color: #1c1917 !important;
      color: #f5f0e6 !important;
      color-scheme: dark !important;
    }
    body :is(div, section, article, main, aside, header, footer, nav, ul, ol, li, table, tr, td, th, form, fieldset, blockquote)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      background-color: #1c1917 !important;
      color: #f5f0e6 !important;
      border-color: #44403c !important;
    }
    body :is(p, span, h1, h2, h3, h4, h5, h6, label, dt, dd, figcaption, small, strong, em)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
      color: #f5f0e6 !important;
    }
    a${EXCLUDE_SELF} {
      color: #93c5fd !important;
    }
    button${EXCLUDE_SELF}, input${EXCLUDE_SELF}, textarea${EXCLUDE_SELF}, select${EXCLUDE_SELF} {
      background-color: #292524 !important;
      color: #f5f0e6 !important;
      border-color: #57534e !important;
    }
  `;

  switch (theme) {
    case 'high-contrast':
      return highContrastRules;
    case 'dark':
      return darkRules;
    case 'light':
      return lightRules;
    case 'sepia':
      return sepiaRules;
    case 'warm-dark':
      return warmDarkRules;
    case 'system':
      return `@media (prefers-color-scheme: dark) { ${darkRules} }\n@media (prefers-color-scheme: light) { ${lightRules} }`;
    case 'default':
    default:
      return '';
  }
}

/**
 * Generates clean, scoped, fully reversible CSS for all active Visual,
 * Cognitive, and Motor accessibility preferences.
 */
export function generateVisualCss(settings: AccessifySettings): string {
  if (!settings.enabled) {
    return '';
  }

  const rules: string[] = [];
  const { visual, keyboard, cognitive, motor } = settings;

  rules.push(...buildTypographyCss(visual));

  // 4. Theme & contrast
  const themeCss = buildThemeCss(visual.theme);
  if (themeCss) {
    rules.push(themeCss);
  }

  // 5. Grayscale & Color Vision filters (scoped to page content, excluding Accessify UI
  // so position:fixed on Accessify overlays is never affected by a root filter containing block)
  const filterTokens: string[] = [];
  if (visual.grayscale > 0) {
    filterTokens.push(`grayscale(${visual.grayscale}%)`);
  }
  if (visual.colorFilter !== 'none') {
    filterTokens.push(`url(#${getColorFilterId(visual.colorFilter)})`);
  }
  if (filterTokens.length > 0) {
    rules.push(`
      body > :not([${ACCESSIFY_ROOT_ATTR}]) {
        filter: ${filterTokens.join(' ')} !important;
      }
    `);
  }

  // 6. Highlight hyperlinks
  if (visual.highlightLinks) {
    rules.push(`
      a[href]${EXCLUDE_SELF} {
        text-decoration: underline !important;
        text-decoration-thickness: 2px !important;
        text-underline-offset: 3px !important;
        outline: 2px solid rgba(37, 99, 235, 0.75) !important;
        outline-offset: 2px !important;
        border-radius: 3px !important;
      }
    `);
  }

  // 7. Highlight buttons
  if (visual.highlightButtons) {
    rules.push(`
      :is(button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"])${EXCLUDE_SELF} {
        outline: 2px solid #2563eb !important;
        outline-offset: 2px !important;
        box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.2) !important;
      }
    `);
  }

  // 8. Visible focus indicators (dual-ring works on both dark and light surfaces)
  if (visual.focusIndicators || keyboard.enhancedFocus) {
    rules.push(`
      :is(a, button, input, textarea, select, summary, [tabindex], [role="button"], [role="link"], [role="tab"], [role="menuitem"])${EXCLUDE_SELF}:focus-visible,
      [data-accessify-focus-repaired="true"]${EXCLUDE_SELF}:focus {
        outline: 3px solid #2563eb !important;
        outline-offset: 3px !important;
        box-shadow: 0 0 0 5px #ffffff, 0 0 0 8px #1d4ed8 !important;
      }
    `);
  }

  // 9. Larger cursor
  if (visual.largerCursor) {
    rules.push(`
      html, body {
        cursor: url("data:image/svg+xml,${LARGE_CURSOR_SVG}") 5 3, auto !important;
      }
      :is(a, button, [role="button"], input[type="submit"], input[type="button"], label, select)${EXCLUDE_SELF} {
        cursor: url("data:image/svg+xml,${LARGE_POINTER_SVG}") 22 22, pointer !important;
      }
    `);
  }

  // 10. Adjustable reading width (scoped to primary prose containers)
  if (visual.readingWidthCh >= 50) {
    rules.push(`
      :is(main, article, [role="main"])${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} :is(p, li, blockquote) {
        max-width: ${visual.readingWidthCh}ch !important;
      }
      :is(main, article, [role="main"])${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
        margin-left: auto !important;
        margin-right: auto !important;
      }
    `);
  }

  // 11. Background simplification
  if (visual.simplifyBackground) {
    rules.push(`
      body :is(div, section, article, main, aside, header, footer)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
        background-image: none !important;
        backdrop-filter: none !important;
      }
    `);
  }

  rules.push(...buildCognitiveCss(cognitive), ...buildMotorCss(motor));
  return rules.join('\n').trim();
}

function buildTypographyCss(visual: AccessifySettings['visual']): string[] {
  const rules: string[] = [];
  if (visual.fontSizeScale !== 100) {
    rules.push(`
      html {
        font-size: ${visual.fontSizeScale}% !important;
      }
    `);
    if (visual.fontSizeScale > 100) {
      // Enforce a 1rem floor without compounding nested em ratios (e.g. p > a or li > li)
      rules.push(`
        body :is(p, li, dd, dt, blockquote, td, th, label, a, button)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
          font-size: max(1rem, 1em);
        }
      `);
    }
  }

  if (visual.fontFamily !== 'default') {
    const stack = FONT_STACKS[visual.fontFamily];
    rules.push(`
      body, body :is(p, span, div, li, a, button, input, textarea, select, label, h1, h2, h3, h4, h5, h6, blockquote, td, th)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
        font-family: ${stack} !important;
      }
    `);
  }

  const textSpacingDecls: string[] = [];
  if (Math.abs(visual.lineHeight - 1.5) > 0.01) {
    textSpacingDecls.push(`line-height: ${visual.lineHeight.toFixed(2)} !important;`);
  }
  if (visual.letterSpacing > 0) {
    textSpacingDecls.push(`letter-spacing: ${visual.letterSpacing.toFixed(3)}em !important;`);
  }
  if (visual.wordSpacing > 0) {
    textSpacingDecls.push(`word-spacing: ${visual.wordSpacing.toFixed(3)}em !important;`);
  }
  if (textSpacingDecls.length > 0) {
    rules.push(`
      body :is(p, li, dd, dt, blockquote, article, section, div, span, a, label, h1, h2, h3, h4, h5, h6)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
        ${textSpacingDecls.join('\n        ')}
      }
    `);
  }

  // WCAG 1.4.12 paragraph spacing (up to 2.5em) & RTL-aware left/start alignment (WCAG 1.4.8)
  const proseSpacingDecls: string[] = [];
  if (visual.paragraphSpacingEm > 0) {
    proseSpacingDecls.push(`margin-bottom: ${visual.paragraphSpacingEm.toFixed(2)}em !important;`);
  }
  if (visual.forceLeftAlign) {
    proseSpacingDecls.push('text-align: start !important;');
  }
  if (proseSpacingDecls.length > 0) {
    rules.push(`
      body :is(p, li, dd, blockquote)${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
        ${proseSpacingDecls.join('\n        ')}
      }
    `);
  }
  return rules;
}

function buildCognitiveCss(cognitive: AccessifySettings['cognitive']): string[] {
  const rules: string[] = [];
  if (cognitive.reduceAnimations) {
    rules.push(`
      *, *::before, *::after {
        animation-duration: 0.001ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.001ms !important;
        scroll-behavior: auto !important;
      }
    `);
  }

  if (cognitive.reduceDistractions) {
    rules.push(`
      :is(aside, [role="complementary"], [class*="sidebar"], [class*="banner-ad"], [class*="promo"], [id*="sidebar"])${EXCLUDE_SELF}:not(main):not([role="main"]) {
        opacity: 0.25 !important;
        transition: opacity 150ms ease !important;
      }
      :is(aside, [role="complementary"], [class*="sidebar"], [class*="banner-ad"], [class*="promo"], [id*="sidebar"])${EXCLUDE_SELF}:hover,
      :is(aside, [role="complementary"], [class*="sidebar"], [class*="banner-ad"], [class*="promo"], [id*="sidebar"])${EXCLUDE_SELF}:focus-within {
        opacity: 1 !important;
      }
    `);
  }

  if (cognitive.hideDecorativeElements) {
    rules.push(`
      :is([aria-hidden="true"], [role="presentation"], [role="none"])${EXCLUDE_SELF}:not(main):not(nav):not(button):not(a):not(input):not(svg):not(path):not(button *):not(a *):not([role="button"] *):not([role="link"] *) {
        visibility: hidden !important;
      }
    `);
  }

  if (cognitive.highlightImportantContent) {
    rules.push(`
      :is(main, article, [role="main"])${EXCLUDE_SELF} :is(h1, h2, h3) {
        border-left: 4px solid #2563eb !important;
        padding-left: 0.65rem !important;
      }
      :is(main, article, [role="main"])${EXCLUDE_SELF} blockquote {
        background-color: rgba(37, 99, 235, 0.08) !important;
        border-left: 4px solid #1d4ed8 !important;
        padding: 0.75rem 1rem !important;
      }
    `);
  }

  if (cognitive.readingFocusMode) {
    rules.push(`
      :is(main, article, [role="main"])${EXCLUDE_SELF}:hover :is(p, li, blockquote) {
        opacity: 0.55 !important;
      }
      :is(main, article, [role="main"])${EXCLUDE_SELF} :is(p, li, blockquote):hover,
      :is(main, article, [role="main"])${EXCLUDE_SELF} :is(p, li, blockquote):focus-within {
        opacity: 1 !important;
        background-color: rgba(37, 99, 235, 0.06) !important;
        border-radius: 4px !important;
      }
    `);
  }

  if (cognitive.breakLongText) {
    rules.push(`
      :is(main, article, [role="main"])${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} p {
        margin-bottom: 1.4em !important;
        padding-bottom: 0.45em !important;
        border-bottom: 1px dashed rgba(100, 116, 139, 0.22) !important;
      }
    `);
  }

  return rules;
}

function buildMotorCss(motor: AccessifySettings['motor']): string[] {
  const rules: string[] = [];
  if (motor.largerTargets) {
    // Exempt inline links inside prose paragraphs/blockquotes per WCAG 2.2 SC 2.5.8
    rules.push(`
      :is(button, input:not([type="hidden"]), select, summary, [role="button"], [role="link"], [role="tab"])${EXCLUDE_SELF}${EXCLUDE_SENSITIVE},
      a[href]${EXCLUDE_SELF}${EXCLUDE_SENSITIVE}:not(p a):not(blockquote a):not(dd a) {
        min-height: ${motor.targetMinSize}px !important;
        min-width: ${motor.targetMinSize}px !important;
        padding: max(8px, 0.35em) max(12px, 0.6em) !important;
        box-sizing: border-box !important;
      }
    `);
  }

  if (motor.increasedSpacing) {
    rules.push(`
      :is(button, a[href], input:not([type="hidden"]), select, [role="button"])${EXCLUDE_SELF}${EXCLUDE_SENSITIVE} {
        margin: 6px !important;
      }
    `);
  }

  if (motor.clickTargetHighlight || motor.pointerAssistance) {
    rules.push(`
      :is(button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="link"])${EXCLUDE_SELF}:hover {
        outline: 3px dashed #0284c7 !important;
        outline-offset: 3px !important;
      }
    `);
  }

  return rules;
}
