'use client';

import { useEffect, useMemo, useState } from 'react';
import { RadioGroup } from '@/components/a11y/RadioGroup';
import { SaveDesignPanel } from '@/components/builder/SaveDesignPanel';
import { useBuilderStore } from '@/store/builder-store';
import { formatBallparkRange } from '@/lib/custom-request';
import { formatCents } from '@/lib/pricing';
import { isQuoteOnlyMetal, pricing } from '@/lib/pricing.config';
import type { MetalId, OrderTier } from '@/lib/pricing.config';
import { siteConfig, type SiteMode } from '@/lib/site.config';
import {
  QUICK_SETS,
  QUICK_STYLES,
  buildQuickTeeth,
  estimateQuickOrder,
  getQuickSet,
  matchQuickSet,
  matchQuickStyle,
  parseQuickDeepLink,
  quickSetAriaLabel,
  type QuickGoldKarat,
  type QuickSetId,
  type QuickStyleId,
} from '@/lib/quick-order';

type Props = {
  siteMode: SiteMode;
  tier: OrderTier;
  appliedSpot: number;
  deepLink?: {
    preset?: string | null;
    style?: string | null;
    metal?: string | null;
  };
  onCustomize: () => void;
};

function SetIcon({ count }: { count: number }) {
  const cols = count <= 8 ? count : Math.ceil(count / 2);
  const rows = count <= 8 ? 1 : 2;
  return (
    <svg
      viewBox={`0 0 ${cols * 10 + 4} ${rows * 14 + 4}`}
      className="h-8 w-auto text-silver"
      aria-hidden
    >
      {Array.from({ length: count }, (_, i) => {
        const row = count <= 8 ? 0 : Math.floor(i / cols);
        const col = count <= 8 ? i : i % cols;
        return (
          <rect
            key={i}
            x={2 + col * 10}
            y={2 + row * 14}
            width="8"
            height="12"
            rx="1.5"
            fill="currentColor"
            opacity={0.85}
          />
        );
      })}
    </svg>
  );
}

function syncStore(opts: {
  setId: QuickSetId;
  style: QuickStyleId;
  metal: MetalId;
  goldKarat: QuickGoldKarat;
}) {
  const def = getQuickSet(opts.setId);
  const teeth = buildQuickTeeth(opts.setId, opts.style);
  useBuilderStore.getState().loadDesign(def.arch, teeth, opts.metal, opts.goldKarat);
}

export function QuickOrderFlow({
  siteMode,
  tier,
  appliedSpot,
  deepLink,
  onCustomize,
}: Props) {
  const parsed = useMemo(
    () =>
      parseQuickDeepLink({
        preset: deepLink?.preset,
        style: deepLink?.style,
        metal: deepLink?.metal,
      }),
    [deepLink?.preset, deepLink?.style, deepLink?.metal],
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4>(parsed.step);
  const [setId, setSetId] = useState<QuickSetId | null>(parsed.setId);
  const [style, setStyle] = useState<QuickStyleId | null>(parsed.style);
  const [metal, setMetal] = useState<MetalId | null>(parsed.metal);
  const [goldKarat, setGoldKarat] = useState<QuickGoldKarat>(parsed.goldKarat);
  const [ballpark, setBallpark] = useState<{ low: number; high: number } | null>(
    null,
  );

  // Apply deep link + keep store in sync when choices complete
  useEffect(() => {
    if (!setId || !style || !metal) return;
    syncStore({ setId, style, metal, goldKarat });
  }, [setId, style, metal, goldKarat]);

  const estimate =
    setId && style && metal
      ? estimateQuickOrder({
          setId,
          style,
          metal,
          tier,
          appliedSpot,
        })
      : null;

  useEffect(() => {
    if (!setId || !style || !metal || !isQuoteOnlyMetal(metal) || metal === 'plating') {
      setBallpark(null);
      return;
    }
    let cancelled = false;
    const teeth = buildQuickTeeth(setId, style);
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
          if (typeof data.low === 'number' && typeof data.high === 'number') {
            setBallpark({ low: data.low, high: data.high });
          } else setBallpark(null);
        } catch {
          if (!cancelled) setBallpark(null);
        }
      })();
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [setId, style, metal, goldKarat]);

  function customize() {
    if (setId && style && metal) {
      syncStore({ setId, style, metal, goldKarat });
    } else if (setId && style) {
      syncStore({ setId, style, metal: metal ?? 'silver', goldKarat });
    } else if (setId) {
      syncStore({
        setId,
        style: style ?? 'plain',
        metal: metal ?? 'silver',
        goldKarat,
      });
    }
    onCustomize();
  }

  // Re-read builder store into quick choices when returning from customize
  useEffect(() => {
    function onBack() {
      const s = useBuilderStore.getState();
      const matchedSet = matchQuickSet(s.teeth);
      const matchedStyle = matchQuickStyle(s.teeth);
      if (matchedSet) setSetId(matchedSet);
      if (matchedStyle) setStyle(matchedStyle);
      setMetal(s.metal);
      setGoldKarat(s.goldKarat);
      if (matchedSet && matchedStyle && s.metal) setStep(4);
      else if (matchedSet && matchedStyle) setStep(3);
      else if (matchedSet) setStep(2);
      else setStep(1);
    }
    window.addEventListener('jmcanboy:quick-order-back', onBack);
    return () => window.removeEventListener('jmcanboy:quick-order-back', onBack);
  }, []);

  const quoteOnly = metal ? isQuoteOnlyMetal(metal) : false;

  function pricePreviewLabel(): string {
    if (!metal) return '';
    if (metal === 'plating') return 'Upon request';
    if (quoteOnly) {
      if (ballpark) return `Ballpark: ${formatBallparkRange(ballpark.low, ballpark.high)}`;
      return 'Quoted per order';
    }
    if (estimate?.priced && estimate.totalCents != null) {
      return formatCents(estimate.totalCents);
    }
    return '';
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 py-8 sm:max-w-xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-silver-bright sm:text-3xl">
          Quick order
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Three picks — or open the full builder anytime.
        </p>
        <p className="mt-1 text-xs text-steel" aria-live="polite">
          Step {step} of 4
        </p>
      </div>

      {step === 1 && (
        <section aria-labelledby="quick-set-heading">
          <h2 id="quick-set-heading" className="font-display text-lg text-silver-bright">
            1. Pick a set
          </h2>
          <RadioGroup
            label="Pick a set"
            value={setId}
            onChange={(id) => {
              setSetId(id);
              setStep(2);
            }}
            className="mt-4 grid gap-3"
            optionClassName={(selected) =>
              [
                'flex min-h-14 w-full items-center gap-3 rounded-md border px-4 py-3 text-left transition-colors',
                selected
                  ? 'border-silver bg-silver/10 text-silver-bright'
                  : 'border-border text-silver hover:border-silver/60',
              ].join(' ')
            }
            options={QUICK_SETS.map((s) => {
              const preview =
                style && metal
                  ? estimateQuickOrder({
                      setId: s.id,
                      style,
                      metal,
                      tier,
                      appliedSpot,
                    })
                  : style
                    ? estimateQuickOrder({
                        setId: s.id,
                        style,
                        metal: 'silver',
                        tier,
                        appliedSpot,
                      })
                    : null;
              return {
                value: s.id,
                label: quickSetAriaLabel(s, style, metal, preview),
                children: (
                  <>
                    <SetIcon count={s.toothCount} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-base font-medium">{s.label}</span>
                      <span className="text-xs text-steel">{s.detail}</span>
                    </span>
                  </>
                ),
              };
            })}
          />
        </section>
      )}

      {step === 2 && setId && (
        <section aria-labelledby="quick-style-heading">
          <h2 id="quick-style-heading" className="font-display text-lg text-silver-bright">
            2. Pick a style
          </h2>
          <p className="mt-1 text-sm text-steel">
            Set: {getQuickSet(setId).label}
          </p>
          <RadioGroup
            label="Pick a style"
            value={style}
            onChange={(id) => {
              setStyle(id);
              setStep(3);
            }}
            className="mt-4 grid gap-3"
            optionClassName={(selected) =>
              [
                'flex min-h-14 w-full flex-col items-start gap-0.5 rounded-md border px-4 py-3 text-left transition-colors',
                selected
                  ? 'border-silver bg-silver/10 text-silver-bright'
                  : 'border-border text-silver hover:border-silver/60',
              ].join(' ')
            }
            options={QUICK_STYLES.map((s) => ({
              value: s.id,
              label: `${s.label}. ${s.description}`,
              children: (
                <>
                  <span className="text-base font-medium">{s.label}</span>
                  <span className="text-xs text-steel">{s.description}</span>
                  {!quoteOnly && metal !== 'gold' && metal !== 'platinum' && (
                    <span className="text-xs text-silver-bright">
                      {formatCents((pricing.perTooth[s.id] ?? 0) * 100)} / tooth
                    </span>
                  )}
                </>
              ),
            }))}
          />
          <button
            type="button"
            onClick={() => setStep(1)}
            className="mt-3 min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
          >
            Back to set
          </button>
        </section>
      )}

      {step === 3 && setId && style && (
        <section aria-labelledby="quick-metal-heading">
          <h2 id="quick-metal-heading" className="font-display text-lg text-silver-bright">
            3. Pick a metal
          </h2>
          <p className="mt-1 text-sm text-steel">
            {getQuickSet(setId).label} · {QUICK_STYLES.find((s) => s.id === style)?.label}
          </p>
          <RadioGroup
            label="Pick a metal"
            value={
              metal === 'gold'
                ? goldKarat === 14
                  ? 'gold14'
                  : 'gold10'
                : metal === 'silver' || metal === 'platinum' || metal === 'plating'
                  ? metal
                  : null
            }
            onChange={(id) => {
              let nextMetal: MetalId = 'silver';
              let nextKarat: QuickGoldKarat = 10;
              if (id === 'gold10') {
                nextMetal = 'gold';
                nextKarat = 10;
              } else if (id === 'gold14') {
                nextMetal = 'gold';
                nextKarat = 14;
              } else {
                nextMetal = id as MetalId;
              }
              setMetal(nextMetal);
              setGoldKarat(nextKarat);
              syncStore({
                setId,
                style,
                metal: nextMetal,
                goldKarat: nextKarat,
              });
              setStep(4);
            }}
            className="mt-4 grid gap-3"
            optionClassName={(selected) =>
              [
                'flex min-h-14 w-full flex-col items-start gap-0.5 rounded-md border px-4 py-3 text-left transition-colors',
                selected
                  ? 'border-silver bg-silver/10 text-silver-bright'
                  : 'border-border text-silver hover:border-silver/60',
              ].join(' ')
            }
            options={[
              {
                value: 'silver' as const,
                label: `Silver. ${
                  estimateQuickOrder({
                    setId,
                    style,
                    metal: 'silver',
                    tier,
                    appliedSpot,
                  }).totalCents != null
                    ? formatCents(
                        estimateQuickOrder({
                          setId,
                          style,
                          metal: 'silver',
                          tier,
                          appliedSpot,
                        }).totalCents!,
                      )
                    : ''
                }`,
                children: (
                  <>
                    <span className="text-base font-medium">Silver</span>
                    <span className="text-xs text-steel">Sterling · order now</span>
                    <span className="text-sm text-silver-bright">
                      {formatCents(
                        estimateQuickOrder({
                          setId,
                          style,
                          metal: 'silver',
                          tier,
                          appliedSpot,
                        }).totalCents ?? 0,
                      )}
                    </span>
                  </>
                ),
              },
              {
                value: 'gold10' as const,
                label: 'Gold 10k, quoted per order',
                children: (
                  <>
                    <span className="text-base font-medium">Gold 10k</span>
                    <span className="text-xs text-steel">Jewelry gold · quote</span>
                  </>
                ),
              },
              {
                value: 'gold14' as const,
                label: 'Gold 14k, quoted per order',
                children: (
                  <>
                    <span className="text-base font-medium">Gold 14k</span>
                    <span className="text-xs text-steel">Jewelry gold · quote</span>
                  </>
                ),
              },
              {
                value: 'platinum' as const,
                label: 'Platinum, quoted per order',
                children: (
                  <>
                    <span className="text-base font-medium">Platinum</span>
                    <span className="text-xs text-steel">Quoted per order</span>
                  </>
                ),
              },
            ]}
          />
          {pricePreviewLabel() && metal && (
            <p className="mt-4 font-display text-xl text-silver-bright" aria-live="polite">
              {pricePreviewLabel()}
            </p>
          )}
          {quoteOnly && metal !== 'plating' && (
            <p className="mt-2 text-sm text-steel">
              Estimate only. Your final price is emailed to you and depends on the weight and the
              gold price that day.
            </p>
          )}
          <button
            type="button"
            onClick={() => setStep(2)}
            className="mt-3 min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
          >
            Back to style
          </button>
        </section>
      )}

      {step === 4 && setId && style && metal && (
        <section aria-labelledby="quick-finish-heading" className="space-y-4">
          <h2 id="quick-finish-heading" className="font-display text-lg text-silver-bright">
            4. Finish
          </h2>
          <p className="text-sm text-text-muted">
            {getQuickSet(setId).label} ·{' '}
            {QUICK_STYLES.find((s) => s.id === style)?.label} ·{' '}
            {metal === 'gold' ? `Gold ${goldKarat}k` : pricing.metals[metal].shortLabel}
          </p>
          <p className="font-display text-xl text-silver-bright" aria-live="polite">
            {pricePreviewLabel()}
          </p>
          <SaveDesignPanel siteMode={siteMode} />
          <button
            type="button"
            onClick={() => setStep(3)}
            className="min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
          >
            Back to metal
          </button>
        </section>
      )}

      <button
        type="button"
        onClick={customize}
        className="min-h-12 w-full rounded-md border border-border px-4 py-3 text-sm font-medium text-silver hover:border-silver/60 hover:bg-bg-elevated"
      >
        Customize teeth
      </button>
    </div>
  );
}
