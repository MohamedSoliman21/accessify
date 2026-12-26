import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  label: string;
  description?: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  compact?: boolean;
}

function getOptionStateClass(isActive: boolean, isSelected: boolean): string {
  if (isActive) return 'bg-brand-50 text-brand-900 dark:bg-[#0D2B2A] dark:text-[#30DFCF]';
  if (isSelected) return 'bg-slate-50 text-slate-900 dark:bg-[#182226] dark:text-[#F2F7F6]';
  return 'text-slate-700 hover:bg-slate-50 dark:text-[#B2C5C3] dark:hover:bg-[#182226]';
}

export const Select: React.FC<SelectProps> = ({
  label,
  description,
  value,
  options,
  onChange,
  disabled = false,
  compact = false,
}) => {
  const id = useId();
  const labelId = useId();
  const descId = useId();
  const listboxId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !listRef.current) return;
    const activeEl = listRef.current.children[activeIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  const openDropdown = (initialIndex?: number) => {
    if (disabled || options.length === 0) return;
    const fallback = Math.max(selectedIndex, 0);
    setActiveIndex(initialIndex ?? fallback);
    setIsOpen(true);
  };

  const selectOption = (opt: SelectOption) => {
    onChange(opt.value);
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  const moveActiveIndex = (delta: 1 | -1) => {
    setActiveIndex((prev) => (prev + delta + options.length) % options.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || options.length === 0) return;

    const keyActions: Record<string, () => void> = {
      Enter: () => {
        e.preventDefault();
        if (isOpen && options[activeIndex]) {
          selectOption(options[activeIndex]);
        } else {
          openDropdown();
        }
      },
      ' ': () => keyActions.Enter?.(),
      ArrowDown: () => {
        e.preventDefault();
        if (isOpen) moveActiveIndex(1);
        else openDropdown();
      },
      ArrowUp: () => {
        e.preventDefault();
        if (isOpen) moveActiveIndex(-1);
        else openDropdown(options.length - 1);
      },
      Home: () => {
        if (!isOpen) return;
        e.preventDefault();
        setActiveIndex(0);
      },
      End: () => {
        if (!isOpen) return;
        e.preventDefault();
        setActiveIndex(options.length - 1);
      },
      Escape: () => {
        if (!isOpen) return;
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      },
      Tab: () => {
        if (isOpen) setIsOpen(false);
      },
    };

    keyActions[e.key]?.();
  };

  return (
    <div ref={containerRef} className={compact ? 'py-1.5' : 'py-2.5'}>
      <label
        id={labelId}
        htmlFor={id}
        className={`block font-medium text-slate-900 dark:text-[#F2F7F6] ${compact ? 'text-xs' : 'text-sm'}`}
      >
        {label}
      </label>
      {description && (
        <p id={descId} className="mt-0.5 text-xs text-slate-600 dark:text-[#B2C5C3]">
          {description}
        </p>
      )}
      <div className="relative mt-1.5">
        <button
          ref={buttonRef}
          id={id}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-labelledby={labelId}
          aria-describedby={description ? descId : undefined}
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
          }
          disabled={disabled}
          onClick={() => (isOpen ? setIsOpen(false) : openDropdown())}
          onKeyDown={handleKeyDown}
          className={`flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white text-start text-slate-900 shadow-sm transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-[#354950] dark:bg-[#182226] dark:text-[#F2F7F6] dark:focus:border-[#30DFCF] dark:focus:ring-[#30DFCF] dark:disabled:bg-[#12191C] dark:disabled:text-obsidian-500 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
          }`}
        >
          <span className="truncate">{selectedOption ? selectedOption.label : ''}</span>
          <ChevronDown
            aria-hidden="true"
            className={`shrink-0 text-slate-500 dark:text-[#30DFCF] transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            } ${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'}`}
          />
        </button>

        {isOpen && (
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={labelId}
            className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg focus:outline-none dark:border-[#354950] dark:bg-[#12191C]"
          >
            {options.map((opt, index) => {
              const isSelected = opt.value === value;
              const isActive = index === activeIndex;
              return (
                <li key={opt.value} role="none">
                  <button
                    type="button"
                    id={`${listboxId}-opt-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={-1}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                    }}
                    onClick={() => selectOption(opt)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 text-start select-none ${
                      compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
                    } ${getOptionStateClass(isActive, isSelected)}`}
                  >
                    <span className={`truncate ${isSelected ? 'font-medium' : 'font-normal'}`}>
                      {opt.label}
                    </span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className={`shrink-0 text-brand-600 dark:text-[#30DFCF] ${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'}`}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
