import React from 'react';

export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ value, max = 100, label }) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <div className="w-full">
      <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
        <span>{label}</span>
        <span>{pct}%</span>
      </div>
      <progress
        aria-label={label}
        value={pct}
        max={100}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-brand-600 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand-600"
      />
    </div>
  );
};
