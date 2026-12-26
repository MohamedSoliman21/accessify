import React, { useRef } from 'react';

export interface TabItem {
  id: string;
  label: string;
}

export interface TabsProps {
  items: readonly TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}

export const Tabs: React.FC<TabsProps> = ({ items, activeId, onChange, ariaLabel }) => {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectAndFocus = (nextIndex: number): void => {
    const next = items[nextIndex];
    if (!next) return;
    onChange(next.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectAndFocus((index + 1) % items.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectAndFocus((index - 1 + items.length) % items.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectAndFocus(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectAndFocus(items.length - 1);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-[#253439] dark:bg-[#182226]"
    >
      {items.map((item, idx) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              selected
                ? 'bg-white text-brand-700 shadow-sm dark:bg-[#12191C] dark:text-[#30DFCF]'
                : 'text-slate-700 hover:bg-slate-200/70 dark:text-[#B2C5C3] dark:hover:bg-[#233137]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
};
