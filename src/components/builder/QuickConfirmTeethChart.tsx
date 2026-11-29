'use client';

import { useState } from 'react';
import type { TeethMap, ToothId } from '@/lib/pricing';
import type { QuickStyleId } from '@/lib/quick-order';

const UPPER: ToothId[] = ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'];
const LOWER: ToothId[] = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8'];

function toothAriaLabel(id: ToothId, selected: boolean): string {
  const arch = id.startsWith('U') ? 'Upper' : 'Lower';
  const num = id.slice(1);
  if (selected) {
    return `${arch} tooth ${num}, selected, press to remove`;
  }
  return `${arch} tooth ${num}, not selected, press to add`;
}

function ToothToggle({
  id,
  selected,
  onToggle,
}: {
  id: ToothId;
  selected: boolean;
  onToggle: (id: ToothId) => void;
}) {
  const num = id.slice(1);
  return (
    <button
      type="button"
      onClick={() => onToggle(id)}
      aria-pressed={selected}
      aria-label={toothAriaLabel(id, selected)}
      className={[
        'flex h-12 w-full min-h-12 min-w-11 flex-col items-center justify-center rounded-md border-2 text-sm font-semibold transition-colors',
        selected
          ? 'border-silver-bright bg-silver/25 text-silver-bright'
          : 'border-steel/40 bg-bg-soft text-steel hover:border-silver/50',
      ].join(' ')}
    >
      <span aria-hidden>{num}</span>
    </button>
  );
}

function ArchRow({
  ids,
  label,
  teeth,
  onToggle,
}: {
  ids: ToothId[];
  label: string;
  teeth: TeethMap;
  onToggle: (id: ToothId) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-center text-xs font-semibold tracking-[0.14em] text-steel uppercase">
        {label}
      </p>
      <div className="grid grid-cols-8 gap-1.5" role="group" aria-label={label}>
        {ids.map((id) => {
          const style = teeth[id];
          const selected = Boolean(style && style !== 'none');
          return (
            <ToothToggle
              key={id}
              id={id}
              selected={selected}
              onToggle={onToggle}
            />
          );
        })}
      </div>
    </div>
  );
}

type Props = {
  teeth: TeethMap;
  showTop: boolean;
  showBottom: boolean;
  onToggle: (id: ToothId) => void;
  /** Kept for callers that pass current style; toggles use parent handler. */
  style?: QuickStyleId;
};

export function QuickConfirmTeethChart({
  teeth,
  showTop,
  showBottom,
  onToggle,
}: Props) {
  const both = showTop && showBottom;
  const [tab, setTab] = useState<'top' | 'bottom'>(showTop ? 'top' : 'bottom');

  return (
    <div className="space-y-4 rounded-md border border-border bg-bg-elevated/30 p-3 sm:p-4">
      <p className="text-sm text-text-muted">
        Confirm your teeth — tap to add or remove. Price updates live.
      </p>
      {both && (
        <div
          className="flex gap-2"
          role="tablist"
          aria-label="Arch"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'top'}
            onClick={() => setTab('top')}
            className={[
              'min-h-11 flex-1 rounded-md border px-3 text-sm font-medium',
              tab === 'top'
                ? 'border-silver bg-silver/15 text-silver-bright'
                : 'border-border text-steel hover:border-silver/50',
            ].join(' ')}
          >
            Upper
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bottom'}
            onClick={() => setTab('bottom')}
            className={[
              'min-h-11 flex-1 rounded-md border px-3 text-sm font-medium',
              tab === 'bottom'
                ? 'border-silver bg-silver/15 text-silver-bright'
                : 'border-border text-steel hover:border-silver/50',
            ].join(' ')}
          >
            Lower
          </button>
        </div>
      )}
      {(!both && showTop) || (both && tab === 'top') ? (
        <ArchRow ids={UPPER} label="Upper" teeth={teeth} onToggle={onToggle} />
      ) : null}
      {(!both && showBottom) || (both && tab === 'bottom') ? (
        <ArchRow ids={LOWER} label="Lower" teeth={teeth} onToggle={onToggle} />
      ) : null}
      {both && (
        <p className="text-center text-xs text-steel">
          Switch tabs to check the other arch.
        </p>
      )}
    </div>
  );
}
