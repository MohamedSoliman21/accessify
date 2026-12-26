import React, { useId } from 'react';

export interface SliderProps {
  label: string;
  description?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  formatValue?: (val: number) => string;
  onChange: (val: number) => void;
  disabled?: boolean;
  compact?: boolean;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  description,
  value,
  min,
  max,
  step,
  formatValue = String,
  onChange,
  disabled = false,
  compact = false,
}) => {
  const inputId = useId();
  const descId = useId();

  return (
    <div className={compact ? 'py-1.5' : 'py-2.5'}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className={`font-medium text-slate-900 dark:text-[#F2F7F6] ${compact ? 'text-xs' : 'text-sm'}`}
        >
          {label}
        </label>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:bg-[#182226] dark:text-[#30DFCF]">
          {formatValue(value)}
        </span>
      </div>
      {description && (
        <p id={descId} className="mb-2 text-xs text-slate-600 dark:text-[#B2C5C3]">
          {description}
        </p>
      )}
      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={formatValue(value)}
        aria-describedby={description ? descId : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-brand-600 dark:bg-[#253439] dark:accent-[#30DFCF] disabled:cursor-not-allowed disabled:opacity-50"
      />
      <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-[#89A1A0]">
        <span>{formatValue(min)}</span>
        <span>{formatValue(max)}</span>
      </div>
    </div>
  );
};
