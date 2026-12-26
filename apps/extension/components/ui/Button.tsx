import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 border border-brand-700 dark:bg-[#30DFCF] dark:text-[#051A19] dark:border-[#30DFCF] dark:hover:bg-[#5CEAD9] shadow-sm disabled:bg-slate-300 disabled:border-slate-300 disabled:text-slate-600 dark:disabled:bg-obsidian-800 dark:disabled:border-obsidian-700 dark:disabled:text-obsidian-400',
  secondary:
    'bg-slate-800 text-white hover:bg-slate-900 border border-slate-900 dark:bg-obsidian-800 dark:text-[#F2F7F6] dark:border-obsidian-700 dark:hover:bg-obsidian-700 shadow-sm disabled:bg-slate-300 disabled:text-slate-600',
  outline:
    'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300 dark:bg-[#182226] dark:text-[#F2F7F6] dark:border-[#354950] dark:hover:bg-[#1F2C31] shadow-sm disabled:bg-slate-100 disabled:text-slate-400 dark:disabled:bg-[#12191C] dark:disabled:text-obsidian-500',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 dark:text-[#B2C5C3] dark:hover:bg-[#182226] border border-transparent disabled:text-slate-400',
  danger:
    'bg-red-700 text-white hover:bg-red-800 border border-red-800 dark:bg-[#341318] dark:text-[#FF6E7A] dark:border-[#8E2A37] dark:hover:bg-[#471A21] shadow-sm disabled:bg-red-300',
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'px-2.5 py-1.5 text-xs gap-1.5',
  md: 'px-3.5 py-2 text-sm gap-2',
  lg: 'px-4 py-2.5 text-sm gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', type = 'button', className = '', children, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});
