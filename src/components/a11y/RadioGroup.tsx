'use client';

import {
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  isRadioNavKey,
  nextRadioIndex,
  radioFocusIndex,
  radioTabIndex,
} from '@/lib/a11y/radio-group';

export type RadioOption<T extends string> = {
  value: T;
  /** Accessible name; also used if children omitted */
  label: string;
  children?: ReactNode;
  className?: string;
};

type Props<T extends string> = {
  label: string;
  value: T | null | undefined;
  options: RadioOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  /** Extra class on each radio button; receives selected state */
  optionClassName?: (selected: boolean) => string;
};

/**
 * Custom radiogroup: arrow keys move + select; Tab into/out of group;
 * only the selected (or first if none) option is in the tab order.
 */
export function RadioGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  optionClassName,
}: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = options.findIndex((o) => o.value === value);
  const focusIndex = radioFocusIndex(selectedIndex, options.length);

  function selectAt(index: number) {
    const opt = options[index];
    if (!opt) return;
    onChange(opt.value);
    // Focus after state update on next paint
    requestAnimationFrame(() => {
      refs.current[index]?.focus();
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!isRadioNavKey(e.key)) return;
    e.preventDefault();
    const current =
      selectedIndex >= 0 ? selectedIndex : focusIndex;
    const next = nextRadioIndex(current, options.length, e.key);
    if (next == null) return;
    selectAt(next);
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={className}
      onKeyDown={onKeyDown}
    >
      {options.map((opt, i) => {
        const selected = opt.value === value;
        const base =
          optionClassName?.(selected) ??
          [
            'min-h-11 rounded-md border px-3 py-2 text-sm transition-colors',
            selected
              ? 'border-silver bg-silver/10 text-silver-bright'
              : 'border-border text-text-muted hover:border-steel',
          ].join(' ');
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={radioTabIndex(i, focusIndex)}
            aria-label={opt.label}
            className={[base, opt.className].filter(Boolean).join(' ')}
            onClick={() => selectAt(i)}
          >
            {opt.children ?? opt.label}
          </button>
        );
      })}
    </div>
  );
}
