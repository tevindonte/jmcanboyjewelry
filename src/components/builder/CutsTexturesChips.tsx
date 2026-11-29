'use client';

import {
  CUTS_GROUP_LABEL,
  CUTS_GROUP_NOTE,
  CUT_TEXTURES,
  type CutTextureId,
} from '@/lib/cuts.config';

type Props = {
  value: readonly CutTextureId[];
  onChange: (next: CutTextureId[]) => void;
  /** Optional id prefix for a11y uniqueness when multiple instances exist */
  idPrefix?: string;
};

export function CutsTexturesChips({
  value,
  onChange,
  idPrefix = 'cuts',
}: Props) {
  function toggle(id: CutTextureId) {
    onChange(
      value.includes(id) ? value.filter((c) => c !== id) : [...value, id],
    );
  }

  return (
    <fieldset className="mt-4 space-y-2">
      <legend className="text-sm font-medium text-silver-bright">
        {CUTS_GROUP_LABEL}
      </legend>
      <p className="text-xs text-steel">{CUTS_GROUP_NOTE}</p>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={CUTS_GROUP_LABEL}
      >
        {CUT_TEXTURES.map((c) => {
          const selected = value.includes(c.id);
          const inputId = `${idPrefix}-${c.id}`;
          return (
            <label
              key={c.id}
              htmlFor={inputId}
              className={[
                'inline-flex min-h-11 cursor-pointer items-center rounded-md border px-3 py-2 text-sm transition-colors',
                selected
                  ? 'border-silver bg-silver/10 text-silver-bright'
                  : 'border-border text-silver hover:border-silver/60',
              ].join(' ')}
            >
              <input
                id={inputId}
                type="checkbox"
                className="sr-only"
                checked={selected}
                onChange={() => toggle(c.id)}
              />
              <span>{c.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
