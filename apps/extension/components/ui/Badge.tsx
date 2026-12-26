import React from 'react';

export interface BadgeProps {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  children: React.ReactNode;
  className?: string;
}

const TONES: Record<NonNullable<BadgeProps['tone']>, string> = {
  neutral:
    'bg-slate-100 text-slate-800 border-slate-200 dark:bg-[#182226] dark:text-[#B2C5C3] dark:border-[#253439]',
  info: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-[#102438] dark:text-[#6EB5FF] dark:border-[#295D91]',
  success:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-[#0D2B20] dark:text-[#42E6A4] dark:border-[#236E50]',
  warning:
    'bg-amber-50 text-amber-900 border-amber-300 dark:bg-[#2D210A] dark:text-[#F7C244] dark:border-[#7D5B14]',
  danger:
    'bg-red-50 text-red-800 border-red-200 dark:bg-[#341318] dark:text-[#FF6E7A] dark:border-[#8E2A37]',
};

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', children, className = '' }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className}`}
  >
    {children}
  </span>
);
