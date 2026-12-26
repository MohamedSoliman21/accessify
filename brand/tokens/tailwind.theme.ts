import type { Config } from 'tailwindcss';

/**
 * Accessify Brand Theme Configuration for Tailwind CSS
 * Maps semantic CSS custom properties (from design-tokens.css) alongside static
 * Aperture Teal, Mineral Petrol, Threshold Amber, and Obsidian scales.
 */
export const accessifyTailwindTheme: NonNullable<Config['theme']> = {
  extend: {
    colors: {
      /* Aperture Teal — Primary Brand Scale */
      brand: {
        50: '#eafaf8',
        100: '#ccf3ef',
        200: '#9be7e0',
        300: '#5ed6cb',
        400: '#2bc6b9',
        500: '#109e96',
        600: '#086c68',
        700: '#065552',
        800: '#054442',
        900: '#073232',
        950: '#051e1e',
      },
      /* Mineral Petrol — Secondary Brand Scale */
      petrol: {
        50: '#eef5f8',
        100: '#d7e6ee',
        200: '#b3d0df',
        300: '#8cc4db',
        400: '#5399b6',
        500: '#2c6f8c',
        600: '#1f536a',
        700: '#173a4a',
        800: '#102a36',
        900: '#0a1d26',
        950: '#071820',
      },
      /* Threshold Amber — Accent Scale */
      amberbrand: {
        50: '#fdf3e2',
        100: '#fae3bd',
        200: '#f5cc85',
        300: '#f6b847',
        400: '#ec981f',
        500: '#c97208',
        600: '#9a4f00',
        700: '#7d3f00',
        800: '#5e2f00',
        900: '#422003',
        950: '#171003',
      },
      /* Obsidian / Mineral Neutral Scale */
      obsidian: {
        50: '#f6f8f7',
        100: '#edf2f0',
        200: '#d6e0dd',
        300: '#a7b8b5',
        400: '#6f8488',
        500: '#506469',
        600: '#3c5055',
        700: '#253439',
        800: '#182226',
        900: '#12191c',
        950: '#0b1012',
      },
      /* Dynamic Theme-Aware Semantic Tokens */
      ax: {
        bg: 'var(--ax-bg)',
        surface: 'var(--ax-surface)',
        'surface-subtle': 'var(--ax-surface-subtle)',
        'surface-elevated': 'var(--ax-surface-elevated)',
        'surface-hover': 'var(--ax-surface-hover)',
        primary: 'var(--ax-primary)',
        'primary-hover': 'var(--ax-primary-hover)',
        'primary-soft': 'var(--ax-primary-soft)',
        'primary-on': 'var(--ax-primary-on)',
        secondary: 'var(--ax-secondary)',
        'secondary-hover': 'var(--ax-secondary-hover)',
        'secondary-soft': 'var(--ax-secondary-soft)',
        'secondary-on': 'var(--ax-secondary-on)',
        accent: 'var(--ax-accent)',
        'accent-soft': 'var(--ax-accent-soft)',
        'accent-on': 'var(--ax-accent-on)',
        ink: 'var(--ax-text-primary)',
        'ink-secondary': 'var(--ax-text-secondary)',
        'ink-muted': 'var(--ax-text-muted)',
        border: 'var(--ax-border-subtle)',
        'border-default': 'var(--ax-border-default)',
        'border-strong': 'var(--ax-border-strong)',
        success: 'var(--ax-success)',
        'success-soft': 'var(--ax-success-soft)',
        warning: 'var(--ax-warning)',
        'warning-soft': 'var(--ax-warning-soft)',
        error: 'var(--ax-error)',
        'error-soft': 'var(--ax-error-soft)',
        info: 'var(--ax-info)',
        'info-soft': 'var(--ax-info-soft)',
        focus: 'var(--ax-focus-ring)',
      },
    },
    fontFamily: {
      display: [
        '"Plus Jakarta Sans"',
        'Inter',
        'system-ui',
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'sans-serif',
      ],
      heading: [
        '"Plus Jakarta Sans"',
        'Inter',
        'system-ui',
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'sans-serif',
      ],
      sans: [
        'Inter',
        'system-ui',
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'Roboto',
        'sans-serif',
      ],
      reading: [
        '"Atkinson Hyperlegible Next"',
        '"Atkinson Hyperlegible"',
        'Inter',
        'system-ui',
        'sans-serif',
      ],
      mono: [
        '"JetBrains Mono"',
        'ui-monospace',
        'SFMono-Regular',
        'Menlo',
        'Consolas',
        'monospace',
      ],
    },
    borderRadius: {
      'ax-sm': 'var(--ax-radius-sm)',
      'ax-md': 'var(--ax-radius-md)',
      'ax-lg': 'var(--ax-radius-lg)',
      'ax-xl': 'var(--ax-radius-xl)',
    },
    boxShadow: {
      'ax-xs': 'var(--ax-shadow-xs)',
      'ax-sm': 'var(--ax-shadow-sm)',
      'ax-md': 'var(--ax-shadow-md)',
      'ax-lg': 'var(--ax-shadow-lg)',
      'ax-focus': 'var(--ax-focus-shadow)',
    },
  },
};

const config: Partial<Config> = {
  darkMode: ['class', '[data-theme="dark"]'],
  theme: accessifyTailwindTheme,
};

export default config;
