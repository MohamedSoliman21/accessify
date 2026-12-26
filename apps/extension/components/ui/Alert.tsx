import React from 'react';

export interface AlertProps {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<AlertProps['tone']>, string> = {
  info: 'border-brand-200 bg-brand-50 text-brand-950 dark:border-[#1f5c59] dark:bg-[#0d2b2a] dark:text-[#ccf3ef]',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  warning:
    'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200',
  danger:
    'border-red-200 bg-red-50 text-red-950 dark:border-[#8e2a37] dark:bg-[#341318] dark:text-[#ffb4bc]',
};

export const Alert: React.FC<AlertProps> = ({ tone = 'info', title, children, className = '' }) => {
  const content = (
    <>
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="leading-relaxed">{children}</div>
    </>
  );
  const classes = `rounded-xl border p-4 text-sm ${TONE_CLASSES[tone]} ${className}`;

  if (tone === 'danger' || tone === 'warning') {
    return (
      <div role="alert" className={classes}>
        {content}
      </div>
    );
  }

  return <output className={`block ${classes}`}>{content}</output>;
};
