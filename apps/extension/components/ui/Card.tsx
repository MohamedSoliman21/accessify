import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ className = '', children, ...rest }) => (
  <div
    className={`rounded-xl border border-slate-200 bg-white shadow-sm dark:border-[#253439] dark:bg-[#12191C] ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<CardProps> = ({ className = '', children, ...rest }) => (
  <div
    className={`border-b border-slate-100 px-5 py-4 dark:border-[#223035] ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <h2 className={`text-base font-semibold text-slate-900 dark:text-[#F2F7F6] ${className}`} {...rest}>
    {children}
  </h2>
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <p className={`mt-1 text-sm text-slate-600 dark:text-[#B2C5C3] ${className}`} {...rest}>
    {children}
  </p>
);

export const CardContent: React.FC<CardProps> = ({ className = '', children, ...rest }) => (
  <div className={`p-5 ${className}`} {...rest}>
    {children}
  </div>
);
