'use client';

import { useEffect, useMemo, useState } from 'react';
import { RadioGroup } from '@/components/a11y/RadioGroup';
import { CutsTexturesChips } from '@/components/builder/CutsTexturesChips';
import { QuickConfirmPreview3D } from '@/components/builder/QuickConfirmPreview3D';
import { QuickConfirmTeethChart } from '@/components/builder/QuickConfirmTeethChart';
import { SaveDesignPanel } from '@/components/builder/SaveDesignPanel';
import { useBuilderStore } from '@/store/builder-store';
import {
  finishLabel,
  goldColorLabel,
  type GoldColor,
} from '@/lib/custom-request';
import {
  formatCutsList,
  type CutTextureId,
} from '@/lib/cuts.config';
import { formatCents, formatUsd, silverGrillUsd, type PreciousSpecs, type TeethMap, type ToothId } from '@/lib/pricing';
import { isQuoteOnlyMetal, pricing } from '@/lib/pricing.config';
import type { MetalId, OrderTier } from '@/lib/pricing.config';
import type { SiteMode } from '@/lib/site.config';
import {
  FINISH_WEAR_NOTE,
  QUICK_FINISHES,
  QUICK_SETS,
  QUICK_STYLES,
  buildQuickTeeth,
  buildTeethFromCounts,
  clampArchToothCount,
  countsForQuickSet,
  countsFromTeeth,
  emptyTeethMap,
  estimateQuickOrder,
  estimateQuickOrderFromTeeth,
  labelForCounts,
  matchQuickSet,
  matchQuickSetFromCounts,
  matchQuickStyle,
  parseQuickDeepLink,
  quickOrderCheckoutPath,
  quickOrderKitDepositSummary,
  quickSetAriaLabel,
  restyleTeethMap,
  selectedArchCount,
  shouldMountQuickConfirmPreview,
  stepArchToothCount,
  toggleToothInMap,
  type ArchToothCount,
  type QuickFinishId,
  type QuickGoldKarat,
  type QuickSetId,
  type QuickStyleId,
} from '@/lib/quick-order';

type Props = {
  siteMode: SiteMode;
  tier: OrderTier;
  appliedSpot: number;
  preciousSpecs?: PreciousSpecs;
  deepLink?: {
    preset?: string | null;
    style?: string | null;
    metal?: string | null;
  };
  onCustomize: () => void;
};

type Step = 1 | 2 | 3 | 4 | 5;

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
  setId: QuickSetId | null;
  topCount: ArchToothCount;
  bottomCount: ArchToothCount;
  style: QuickStyleId | null;
  metal: MetalId;
  goldKarat: QuickGoldKarat;
  goldColor: GoldColor;
  finish: QuickFinishId;
  stones: boolean;
  cuts: CutTextureId[];
  somethingElse: boolean;
  notes?: string;
  teethOverride?: TeethMap | null;
}) {
  const store = useBuilderStore.getState();
  if (opts.somethingElse) {
    store.loadDesign('both', emptyTeethMap(), opts.metal, opts.goldKarat);
    store.setCustomRequest(true);
    store.setStones(false);
    store.setCuts([]);
    store.setSilverFinish('polished');
    store.setGoldColor(opts.goldColor);
    if (opts.notes != null) store.setCustomNotes(opts.notes);
    return;
  }
  if (opts.topCount + opts.bottomCount === 0 || !opts.style) return;
  const teeth =
    opts.teethOverride ??
    (opts.setId
      ? buildQuickTeeth(opts.setId, opts.style)
      : buildTeethFromCounts(opts.topCount, opts.bottomCount, opts.style));
  const arch =
    opts.topCount > 0 && opts.bottomCount > 0
      ? 'both'
      : opts.bottomCount > 0
        ? 'bottom'
        : 'top';
  store.loadDesign(arch, teeth, opts.metal, opts.goldKarat);
  store.setCustomRequest(false);
  store.setCustomNotes('');
  store.setStones(opts.stones || opts.style === 'stones');
  store.setCuts(opts.cuts);
  store.setSilverFinish(opts.metal === 'silver' ? opts.finish : 'polished');
  store.setGoldColor(opts.goldColor);
}

/** Small preview of selected teeth for the “See it in 3D” card. */
function SelectionPreviewSvg({ teeth }: { teeth: TeethMap }) {
  const upper = (['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'] as ToothId[]).map(
    (id) => Boolean(teeth[id] && teeth[id] !== 'none'),
  );
  const lower = (['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8'] as ToothId[]).map(
    (id) => Boolean(teeth[id] && teeth[id] !== 'none'),
  );
  const hasLower = lower.some(Boolean);
  return (
    <svg
      viewBox={`0 0 88 ${hasLower ? 36 : 18}`}
      className="h-10 w-auto text-silver"
      aria-hidden
    >
      {upper.map((on, i) => (
        <rect
          key={`u${i}`}
          x={2 + i * 11}
          y={2}
          width="9"
          height="14"
          rx="1.5"
          fill="currentColor"
          opacity={on ? 0.95 : 0.22}
        />
      ))}
      {hasLower &&
        lower.map((on, i) => (
          <rect
            key={`l${i}`}
            x={2 + i * 11}
            y={20}
            width="9"
            height="14"
            rx="1.5"
            fill="currentColor"
            opacity={on ? 0.85 : 0.18}
          />
        ))}
    </svg>
  );
}

function CountStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: ArchToothCount;
  onChange: (next: ArchToothCount) => void;
}) {
  const decId = `${label.replace(/\s+/g, '-').toLowerCase()}-decrease`;
  const incId = `${label.replace(/\s+/g, '-').toLowerCase()}-increase`;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-text-muted" id={`${decId}-label`}>
        {label}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          id={decId}
          aria-label={`${label}, ${value}, button to decrease`}
          disabled={value === 0}
          onClick={() => onChange(stepArchToothCount(value, -1))}
          className="flex h-12 w-12 items-center justify-center rounded-md border border-border text-lg text-silver hover:border-silver/60 disabled:opacity-40"
        >
          −
        </button>
        <span
          className="min-w-[2rem] text-center font-display text-xl text-silver-bright"
          aria-live="polite"
          aria-atomic="true"
        >
          {value}
        </span>
        <button
          type="button"
          id={incId}
          aria-label={`${label}, ${value}, button to increase`}
          disabled={value === 8}
          onClick={() => onChange(stepArchToothCount(value, 1))}
          className="flex h-12 w-12 items-center justify-center rounded-md border border-border text-lg text-silver hover:border-silver/60 disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function QuickOrderFlow({
  siteMode,
  tier,
  appliedSpot,
  preciousSpecs,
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

  const initialCounts = parsed.setId
    ? countsForQuickSet(parsed.setId)
    : { top: 0 as ArchToothCount, bottom: 0 as ArchToothCount };

  const [step, setStep] = useState<Step>(parsed.step);
  const [setId, setSetId] = useState<QuickSetId | null>(parsed.setId);
  const [topCount, setTopCount] = useState<ArchToothCount>(initialCounts.top);
  const [bottomCount, setBottomCount] = useState<ArchToothCount>(
    initialCounts.bottom,
  );
  const [somethingElse, setSomethingElse] = useState(false);
  const [style, setStyle] = useState<QuickStyleId | null>(parsed.style);
  const [metal, setMetal] = useState<MetalId | null>(parsed.metal);
  const [goldKarat, setGoldKarat] = useState<QuickGoldKarat>(parsed.goldKarat);
  const [goldColor, setGoldColor] = useState<GoldColor>('yellow');
  const [finish, setFinish] = useState<QuickFinishId>('polished');
  const [cuts, setCuts] = useState<CutTextureId[]>([]);
  const [otherNotes, setOtherNotes] = useState('');
  const [ballpark, setBallpark] = useState<{ low: number; high: number } | null>(
    null,
  );
  const [teethOverride, setTeethOverride] = useState<TeethMap | null>(null);
  const [teethConfirmed, setTeethConfirmed] = useState(false);

  const stones = style === 'stones';
  const hasCuts = cuts.length > 0;
  const hasArchSelection = topCount + bottomCount > 0;
  const setLabel = labelForCounts(topCount, bottomCount);
  const needsFinishStep = Boolean(
    hasArchSelection && style && metal === 'silver' && !stones && !somethingElse,
  );

  const effectiveTeeth = useMemo(() => {
    if (somethingElse || !hasArchSelection || !style) return emptyTeethMap();
    if (teethOverride) return teethOverride;
    return setId
      ? buildQuickTeeth(setId, style)
      : buildTeethFromCounts(topCount, bottomCount, style);
  }, [
    somethingElse,
    hasArchSelection,
    style,
    teethOverride,
    setId,
    topCount,
    bottomCount,
  ]);

  function applyCounts(nextTop: ArchToothCount, nextBottom: ArchToothCount) {
    setTeethOverride(null);
    setTeethConfirmed(false);
    setTopCount(nextTop);
    setBottomCount(nextBottom);
    setSomethingElse(false);
    setSetId(matchQuickSetFromCounts(nextTop, nextBottom));
  }

  useEffect(() => {
    if (step !== 5) setTeethConfirmed(false);
  }, [step]);

  useEffect(() => {
    if (somethingElse) {
      syncStore({
        setId: null,
        topCount: 0,
        bottomCount: 0,
        style: null,
        metal: metal ?? 'silver',
        goldKarat,
        goldColor,
        finish,
        stones: false,
        cuts: [],
        somethingElse: true,
        notes: otherNotes,
      });
      return;
    }
    if (!hasArchSelection || !style || !metal) return;
    syncStore({
      setId,
      topCount,
      bottomCount,
      style,
      metal,
      goldKarat,
      goldColor,
      finish,
      stones,
      cuts,
      somethingElse: false,
      teethOverride,
    });
  }, [
    setId,
    topCount,
    bottomCount,
    hasArchSelection,
    style,
    metal,
    goldKarat,
    goldColor,
    finish,
    stones,
    cuts,
    somethingElse,
    otherNotes,
    teethOverride,
  ]);

  const estimate =
    hasArchSelection && style && metal && !somethingElse
      ? teethOverride
        ? estimateQuickOrderFromTeeth({
            teeth: teethOverride,
            style,
            metal,
            tier,
            appliedSpot,
  preciousSpecs,
            goldKarat,
            finish: metal === 'silver' ? finish : null,
            hasCuts,
          })
        : estimateQuickOrder({
            setId,
            topCount,
            bottomCount,
            style,
            metal,
            tier,
            appliedSpot,
  preciousSpecs,
            goldKarat,
            finish: metal === 'silver' ? finish : null,
            hasCuts,
          })
      : null;

  const customCountPreview = estimateQuickOrder({
    topCount,
    bottomCount,
    style: 'plain',
    metal: 'silver',
    tier,
    appliedSpot,
  preciousSpecs,
  });

  const checkoutOpen =
    metal != null &&
    style != null &&
    quickOrderCheckoutPath({
      metal,
      style,
      somethingElse,
      cuts,
    }) === 'deposit';

  const kitSummary =
    checkoutOpen &&
    hasArchSelection && style && metal && !stones && !somethingElse
      ? teethOverride
        ? (() => {
            const est = estimateQuickOrderFromTeeth({
              teeth: teethOverride,
              style,
              metal,
              tier,
              appliedSpot,
  preciousSpecs,
              fulfillment: 'kit_mail',
              goldKarat,
              finish: metal === 'silver' ? finish : null,
              hasCuts,
            });
            if (!est.priced || est.totalCents == null || est.depositCents == null) {
              return null;
            }
            const grillCents = est.afterDiscountCents ?? 0;
            const kitCents = est.kitFeeCents ?? 0;
            return {
              grillCents,
              kitCents,
              dueTodayCents: est.depositCents,
              restCents:
                est.balanceCents ?? grillCents - (est.depositCents - kitCents),
            };
          })()
        : quickOrderKitDepositSummary({
            setId,
            topCount,
            bottomCount,
            style,
            metal,
            tier,
            appliedSpot,
  preciousSpecs,
            goldKarat,
            finish: metal === 'silver' ? finish : null,
            hasCuts,
          })
      : null;

  useEffect(() => {
    if (
      !hasArchSelection ||
      !style ||
      !metal ||
      somethingElse ||
      stones ||
      !isQuoteOnlyMetal(metal) ||
      metal === 'plating'
    ) {
      setBallpark(null);
      return;
    }
    let cancelled = false;
    const teeth = teethOverride ?? buildTeethFromCounts(topCount, bottomCount, style);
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
  }, [
    hasArchSelection,
    topCount,
    bottomCount,
    style,
    metal,
    goldKarat,
    somethingElse,
    stones,
    teethOverride,
  ]);

  function customize() {
    if (somethingElse) {
      syncStore({
        setId: null,
        topCount: 0,
        bottomCount: 0,
        style: null,
        metal: metal ?? 'silver',
        goldKarat,
        goldColor,
        finish,
        stones: false,
        cuts: [],
        somethingElse: true,
        notes: otherNotes,
      });
    } else if (hasArchSelection) {
      syncStore({
        setId,
        topCount,
        bottomCount,
        style: style ?? 'plain',
        metal: metal ?? 'silver',
        goldKarat,
        goldColor,
        finish,
        stones,
        cuts,
        somethingElse: false,
        teethOverride,
      });
    }
    onCustomize();
  }

  function handleConfirmToothToggle(id: ToothId) {
    if (!style) return;
    const next = toggleToothInMap(effectiveTeeth, id, style);
    const nextTop = clampArchToothCount(selectedArchCount(next, 'top'));
    const nextBottom = clampArchToothCount(selectedArchCount(next, 'bottom'));
    setTeethOverride(next);
    setTopCount(nextTop);
    setBottomCount(nextBottom);
    setSetId(matchQuickSet(next));
    setTeethConfirmed(false);
  }

  useEffect(() => {
    function onBack() {
      const s = useBuilderStore.getState();
      if (s.customRequest) {
        setSomethingElse(true);
        setOtherNotes(s.customNotes);
        setMetal(s.metal);
        setGoldKarat(s.goldKarat);
        setGoldColor(s.goldColor);
        setTeethOverride(null);
        setStep(5);
        return;
      }
      setSomethingElse(false);
      const matchedSet = matchQuickSet(s.teeth);
      const counts = countsFromTeeth(s.teeth);
      const matchedStyle = s.stones
        ? ('stones' as const)
        : matchQuickStyle(s.teeth);
      if (counts) {
        setTopCount(counts.top);
        setBottomCount(counts.bottom);
        setSetId(matchedSet ?? matchQuickSetFromCounts(counts.top, counts.bottom));
        setTeethOverride(null);
      } else if (matchedSet) {
        const c = countsForQuickSet(matchedSet);
        setTopCount(c.top);
        setBottomCount(c.bottom);
        setSetId(matchedSet);
        setTeethOverride(null);
      } else {
        const top = clampArchToothCount(selectedArchCount(s.teeth, 'top'));
        const bottom = clampArchToothCount(selectedArchCount(s.teeth, 'bottom'));
        setTopCount(top);
        setBottomCount(bottom);
        setSetId(null);
        setTeethOverride(top + bottom > 0 ? { ...emptyTeethMap(), ...s.teeth } : null);
      }
      if (matchedStyle) setStyle(matchedStyle);
      setMetal(s.metal);
      setGoldKarat(s.goldKarat);
      setGoldColor(s.goldColor);
      setFinish(s.silverFinish);
      setCuts(s.cuts);
      const hasSel =
        (counts ? counts.top + counts.bottom > 0 : false) ||
        Boolean(matchedSet) ||
        selectedArchCount(s.teeth, 'top') + selectedArchCount(s.teeth, 'bottom') > 0;
      if (hasSel && matchedStyle && s.metal === 'silver' && !s.stones) {
        setStep(4);
      } else if (hasSel && matchedStyle && s.metal) {
        setStep(5);
      } else if (hasSel && matchedStyle) setStep(3);
      else if (hasSel) setStep(2);
      else setStep(1);
    }
    window.addEventListener('jmcanboy:quick-order-back', onBack);
    return () => window.removeEventListener('jmcanboy:quick-order-back', onBack);
  }, []);

  const quoteOnly =
    somethingElse ||
    stones ||
    (metal
      ? quickOrderCheckoutPath({
          metal,
          style,
          somethingElse,
          cuts,
        }) === 'quote'
      : false);

  function pricePreviewLabel(): string {
    if (somethingElse || stones) return 'Upon request';
    if (!metal) return '';
    if (estimate?.ballparkUsd != null) {
      return `Ballpark ${formatUsd(estimate.ballparkUsd)}`;
    }
    if (estimate?.priced && estimate.totalCents != null) {
      return formatCents(estimate.totalCents);
    }
    return '';
  }

  function goAfterMetal(nextMetal: MetalId) {
    if (nextMetal === 'silver' && style !== 'stones') setStep(4);
    else setStep(5);
  }

  const totalSteps = needsFinishStep || step === 4 ? 5 : 4;
  const stepDisplay =
    step === 5 && !needsFinishStep ? 4 : step === 5 ? 5 : Math.min(step, totalSteps);

  const styleLabel = QUICK_STYLES.find((s) => s.id === style)?.label;
  const summarySetLabel = somethingElse ? 'Something else' : setLabel;
  const metalLabel =
    metal === 'gold'
      ? `Gold ${goldKarat}k · ${goldColorLabel(goldColor)}`
      : metal
        ? pricing.metals[metal].shortLabel
        : '';

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 py-8 sm:max-w-xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-silver-bright sm:text-3xl">
          Design your grillz
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Quick order. Your grillz. Three choices. One easy order.
        </p>
        <p className="mt-1 text-xs text-steel" aria-live="polite">
          Step {stepDisplay} of {totalSteps}
        </p>
      </div>

      {step === 1 && (
        <section aria-labelledby="quick-set-heading">
          <h2 id="quick-set-heading" className="font-display text-lg text-silver-bright">
            1. Pick a set
          </h2>
          <RadioGroup
            label="Pick a set"
            value={somethingElse ? 'other' : setId}
            onChange={(id) => {
              if (id === 'other') {
                setSomethingElse(true);
                setSetId(null);
                setTopCount(0);
                setBottomCount(0);
                setStyle(null);
                setMetal(null);
                setStep(5);
                return;
              }
              const next = id as QuickSetId;
              const counts = countsForQuickSet(next);
              setSomethingElse(false);
              setTeethOverride(null);
              setTeethConfirmed(false);
              setSetId(next);
              setTopCount(counts.top);
              setBottomCount(counts.bottom);
              setStyle('plain');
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
            options={[
              ...QUICK_SETS.map((s) => {
                const preview =
                  style && metal && style !== 'stones'
                    ? estimateQuickOrder({
                        setId: s.id,
                        style,
                        metal,
                        tier,
                        appliedSpot,
  preciousSpecs,
                      })
                    : estimateQuickOrder({
                        setId: s.id,
                        style: 'plain',
                        metal: 'silver',
                        tier,
                        appliedSpot,
  preciousSpecs,
                      });
                return {
                  value: s.id,
                  label: quickSetAriaLabel(s, style ?? 'plain', metal, preview),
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
              }),
              {
                value: 'other' as const,
                label: 'Something else: single tooth, fangs, names, bars, mixed sets',
                children: (
                  <>
                    <span className="flex h-8 w-8 items-center justify-center text-lg text-silver" aria-hidden>
                      …
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-base font-medium">Something else</span>
                      <span className="text-xs text-steel">
                        Single tooth, fangs, names, bars, mixed sets
                      </span>
                    </span>
                  </>
                ),
              },
            ]}
          />

          <div className="mt-8 space-y-4 rounded-md border border-border p-4">
            <h3 className="font-display text-base text-silver-bright">Custom count</h3>
            <p className="text-xs text-steel">
              Any count from 1 to 8 per arch, filled from the midline out. Odd counts put the
              extra tooth on the left. Even counts match the cards above.
            </p>
            <CountStepper
              label="Top teeth"
              value={topCount}
              onChange={(n) => applyCounts(n, bottomCount)}
            />
            <CountStepper
              label="Bottom teeth"
              value={bottomCount}
              onChange={(n) => applyCounts(topCount, n)}
            />
            {hasArchSelection ? (
              <div className="space-y-1" aria-live="polite">
                <p className="font-display text-lg text-silver-bright">
                  {customCountPreview.priced && customCountPreview.totalCents != null
                    ? formatCents(customCountPreview.totalCents)
                    : '—'}
                  <span className="ml-2 text-sm font-normal text-steel">
                    {setLabel} · plain silver
                  </span>
                </p>
                {customCountPreview.minimumApplied && (
                  <p className="text-xs text-steel">
                    Minimum order ${pricing.minimumOrder}.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-steel">Add at least 1 tooth on top or bottom.</p>
            )}
            <button
              type="button"
              disabled={!hasArchSelection}
              onClick={() => {
                setSomethingElse(false);
                setTeethOverride(null);
                setStyle('plain');
                setStep(2);
              }}
              className="min-h-12 w-full rounded-md bg-silver-bright px-4 py-3 text-sm font-semibold text-bg hover:bg-silver disabled:opacity-40"
            >
              Continue with {hasArchSelection ? setLabel : 'custom count'}
            </button>
          </div>
        </section>
      )}

      {step === 2 && hasArchSelection && !somethingElse && (
        <section aria-labelledby="quick-style-heading">
          <h2 id="quick-style-heading" className="font-display text-lg text-silver-bright">
            2. Pick a style
          </h2>
          <p className="mt-1 text-sm text-steel">Set: {setLabel}</p>
          <RadioGroup
            label="Pick a style"
            value={style}
            onChange={(id) => {
              setStyle(id);
              setTeethConfirmed(false);
              setTeethOverride((prev) => (prev ? restyleTeethMap(prev, id) : null));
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
                  {s.id !== 'stones' && (
                    <span className="text-xs text-silver-bright">
                      {formatCents(
                        Math.round(
                          (silverGrillUsd(
                            topCount + bottomCount,
                            s.id === 'deepcut' ? topCount + bottomCount : 0,
                          ) ?? 0) * 100,
                        ),
                      )}{' '}
                      for this set
                    </span>
                  )}
                  {s.id === 'stones' && (
                    <span className="text-xs text-silver-bright">Upon request</span>
                  )}
                </>
              ),
            }))}
          />
          <CutsTexturesChips
            value={cuts}
            onChange={setCuts}
            idPrefix="quick-cuts"
          />
          {style && (
            <button
              type="button"
              onClick={() => setStep(3)}
              className="mt-4 min-h-12 w-full rounded-md bg-silver-bright px-4 py-3 text-sm font-semibold text-bg hover:bg-silver"
            >
              Continue to metal
            </button>
          )}
          <button
            type="button"
            onClick={() => setStep(1)}
            className="mt-3 min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
          >
            Back to set
          </button>
        </section>
      )}

      {step === 3 && hasArchSelection && style && !somethingElse && (
        <section aria-labelledby="quick-metal-heading">
          <h2 id="quick-metal-heading" className="font-display text-lg text-silver-bright">
            3. Pick a metal
          </h2>
          <p className="mt-1 text-sm text-steel">
            {setLabel} · {styleLabel}
          </p>
          <RadioGroup
            label="Pick a metal"
            value={
              metal === 'gold'
                ? 'gold'
                : metal === 'silver' || metal === 'platinum'
                  ? metal
                  : null
            }
            onChange={(id) => {
              if (id === 'gold') {
                setMetal('gold');
                syncStore({
                  setId,
                  topCount,
                  bottomCount,
                  style,
                  metal: 'gold',
                  goldKarat,
                  goldColor,
                  finish,
                  stones,
                  cuts,
                  somethingElse: false,
                });
                // Stay on step 3 until karat/color confirmed via Continue
                return;
              }
              const nextMetal = id as MetalId;
              setMetal(nextMetal);
              syncStore({
                setId,
                topCount,
                bottomCount,
                style,
                metal: nextMetal,
                goldKarat,
                goldColor,
                finish,
                stones,
                cuts,
                somethingElse: false,
              });
              goAfterMetal(nextMetal);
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
                  !stones &&
                  estimateQuickOrder({
                    setId,
                    topCount,
                    bottomCount,
                    style,
                    metal: 'silver',
                    tier,
                    appliedSpot,
  preciousSpecs,
                  }).totalCents != null
                    ? formatCents(
                        estimateQuickOrder({
                          setId,
                          topCount,
                          bottomCount,
                          style,
                          metal: 'silver',
                          tier,
                          appliedSpot,
  preciousSpecs,
                        }).totalCents!,
                      )
                    : stones
                      ? 'Upon request'
                      : ''
                }`,
                children: (
                  <>
                    <span className="text-base font-medium">Silver</span>
                    <span className="text-xs text-steel">Sterling · order now</span>
                    {!stones && (
                      <span className="text-sm text-silver-bright">
                        {formatCents(
                          estimateQuickOrder({
                            setId,
                            topCount,
                            bottomCount,
                            style,
                            metal: 'silver',
                            tier,
                            appliedSpot,
  preciousSpecs,
                          }).totalCents ?? 0,
                        )}
                      </span>
                    )}
                    {stones && (
                      <span className="text-sm text-silver-bright">Upon request</span>
                    )}
                  </>
                ),
              },
              {
                value: 'gold' as const,
                label: 'Gold',
                children: (
                  <>
                    <span className="text-base font-medium">Gold</span>
                    <span className="text-xs text-steel">
                      10k, 14k, 18k, or 22k · yellow, white, or rose
                    </span>
                  </>
                ),
              },
              {
                value: 'platinum' as const,
                label: 'Platinum',
                children: (
                  <>
                    <span className="text-base font-medium">Platinum</span>
                    <span className="text-xs text-steel">Order now</span>
                  </>
                ),
              },
            ]}
          />

          {metal === 'gold' && (
            <div className="mt-4 space-y-4 rounded-md border border-border p-4">
              <fieldset>
                <legend className="text-sm text-text-muted">Karat</legend>
                <div className="mt-2 flex gap-2">
                  {([10, 14, 18, 22] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setGoldKarat(k)}
                      className={[
                        'min-h-11 flex-1 rounded-md border px-3 text-sm font-medium',
                        goldKarat === k
                          ? 'border-silver bg-silver/10 text-silver-bright'
                          : 'border-border text-silver',
                      ].join(' ')}
                      aria-pressed={goldKarat === k}
                    >
                      {k}k
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="text-sm text-text-muted">Color</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(['yellow', 'white', 'rose'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setGoldColor(c)}
                      className={[
                        'min-h-11 rounded-md border px-2 text-sm font-medium capitalize',
                        goldColor === c
                          ? 'border-silver bg-silver/10 text-silver-bright'
                          : 'border-border text-silver',
                      ].join(' ')}
                      aria-pressed={goldColor === c}
                    >
                      {goldColorLabel(c)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <p className="text-sm text-silver-bright" aria-live="polite">
                {pricePreviewLabel() || 'Pick a set to see the price'}
              </p>
              <p className="text-xs leading-relaxed text-steel">
                White, yellow, and rose are the same price. This is for average-size teeth. If
                your scan is much heavier, we tell you before we cast. Not dental gold, not
                permanent.
              </p>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="min-h-12 w-full rounded-md bg-silver-bright px-4 py-3 text-sm font-semibold text-bg hover:bg-silver"
              >
                Continue
              </button>
            </div>
          )}

          {pricePreviewLabel() && metal && metal !== 'gold' && (
            <p className="mt-4 font-display text-xl text-silver-bright" aria-live="polite">
              {pricePreviewLabel()}
            </p>
          )}
          {metal === 'platinum' && (
            <p className="mt-2 text-sm text-steel">
              This is for average-size teeth. If your scan is much heavier, we tell you before we
              cast.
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

      {step === 4 &&
        hasArchSelection &&
        style &&
        metal === 'silver' &&
        !stones &&
        !somethingElse && (
        <section aria-labelledby="quick-finish-heading">
          <h2 id="quick-finish-heading" className="font-display text-lg text-silver-bright">
            4. Pick a finish
          </h2>
          <p className="mt-1 text-sm text-steel">
            {setLabel} · {styleLabel} · Silver
          </p>
          <RadioGroup
            label="Pick a finish"
            value={finish}
            onChange={(id) => {
              setFinish(id);
              setStep(5);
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
            options={QUICK_FINISHES.map((f) => ({
              value: f.id,
              label: `${f.label}. ${f.description}`,
              children: (
                <>
                  <span className="text-base font-medium">{f.label}</span>
                  <span className="text-xs text-steel">{f.description}</span>
                </>
              ),
            }))}
          />
          {(finish === 'black' || finish === 'gold_plated') && (
            <p className="mt-4 text-sm text-steel">{FINISH_WEAR_NOTE}</p>
          )}
          <button
            type="button"
            onClick={() => setStep(3)}
            className="mt-3 min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
          >
            Back to metal
          </button>
        </section>
      )}

      {step === 5 && (
        <section aria-labelledby="quick-summary-heading" className="space-y-4">
          <h2 id="quick-summary-heading" className="font-display text-lg text-silver-bright">
            {somethingElse
              ? 'Something else'
              : teethConfirmed
                ? 'Finish'
                : 'Confirm teeth'}
          </h2>

          {somethingElse ? (
            <div className="space-y-3">
              <p className="text-sm text-text-muted">
                Single tooth, fangs, names, bars, mixed sets. Tell us what you want. We&apos;ll
                follow up with a quote. Minimum order ${pricing.minimumOrder}.
              </p>
              <label className="block text-sm text-text-muted">
                Notes
                <textarea
                  value={otherNotes}
                  onChange={(e) => {
                    setOtherNotes(e.target.value);
                    useBuilderStore.getState().setCustomNotes(e.target.value);
                  }}
                  rows={4}
                  className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-text outline-none focus:border-silver"
                  placeholder="Describe the set you want…"
                  required
                />
              </label>
              <SaveDesignPanel siteMode={siteMode} />
            </div>
          ) : !teethConfirmed && style ? (
            <div className="space-y-4">
              <p className="text-sm text-text-muted">
                {summarySetLabel}
                {styleLabel ? ` · ${styleLabel}` : ''}
                {metalLabel ? ` · ${metalLabel}` : ''}
              </p>

              {shouldMountQuickConfirmPreview(step, somethingElse) && (
                <QuickConfirmPreview3D />
              )}

              <QuickConfirmTeethChart
                teeth={effectiveTeeth}
                showTop={topCount > 0 || selectedArchCount(effectiveTeeth, 'top') > 0}
                showBottom={
                  bottomCount > 0 || selectedArchCount(effectiveTeeth, 'bottom') > 0
                }
                style={style}
                onToggle={handleConfirmToothToggle}
              />

              <div className="space-y-1" aria-live="polite">
                <p className="font-display text-xl text-silver-bright">
                  {kitSummary
                    ? `Grill ${formatCents(kitSummary.grillCents)}`
                    : pricePreviewLabel() || '—'}
                </p>
                <p className="text-sm text-steel">
                  {topCount + bottomCount} teeth selected
                  {estimate?.minimumApplied
                    ? ` · Minimum order $${pricing.minimumOrder}`
                    : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={customize}
                className="flex min-h-14 w-full items-center gap-4 rounded-md border-2 border-silver/50 bg-bg-elevated px-4 py-3 text-left transition-colors hover:border-silver hover:bg-silver/10"
              >
                <SelectionPreviewSvg teeth={effectiveTeeth} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base font-semibold text-silver-bright">
                    See it in 3D &amp; customize
                  </span>
                  <span className="text-xs text-steel">
                    Open the full builder with your current selection
                  </span>
                </span>
              </button>

              <button
                type="button"
                disabled={topCount + bottomCount === 0}
                onClick={() => setTeethConfirmed(true)}
                className="min-h-12 w-full rounded-md bg-silver-bright px-4 py-3 text-sm font-semibold text-bg hover:bg-silver disabled:opacity-40"
              >
                Looks right
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2 text-sm text-text-muted">
                <p>
                  <span className="text-steel">Set:</span> {summarySetLabel}
                </p>
                <p>
                  <span className="text-steel">Style:</span> {styleLabel}
                  {stones ? ' (upon request)' : ''}
                </p>
                {hasCuts && (
                  <p>
                    <span className="text-steel">Cuts &amp; textures:</span>{' '}
                    {formatCutsList(cuts)}
                  </p>
                )}
                <p>
                  <span className="text-steel">Metal:</span> {metalLabel}
                </p>
                {metal === 'silver' && !stones && (
                  <p>
                    <span className="text-steel">Finish:</span> {finishLabel(finish)}
                  </p>
                )}
                {(finish === 'black' || finish === 'gold_plated') && metal === 'silver' && (
                  <p className="text-steel">{FINISH_WEAR_NOTE}</p>
                )}
                <p className="font-display text-xl text-silver-bright" aria-live="polite">
                  {kitSummary
                    ? `Grill ${formatCents(kitSummary.grillCents)}`
                    : pricePreviewLabel()}
                </p>
                {estimate?.minimumApplied && (
                  <p className="text-xs text-steel">
                    Minimum order ${pricing.minimumOrder}.
                  </p>
                )}
                {kitSummary && (
                  <div className="space-y-1 rounded-md border border-border bg-bg-elevated p-3 text-sm">
                    <p>
                      Kit ${pricing.kitFee}: We mail you a kit after your deposit, charged on top
                      of the grill.
                    </p>
                    <p>
                      Due today:{' '}
                      <span className="text-silver-bright">
                        {formatCents(kitSummary.dueTodayCents)}
                      </span>{' '}
                      (50% of the grill + kit)
                    </p>
                    <p>
                      Rest ({formatCents(kitSummary.restCents)}) due before it ships.
                    </p>
                    <p className="text-xs text-steel">
                      If we meet in person and provide kit materials, the same kit fee applies. A
                      dentist scan has no kit fee, unless we provide kit materials. You place the
                      tray yourself.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={customize}
                className="flex min-h-14 w-full items-center gap-4 rounded-md border-2 border-silver/50 bg-bg-elevated px-4 py-3 text-left transition-colors hover:border-silver hover:bg-silver/10"
              >
                <SelectionPreviewSvg teeth={effectiveTeeth} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base font-semibold text-silver-bright">
                    See it in 3D &amp; customize
                  </span>
                  <span className="text-xs text-steel">
                    Open the full builder with your current selection
                  </span>
                </span>
              </button>

              <SaveDesignPanel siteMode={siteMode} />

              <button
                type="button"
                onClick={() => setTeethConfirmed(false)}
                className="min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
              >
                Back to confirm teeth
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (somethingElse) setStep(1);
              else if (!teethConfirmed) {
                if (needsFinishStep) setStep(4);
                else setStep(3);
              } else if (needsFinishStep) setStep(4);
              else setStep(3);
            }}
            className="min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
          >
            {somethingElse
              ? 'Back to set'
              : needsFinishStep
                ? 'Back to finish'
                : 'Back to metal'}
          </button>
        </section>
      )}
    </div>
  );
}
