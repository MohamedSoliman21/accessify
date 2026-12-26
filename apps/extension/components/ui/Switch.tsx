import React, { useId } from 'react';

export interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}

export const Switch: React.FC<SwitchProps> = ({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  compact = false,
}) => {
  const labelId = useId();
  const descId = useId();

  return (
    <div className={`flex items-start justify-between gap-4 ${compact ? 'py-1.5' : 'py-2.5'}`}>
      <div className="min-w-0 flex-1">
        <span
          id={labelId}
          className={`block font-medium text-slate-900 dark:text-[#F2F7F6] ${compact ? 'text-xs' : 'text-sm'}`}
        >
          {label}
        </span>
        {description && (
          <span
            id={descId}
            className={`mt-0.5 block text-slate-600 dark:text-[#B2C5C3] ${compact ? 'text-[11px]' : 'text-xs'}`}
          >
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? 'bg-brand-600 dark:bg-[#30DFCF]' : 'bg-slate-300 dark:bg-[#354950]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-sm ring-0 transition-transform ${
            checked
              ? 'translate-x-5 rtl:-translate-x-5 bg-white dark:bg-[#051A19]'
              : 'translate-x-0 bg-white'
          }`}
        />
      </button>
    </div>
  );
};
