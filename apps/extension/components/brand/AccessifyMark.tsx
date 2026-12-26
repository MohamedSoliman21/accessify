import React from 'react';

export interface AccessifyMarkProps {
  variant?: 'light' | 'dark' | 'tile' | 'tile-teal' | 'mono';
  className?: string;
  decorative?: boolean;
  label?: string;
}

const ARCH_LEGS_PATH =
  'M27.4 23.4C28.2 21.6 30 20.5 32 20.5C34 20.5 35.8 21.6 36.6 23.4L52.6 53.5C53.5 55.3 52.2 57.5 50.2 57.5H43.4C41.9 57.5 40.6 56.6 40 55.2L32 37.6L24 55.2C23.4 56.6 22.1 57.5 20.6 57.5H13.8C11.8 57.5 10.5 55.3 11.4 53.5L27.4 23.4Z';

const EMBRACE_ARC_PATH =
  'M8.55 28.54C6.88 27.47 6.39 25.25 7.46 23.58C8.53 21.91 10.75 21.42 12.42 22.49C18.57 26.43 25.09 28.2 32 28.2C38.91 28.2 45.43 26.43 51.58 22.49C53.25 21.42 55.47 21.91 56.54 23.58C57.61 25.25 57.12 27.47 55.45 28.54C48.17 33.21 40.31 35.4 32 35.4C23.69 35.4 15.83 33.21 8.55 28.54Z';

/**
 * Accessify "Universal Access A" brand mark component.
 * Combines a human-centered universal accessibility silhouette with a geometric letter A.
 */
const TILE_PALETTES = {
  'tile-teal': { bg: '#086C68', stroke: '#065552', legs: '#FFFFFF', accent: '#9BE7E0' },
  tile: { bg: '#0E171A', stroke: '#253439', legs: '#F2F7F6', accent: '#30DFCF' },
} as const;

const MARK_PALETTES = {
  mono: { legs: 'currentColor', accent: 'currentColor' },
  dark: { legs: '#F2F7F6', accent: '#30DFCF' },
  light: { legs: '#0E171A', accent: '#086C68' },
} as const;

export const AccessifyMark: React.FC<AccessifyMarkProps> = ({
  variant = 'tile',
  className = 'h-8 w-8',
  decorative = true,
  label = 'Accessify',
}) => {
  const a11yProps = decorative
    ? { 'aria-hidden': true as const, focusable: false as const }
    : { role: 'img' as const, 'aria-label': label };

  if (variant === 'tile' || variant === 'tile-teal') {
    const palette = TILE_PALETTES[variant];
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        {...a11yProps}
      >
        <rect
          x="0.5"
          y="0.5"
          width="63"
          height="63"
          rx="14.5"
          fill={palette.bg}
          stroke={palette.stroke}
          strokeWidth="1"
        />
        <g transform="translate(9, 9) scale(0.7188)">
          <path d={ARCH_LEGS_PATH} fill={palette.legs} />
          <path d={EMBRACE_ARC_PATH} fill={palette.accent} />
          <circle cx="32" cy="11.5" r="6.2" fill={palette.accent} />
        </g>
      </svg>
    );
  }

  const palette = MARK_PALETTES[variant];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      {...a11yProps}
    >
      <path d={ARCH_LEGS_PATH} fill={palette.legs} />
      <path d={EMBRACE_ARC_PATH} fill={palette.accent} />
      <circle cx="32" cy="11.5" r="6.2" fill={palette.accent} />
    </svg>
  );
};
