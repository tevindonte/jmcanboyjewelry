/**
 * Quick-order presets for /build. Pure helpers — same teeth/prices as applying
 * the equivalent selection in the full builder.
 */
import type { GoldColor, SilverFinishId } from './custom-request';
import { isQuoteOnlyMetal, pricing, type MetalId, type ToothStyle } from './pricing.config';
import {
  calculateEstimate,
  formatCents,
  type EstimateResult,
  type TeethMap,
  type ToothId,
} from './pricing';
import type { ArchChoice, OrderTier } from './pricing.config';

export type QuickSetId = 'top4' | 'top6' | 'top8' | 'bottom6' | '6on6' | '8on8';
/** Tooth styles + stones (stones is quote-only, not a priced ToothStyle). */
export type QuickStyleId = 'plain' | 'window' | 'deepcut' | 'stones';
export type QuickMetalParam = 'silver' | '10k' | '14k' | 'platinum';
export type QuickGoldKarat = 10 | 14;
export type QuickGoldColor = GoldColor;
export type QuickFinishId = SilverFinishId;

export type QuickSetDef = {
  id: QuickSetId;
  label: string;
  /** Short SR / button detail */
  detail: string;
  toothCount: number;
  arch: ArchChoice;
  ids: ToothId[];
};

export const QUICK_SETS: QuickSetDef[] = [
  {
    id: 'top4',
    label: 'Top 4',
    detail: '4 teeth · upper',
    toothCount: 4,
    arch: 'top',
    ids: ['U3', 'U4', 'U5', 'U6'],
  },
  {
    id: 'top6',
    label: 'Top 6',
    detail: '6 teeth · upper',
    toothCount: 6,
    arch: 'top',
    ids: ['U2', 'U3', 'U4', 'U5', 'U6', 'U7'],
  },
  {
    id: 'top8',
    label: 'Top 8',
    detail: '8 teeth · upper',
    toothCount: 8,
    arch: 'top',
    ids: ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'],
  },
  {
    id: 'bottom6',
    label: 'Bottom 6',
    detail: '6 teeth · lower',
    toothCount: 6,
    arch: 'bottom',
    ids: ['L2', 'L3', 'L4', 'L5', 'L6', 'L7'],
  },
  {
    id: '6on6',
    label: '6 on 6',
    detail: '12 teeth · upper + lower',
    toothCount: 12,
    arch: 'both',
    ids: [
      'U2',
      'U3',
      'U4',
      'U5',
      'U6',
      'U7',
      'L2',
      'L3',
      'L4',
      'L5',
      'L6',
      'L7',
    ],
  },
  {
    id: '8on8',
    label: '8 on 8',
    detail: '16 teeth · upper + lower',
    toothCount: 16,
    arch: 'both',
    ids: [
      'U1',
      'U2',
      'U3',
      'U4',
      'U5',
      'U6',
      'U7',
      'U8',
      'L1',
      'L2',
      'L3',
      'L4',
      'L5',
      'L6',
      'L7',
      'L8',
    ],
  },
];

export const QUICK_STYLES: {
  id: QuickStyleId;
  label: string;
  description: string;
}[] = [
  { id: 'plain', label: 'Plain', description: 'Full cap — classic solid cover.' },
  { id: 'window', label: 'Window', description: 'Open face with a rim around your tooth.' },
  { id: 'deepcut', label: 'Deep cut', description: 'Low cut with horizontal grooves.' },
  {
    id: 'stones',
    label: 'Stones',
    description: 'Upon request. Tell us what you want, we\'ll follow up.',
  },
];

export const QUICK_FINISHES: {
  id: QuickFinishId;
  label: string;
  description: string;
}[] = [
  { id: 'polished', label: 'Polished', description: 'Bright sterling finish.' },
  { id: 'black', label: 'Black finish', description: 'Upon request.' },
  { id: 'gold_plated', label: 'Gold plated', description: 'Upon request.' },
];

export const FINISH_WEAR_NOTE =
  'Black and gold finishes are a thin surface layer. They wear with use, fastest on edges and where it rubs. Touch-ups are available for a fee.';

export function emptyTeethMap(): TeethMap {
  const map: TeethMap = {};
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
    map[`U${n}`] = 'none';
    map[`L${n}`] = 'none';
  }
  return map;
}

/** Tooth style applied to the set (stones uses plain caps underneath). */
export function toothStyleForQuickStyle(style: QuickStyleId): ToothStyle {
  if (style === 'stones') return 'plain';
  return style;
}

/** Build the same teeth map the builder would have for this set + style. */
export function buildQuickTeeth(setId: QuickSetId, style: QuickStyleId): TeethMap {
  const def = QUICK_SETS.find((s) => s.id === setId);
  if (!def) return emptyTeethMap();
  const teeth = emptyTeethMap();
  const toothStyle = toothStyleForQuickStyle(style);
  for (const id of def.ids) {
    teeth[id] = toothStyle;
  }
  return teeth;
}

export function getQuickSet(setId: QuickSetId): QuickSetDef {
  return QUICK_SETS.find((s) => s.id === setId)!;
}

export function parseQuickSetId(raw: unknown): QuickSetId | null {
  if (
    raw === 'top4' ||
    raw === 'top6' ||
    raw === 'top8' ||
    raw === 'bottom6' ||
    raw === '6on6' ||
    raw === '8on8'
  ) {
    return raw;
  }
  return null;
}

export function parseQuickStyleId(raw: unknown): QuickStyleId | null {
  if (raw === 'plain' || raw === 'window' || raw === 'deepcut' || raw === 'stones') {
    return raw;
  }
  return null;
}

export function parseQuickMetalParam(raw: unknown): {
  metal: MetalId;
  goldKarat: QuickGoldKarat;
} | null {
  if (raw === 'silver') return { metal: 'silver', goldKarat: 10 };
  if (raw === 'platinum') return { metal: 'platinum', goldKarat: 10 };
  if (raw === '10k') return { metal: 'gold', goldKarat: 10 };
  if (raw === '14k') return { metal: 'gold', goldKarat: 14 };
  return null;
}

export function parseQuickFinishId(raw: unknown): QuickFinishId | null {
  if (raw === 'polished' || raw === 'black' || raw === 'gold_plated') return raw;
  return null;
}

export function parseQuickGoldColor(raw: unknown): QuickGoldColor | null {
  if (raw === 'yellow' || raw === 'white' || raw === 'rose') return raw;
  return null;
}

export type QuickDeepLink = {
  setId: QuickSetId | null;
  style: QuickStyleId | null;
  metal: MetalId | null;
  goldKarat: QuickGoldKarat;
  /** First step to show: 1 set, 2 style, 3 metal, 4 finish (silver), 5 summary */
  step: 1 | 2 | 3 | 4 | 5;
};

/** Parse /build?preset=&style=&metal= — invalid values ignored. */
export function parseQuickDeepLink(sp: {
  preset?: string | null;
  style?: string | null;
  metal?: string | null;
}): QuickDeepLink {
  const setId = parseQuickSetId(sp.preset ?? null);
  const style = parseQuickStyleId(sp.style ?? null);
  const metalParsed = parseQuickMetalParam(sp.metal ?? null);

  let step: 1 | 2 | 3 | 4 | 5 = 1;
  if (setId && style && metalParsed) {
    // Silver continues to finish step; gold/platinum/stones jump to summary
    if (metalParsed.metal === 'silver' && style !== 'stones') step = 4;
    else step = 5;
  } else if (setId && style) step = 3;
  else if (setId) step = 2;

  return {
    setId,
    style,
    metal: metalParsed?.metal ?? null,
    goldKarat: metalParsed?.goldKarat ?? 10,
    step,
  };
}

/** Detect which quick set (if any) matches the current teeth selection. */
export function matchQuickSet(teeth: TeethMap): QuickSetId | null {
  const selected = Object.entries(teeth)
    .filter(([, s]) => s && s !== 'none')
    .map(([id]) => id)
    .sort();
  for (const set of QUICK_SETS) {
    const ids = [...set.ids].sort();
    if (
      selected.length === ids.length &&
      selected.every((id, i) => id === ids[i])
    ) {
      return set.id;
    }
  }
  return null;
}

/** If every selected tooth shares one style, return it (not stones). */
export function matchQuickStyle(teeth: TeethMap): QuickStyleId | null {
  const styles = Object.values(teeth).filter(
    (s): s is 'plain' | 'window' | 'deepcut' =>
      s === 'plain' || s === 'window' || s === 'deepcut',
  );
  if (styles.length === 0) return null;
  const first = styles[0];
  return styles.every((s) => s === first) ? first : null;
}

export function quickOrderCheckoutPath(opts: {
  metal: MetalId;
  style?: QuickStyleId | null;
  finish?: QuickFinishId | null;
  somethingElse?: boolean;
}): 'deposit' | 'quote' {
  if (opts.somethingElse) return 'quote';
  if (opts.style === 'stones') return 'quote';
  if (opts.finish && opts.finish !== 'polished') return 'quote';
  return isQuoteOnlyMetal(opts.metal) ? 'quote' : 'deposit';
}

export function estimateQuickOrder(opts: {
  setId: QuickSetId;
  style: QuickStyleId;
  metal: MetalId;
  tier: OrderTier;
  appliedSpot: number;
  /** Default local_impression (no kit). Use kit_mail for deposit summary. */
  fulfillment?: 'local_impression' | 'kit_mail' | 'dentist_scan';
}): EstimateResult {
  const def = getQuickSet(opts.setId);
  const teeth = buildQuickTeeth(opts.setId, opts.style);
  // Stones are upon request — use plating path so estimate stays quote-only.
  const metalForEstimate =
    opts.style === 'stones' ? 'plating' : opts.metal;
  return calculateEstimate({
    arch: def.arch,
    teeth,
    fulfillment: opts.fulfillment ?? 'local_impression',
    tier: opts.tier,
    appliedSpot: opts.appliedSpot,
    metal: metalForEstimate,
  });
}

/**
 * Grill / due-today / rest for the default mailed-kit path.
 * Example Top 6 plain silver: grill $300, due today $185, rest $150.
 */
export function quickOrderKitDepositSummary(opts: {
  setId: QuickSetId;
  style: QuickStyleId;
  metal: MetalId;
  tier: OrderTier;
  appliedSpot: number;
}): {
  grillCents: number;
  kitCents: number;
  dueTodayCents: number;
  restCents: number;
} | null {
  if (opts.metal !== 'silver' || opts.style === 'stones') return null;
  const est = estimateQuickOrder({
    ...opts,
    fulfillment: 'kit_mail',
  });
  if (!est.priced || est.totalCents == null || est.depositCents == null) return null;
  const grillCents = est.afterDiscountCents ?? 0;
  const kitCents = est.kitFeeCents ?? 0;
  return {
    grillCents,
    kitCents,
    dueTodayCents: est.depositCents,
    restCents: est.balanceCents ?? grillCents - (est.depositCents - kitCents),
  };
}

/** Accessible name including tooth count and price/ballpark hint for silver. */
export function quickSetAriaLabel(
  set: QuickSetDef,
  style: QuickStyleId | null,
  metal: MetalId | null,
  estimate: EstimateResult | null,
): string {
  const parts = [set.label, `${set.toothCount} teeth`];
  if (style === 'stones') {
    parts.push('upon request');
  } else if (metal && isQuoteOnlyMetal(metal)) {
    parts.push(metal === 'plating' ? 'upon request' : 'quote');
  } else if (estimate?.priced && estimate.totalCents != null) {
    parts.push(formatCents(estimate.totalCents));
  } else if (style && style !== 'stones' && metal === 'silver') {
    const unit = pricing.perTooth[style];
    if (unit != null) {
      const raw = unit * set.toothCount;
      const dollars = Math.max(raw, pricing.minimumOrder ?? raw);
      parts.push(`$${dollars}`);
    }
  }
  return parts.join(', ');
}

export function metalParamFromState(
  metal: MetalId,
  goldKarat: QuickGoldKarat,
): QuickMetalParam | null {
  if (metal === 'silver') return 'silver';
  if (metal === 'platinum') return 'platinum';
  if (metal === 'gold') return goldKarat === 14 ? '14k' : '10k';
  return null;
}
