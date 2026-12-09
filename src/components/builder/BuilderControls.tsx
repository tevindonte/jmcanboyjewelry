'use client';

import { useEffect, useState } from 'react';
import { useBuilderStore, type GrillPreset } from '@/store/builder-store';
import type { ArchChoice, MetalId, ToothStyle } from '@/lib/pricing.config';
import { pricing, isQuoteOnlyMetal } from '@/lib/pricing.config';
import {
  calculateEstimate,
  formatCents,
  formatUsd,
  metalStyleNeedsQuote,
  type PreciousSpecs,
  isPricedStyle,
  teethToPassMinimum,
  toothIdsForArch,
  type ToothId,
} from '@/lib/pricing';
import type { OrderTier } from '@/lib/pricing.config';
import { formatBallparkRange } from '@/lib/custom-request';
import { CUTS_QUOTE_NOTE } from '@/lib/cuts.config';
import { RadioGroup } from '@/components/a11y/RadioGroup';
import { CutsTexturesChips } from './CutsTexturesChips';
import { CustomRequestPanel } from './CustomRequestPanel';

const METAL_CARDS: { id: MetalId; label: string; hint: string }[] = [
  { id: 'silver', label: 'Silver', hint: 'Sterling · order now' },
  { id: 'gold', label: 'Gold', hint: 'Order now · not dental' },
  { id: 'platinum', label: 'Platinum', hint: 'Order now' },
  {
    id: 'plating',
    label: 'Gold plating',
    hint: `Silver price + $${pricing.finishAddOnUsd.gold_plated} · adds a few days`,
  },
];

const ARCHES: { id: ArchChoice; label: string }[] = [
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'both', label: 'Both' },
];

const STYLE_CARDS: {
  id: Exclude<ToothStyle, 'none'>;
  label: string;
  hint: string;
}[] = [
  { id: 'plain', label: 'Plain', hint: 'Full cap' },
  { id: 'window', label: 'Window', hint: 'Open face' },
  { id: 'deepcut', label: 'Deep cut', hint: 'Low cut' },
];

const PRESETS: { id: GrillPreset; label: string; detail: string }[] = [
  { id: 'top4', label: 'Top 4', detail: 'U3–U6 plain' },
  { id: 'top6', label: 'Top 6', detail: 'U2–U7 plain' },
  { id: 'bottom6', label: 'Bottom 6', detail: 'L2–L7 plain' },
  { id: 'topBottom6', label: 'Top + Bottom 6', detail: '12 teeth plain' },
];

const STYLE_LABEL: Record<ToothStyle, string> = {
  none: 'None',
  plain: 'Plain',
  window: 'Window',
  deepcut: 'Deep cut',
};

function StyleIcon({ style }: { style: Exclude<ToothStyle, 'none'> }) {
  if (style === 'plain') {
    return (
      <svg viewBox="0 0 32 36" className="h-8 w-7" aria-hidden>
        <path
          d="M8 30 Q6 18 8 10 Q16 4 24 10 Q26 18 24 30 Z"
          fill="currentColor"
          className="text-silver/80"
        />
      </svg>
    );
  }
  if (style === 'window') {
    return (
      <svg viewBox="0 0 32 36" className="h-8 w-7" aria-hidden>
        <path
          d="M8 30 Q6 18 8 10 Q16 4 24 10 Q26 18 24 30 Z"
          fill="currentColor"
          className="text-silver/80"
        />
        <ellipse cx="16" cy="16" rx="5" ry="6" className="fill-bg" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 36" className="h-8 w-7" aria-hidden>
      <path
        d="M8 30 Q6 18 8 10 Q16 4 24 10 Q26 18 24 22 L22 30 Z"
        fill="currentColor"
        className="text-silver/80"
      />
      <path d="M10 28 Q16 22 22 28" fill="none" stroke="currentColor" strokeWidth="1.2" className="text-bg" />
    </svg>
  );
}

export function BuilderControls({
  tier,
  appliedSpot,
  preciousSpecs,
}: {
  tier: OrderTier;
  foundingLabel?: string;
  appliedSpot: number;
  preciousSpecs?: PreciousSpecs;
}) {
  const arch = useBuilderStore((s) => s.arch);
  const metal = useBuilderStore((s) => s.metal);
  const goldKarat = useBuilderStore((s) => s.goldKarat);
  const silverFinish = useBuilderStore((s) => s.silverFinish);
  const teeth = useBuilderStore((s) => s.teeth);
  const selected = useBuilderStore((s) => s.selected);
  const pendingStyle = useBuilderStore((s) => s.pendingStyle);
  const customRequest = useBuilderStore((s) => s.customRequest);
  const cuts = useBuilderStore((s) => s.cuts);
  const setArch = useBuilderStore((s) => s.setArch);
  const setMetal = useBuilderStore((s) => s.setMetal);
  const setGoldKarat = useBuilderStore((s) => s.setGoldKarat);
  const setCuts = useBuilderStore((s) => s.setCuts);
  const chooseStyle = useBuilderStore((s) => s.chooseStyle);
  const removeTooth = useBuilderStore((s) => s.removeTooth);
  const clearStyles = useBuilderStore((s) => s.clearStyles);
  const applyPreset = useBuilderStore((s) => s.applyPreset);

  const [ballpark, setBallpark] = useState<{ low: number; high: number } | null>(
    null,
  );

  // Grill only. Checkout adds the kit fee when we provide materials.
  const estimate = calculateEstimate({
    arch,
    teeth,
    fulfillment: 'dentist_scan',
    tier,
    appliedSpot,
    metal,
    karat: goldKarat,
    finish: metal === 'silver' ? silverFinish : null,
    hasCuts: cuts.length > 0,
    preciousSpecs,
  });

  const activeId = selected.length === 1 ? selected[0] : null;
  const activeStyle = activeId ? (teeth[activeId] ?? 'none') : null;
  const pricedCount = estimate.selectedToothCount;
  const empty = pricedCount === 0;
  const hasCuts = cuts.length > 0;
  const quoteOnly =
    customRequest ||
    isQuoteOnlyMetal(metal) ||
    metalStyleNeedsQuote({ metal, teeth, hasCuts: cuts.length > 0 });
  const showSilverBaseWithCuts = false;
  const ballparkEligible = false;

  useEffect(() => {
    if (!ballparkEligible) {
      setBallpark(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch('/api/estimate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              metal,
              teeth,
              goldKarat: metal === 'gold' ? goldKarat : 10,
            }),
          });
          const data = (await res.json()) as {
            low: number | null;
            high: number | null;
          };
          if (cancelled) return;
          if (
            typeof data.low === 'number' &&
            typeof data.high === 'number' &&
            data.low > 0 &&
            data.high > 0
          ) {
            setBallpark({ low: data.low, high: data.high });
          } else {
            setBallpark(null);
          }
        } catch {
          if (!cancelled) setBallpark(null);
        }
      })();
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ballparkEligible, metal, goldKarat, teeth]);

  const moreTeeth = teethToPassMinimum(estimate);
  const minLabel = formatUsd(pricing.minimumOrder);

  const summary = toothIdsForArch(arch)
    .filter((id) => {
      const st = teeth[id] ?? 'none';
      return isPricedStyle(st);
    })
    .map((id) => {
      const style = teeth[id] as Exclude<ToothStyle, 'none'>;
      return { id, style };
    });

  return (
    <div className="space-y-6">
      {empty && selected.length === 0 && !pendingStyle && (
        <p className="rounded-md border border-border/60 bg-bg-elevated/80 px-4 py-3 text-sm text-silver">
          Tap a tooth to start
        </p>
      )}

      {pendingStyle && selected.length === 0 && (
        <p className="rounded-md border border-silver/30 bg-silver/5 px-4 py-3 text-sm text-silver-bright">
          Tap a tooth to apply <span className="font-medium">{STYLE_LABEL[pendingStyle]}</span>
        </p>
      )}

      <fieldset>
        <legend className="mb-2 text-xs font-medium tracking-wide text-text-muted uppercase">
          Arch
        </legend>
        <RadioGroup
          label="Arch"
          value={arch}
          onChange={setArch}
          className="flex gap-2"
          optionClassName={(selected) =>
            [
              'min-h-11 flex-1 rounded-md border px-3 py-2 text-sm transition-colors',
              selected
                ? 'border-silver bg-silver/10 text-silver-bright'
                : 'border-border text-text-muted hover:border-steel',
            ].join(' ')
          }
          options={ARCHES.map((a) => ({ value: a.id, label: a.label }))}
        />
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-xs font-medium tracking-wide text-text-muted uppercase">
          Metal
        </legend>
        <RadioGroup
          label="Metal"
          value={metal}
          onChange={setMetal}
          className="grid grid-cols-2 gap-2"
          optionClassName={(selected) =>
            [
              'flex min-h-11 flex-col items-start gap-0.5 rounded-md border px-2.5 py-2.5 text-left transition-colors',
              selected
                ? 'border-silver bg-silver/10 text-silver-bright'
                : 'border-border text-silver hover:border-silver/60 hover:bg-bg-elevated',
            ].join(' ')
          }
          options={METAL_CARDS.map((m) => ({
            value: m.id,
            label: m.label,
            children: (
              <>
                <span className="text-sm font-medium">{m.label}</span>
                <span className="text-[10px] leading-snug text-steel">{m.hint}</span>
              </>
            ),
          }))}
        />
        <p className="mt-2 text-xs text-steel">
          Removable jewelry only. Not dental gold, not permanent. Stones (diamond, CZ,
          moissanite, etc.) upon request.
        </p>
        {metal === 'gold' && (
          <RadioGroup
            label="Gold karat"
            value={String(goldKarat) as '10' | '14' | '18' | '22'}
            onChange={(k) => setGoldKarat(Number(k) as 10 | 14 | 18 | 22)}
            className="mt-3 flex gap-2"
            optionClassName={(selected) =>
              [
                'min-h-11 flex-1 rounded-md border px-3 py-2 text-sm transition-colors',
                selected
                  ? 'border-silver bg-silver/10 text-silver-bright'
                  : 'border-border text-text-muted hover:border-steel',
              ].join(' ')
            }
            options={[
              { value: '10' as const, label: '10k' },
              { value: '14' as const, label: '14k' },
              { value: '18' as const, label: '18k' },
              { value: '22' as const, label: '22k' },
            ]}
          />
        )}
      </fieldset>

      {/* Per-tooth style panel */}
      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-xs font-medium tracking-wide text-text-muted uppercase">
            {activeId ? `Tooth ${activeId}` : 'Style'}
          </h2>
          {activeId && activeStyle && activeStyle !== 'none' && (
            <button
              type="button"
              onClick={() => removeTooth(activeId)}
              className="min-h-11 px-2 text-xs text-steel hover:text-silver"
            >
              Remove
            </button>
          )}
        </div>
        <RadioGroup
          label={activeId ? `Style for tooth ${activeId}` : 'Style'}
          value={
            activeId && activeStyle && activeStyle !== 'none'
              ? activeStyle
              : pendingStyle && pendingStyle !== 'none'
                ? pendingStyle
                : null
          }
          onChange={(style) => chooseStyle(style)}
          className="grid grid-cols-3 gap-2"
          optionClassName={(selected) =>
            [
              'flex flex-col items-center gap-1 rounded-md border px-2 py-3 text-center transition-colors',
              selected
                ? 'border-silver bg-silver/10 text-silver-bright'
                : 'border-border text-silver hover:border-silver/60 hover:bg-bg-elevated',
            ].join(' ')
          }
          options={STYLE_CARDS.map((s) => {
            const priceNote =
              s.id === 'window'
                ? 'Same as plain'
                : s.id === 'deepcut'
                  ? metal === 'gold' || metal === 'platinum'
                    ? 'Priced with the set'
                    : `+$${pricing.deepCutPerToothUsd}/tooth, max +$${pricing.deepCutCapUsd}`
                  : 'By set size';
            return {
              value: s.id,
              label: s.label,
              children: (
                <>
                  <StyleIcon style={s.id} />
                  <span className="text-sm font-medium">{s.label}</span>
                  <span className="text-[10px] text-steel">{s.hint}</span>
                  <span className="text-xs text-silver-bright">
                    {quoteOnly ? 'Quote' : priceNote}
                  </span>
                </>
              ),
            };
          })}
        />
        {!activeId && !pendingStyle && (
          <p className="mt-2 text-xs text-steel">
            Select a tooth, or tap a style then tap a tooth.
          </p>
        )}
        <CutsTexturesChips
          value={cuts}
          onChange={setCuts}
          idPrefix="builder-cuts"
        />
      </section>

      <CustomRequestPanel />

      {/* Presets */}
      <section>
        <h2 className="mb-2 text-xs font-medium tracking-wide text-text-muted uppercase">
          Quick presets
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="rounded-md border border-border bg-bg-elevated/50 px-3 py-3 text-left transition-colors hover:border-silver/50 hover:bg-bg-elevated"
            >
              <span className="block text-sm font-medium text-silver-bright">{p.label}</span>
              <span className="mt-0.5 block text-[11px] text-steel">{p.detail}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={clearStyles}
          className="min-h-11 rounded-md border border-border px-3 py-2 text-xs text-text-muted hover:text-silver"
        >
          Clear all
        </button>
      </div>

      {/* Summary list */}
      {summary.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs font-medium tracking-wide text-text-muted uppercase">
            Selected
          </h2>
          <ul className="divide-y divide-border/60 rounded-md border border-border/60">
            {summary.map((row) => (
              <SummaryRow
                key={row.id}
                id={row.id}
                style={row.style}
                onRemove={() => removeTooth(row.id)}
              />
            ))}
          </ul>
        </section>
      )}

      {/* Estimate */}
      <div
        className="rounded-md border border-border bg-bg-elevated px-4 py-3"
        aria-live="polite"
        aria-atomic="true"
      >
        {(!quoteOnly || showSilverBaseWithCuts) && (
          <p className="mb-3 text-xs text-steel">
            Price follows how many teeth you pick. Window matches plain. Deep cut adds $
            {pricing.deepCutPerToothUsd} a tooth, up to ${pricing.deepCutCapUsd}.
          </p>
        )}

        <p className="mb-2 text-sm text-text-muted" id="builder-estimate-label">
          Estimate
        </p>

        {showSilverBaseWithCuts ? (
          <>
            <p className="font-display text-xl text-silver-bright">
              {formatCents(estimate.totalCents ?? 0)}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-steel">
              Silver base above · {CUTS_QUOTE_NOTE}. Save &amp; request quote. No online
              checkout for cuts.
            </p>
          </>
        ) : quoteOnly ? (
          <>
            {estimate.ballparkUsd != null ? (
              <>
                <p className="font-display text-xl text-silver-bright">
                  Ballpark {formatUsd(estimate.ballparkUsd)}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-steel">
                  Estimate only. Save and request a quote. We email the final price.
                  Average-size teeth. Not dental gold, not permanent.
                </p>
              </>
            ) : metal === 'plating' || customRequest ? (
              <>
                <p className="font-display text-xl text-silver-bright">Upon request</p>
                <p className="mt-2 text-sm leading-relaxed text-steel">
                  {customRequest
                    ? 'Custom request. Save your notes and we will email a price.'
                    : 'Stones are upon request. Save your design and we will email a price.'}
                </p>
              </>
            ) : ballparkEligible && ballpark ? (
              <>
                <p className="font-display text-xl text-silver-bright">
                  Ballpark: {formatBallparkRange(ballpark.low, ballpark.high)}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-steel">
                  Estimate only. Your final price is emailed to you and depends on the
                  weight and the gold price that day.
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-xl text-silver-bright">Quoted per order</p>
                <p className="mt-2 text-sm leading-relaxed text-steel">
                  {`${pricing.metals[metal].shortLabel} is quoted per order. Save your design and we will email a price.`}
                </p>
              </>
            )}
          </>
        ) : empty ? (
          <>
            <p className="font-display text-xl text-silver-bright">{formatCents(0)}</p>
            <p className="mt-1 text-xs text-steel-dim">
              Add teeth to see your total. Min order {minLabel}
              .
            </p>
          </>
        ) : (
          <>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-steel">
                  Subtotal ({pricedCount} {pricedCount === 1 ? 'tooth' : 'teeth'})
                </dt>
                <dd className="text-silver">
                  {formatCents(estimate.regularToothSubtotalCents)}
                </dd>
              </div>
              {estimate.foundingDiscountCents != null &&
                estimate.foundingDiscountCents > 0 && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-steel">
                      Discount ({pricing.founding.discountPercent}%)
                    </dt>
                    <dd className="text-silver">
                      −{formatCents(estimate.foundingDiscountCents)}
                    </dd>
                  </div>
                )}
              {estimate.minimumApplied && (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-steel">After discount</dt>
                    <dd className="text-silver">
                      {formatCents(estimate.preMinimumCents)}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border/50 bg-bg-soft/40 px-2.5 py-2 text-xs leading-snug text-steel">
                    Minimum order {minLabel}. Total raised from{' '}
                    {formatCents(estimate.preMinimumCents)} to meet the floor.
                  </div>
                </>
              )}
              <div className="flex items-baseline justify-between gap-4 border-t border-border/50 pt-2">
                <dt className="text-text-muted">Total</dt>
                <dd className="font-display text-xl text-silver-bright">
                  {formatCents(estimate.totalCents ?? 0)}
                </dd>
              </div>
            </dl>

            {estimate.minimumApplied && moreTeeth > 0 && (
              <p className="mt-2 text-xs text-steel">
                Add {moreTeeth} more {moreTeeth === 1 ? 'tooth' : 'teeth'} to go past the
                minimum
              </p>
            )}

            <p className="mt-2 text-xs text-steel-dim">
              Deposit {formatCents(estimate.depositCents)}
            </p>
            {(metal === 'gold' || metal === 'platinum') && (
              <p className="mt-2 text-xs leading-relaxed text-steel">
                Average-size teeth. If your scan is much heavier, we tell you before we cast.
                White, yellow, and rose are the same price.
              </p>
            )}
            {(metal === 'plating' || (metal === 'silver' && silverFinish === 'gold_plated')) && (
              <p className="mt-2 text-xs leading-relaxed text-steel">
                Gold plating adds a few days. Touch-ups later are about $20.
              </p>
            )}
          </>
        )}
      </div>

      <p className="text-xs leading-relaxed text-steel">
        Style preview only. Fit comes from your mold.
      </p>
    </div>
  );
}

function SummaryRow({
  id,
  style,
  onRemove,
}: {
  id: ToothId;
  style: Exclude<ToothStyle, 'none'>;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
      <span className="text-silver-bright">
        {id}{' '}
        <span className="text-steel">· {STYLE_LABEL[style]}</span>
      </span>
      <span className="flex items-center gap-3">
        <button
          type="button"
          onClick={onRemove}
          className="min-h-11 min-w-11 px-2 text-xs text-steel hover:text-silver"
          aria-label={`Remove ${id}`}
        >
          Remove
        </button>
      </span>
    </li>
  );
}
