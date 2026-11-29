/**
 * Quick-order presets for /build. Pure helpers — same teeth/prices as applying
 * the equivalent selection in the full builder.
 */
import { isQuoteOnlyMetal, pricing, type MetalId, type ToothStyle } from './pricing.config';
import {
  calculateEstimate,
  formatCents,
  type EstimateResult,
  type TeethMap,
  type ToothId,
} from './pricing';
import type { ArchChoice, OrderTier } from './pricing.config';

export type QuickSetId = 'top6' | 'top8' | 'bottom6' | '6on6' | '8on8';
export type QuickStyleId = 'plain' | 'window' | 'deepcut';
export type QuickMetalParam = 'silver' | '10k' | '14k' | 'platinum';
export type QuickGoldKarat = 10 | 14;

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
];

export function emptyTeethMap(): TeethMap {
  const map: TeethMap = {};
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
    map[`U${n}`] = 'none';
    map[`L${n}`] = 'none';
  }
  return map;
}

/** Build the same teeth map the builder would have for this set + style. */
export function buildQuickTeeth(setId: QuickSetId, style: QuickStyleId): TeethMap {
  const def = QUICK_SETS.find((s) => s.id === setId);
  if (!def) return emptyTeethMap();
  const teeth = emptyTeethMap();
  for (const id of def.ids) {
    teeth[id] = style;
  }
  return teeth;
}

export function getQuickSet(setId: QuickSetId): QuickSetDef {
  return QUICK_SETS.find((s) => s.id === setId)!;
}

export function parseQuickSetId(raw: unknown): QuickSetId | null {
  if (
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
  if (raw === 'plain' || raw === 'window' || raw === 'deepcut') return raw;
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

export type QuickDeepLink = {
  setId: QuickSetId | null;
  style: QuickStyleId | null;
  metal: MetalId | null;
  goldKarat: QuickGoldKarat;
  /** First step to show: 1 set, 2 style, 3 metal, 4 finish */
  step: 1 | 2 | 3 | 4;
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

  let step: 1 | 2 | 3 | 4 = 1;
  if (setId && style && metalParsed) step = 4;
  else if (setId && style) step = 3;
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

/** If every selected tooth shares one style, return it. */
export function matchQuickStyle(teeth: TeethMap): QuickStyleId | null {
  const styles = Object.values(teeth).filter(
    (s): s is QuickStyleId => s === 'plain' || s === 'window' || s === 'deepcut',
  );
  if (styles.length === 0) return null;
  const first = styles[0];
  return styles.every((s) => s === first) ? first : null;
}

export function quickOrderCheckoutPath(metal: MetalId): 'deposit' | 'quote' {
  return isQuoteOnlyMetal(metal) ? 'quote' : 'deposit';
}

export function estimateQuickOrder(opts: {
  setId: QuickSetId;
  style: QuickStyleId;
  metal: MetalId;
  tier: OrderTier;
  appliedSpot: number;
}): EstimateResult {
  const def = getQuickSet(opts.setId);
  const teeth = buildQuickTeeth(opts.setId, opts.style);
  return calculateEstimate({
    arch: def.arch,
    teeth,
    fulfillment: 'local_impression',
    tier: opts.tier,
    appliedSpot: opts.appliedSpot,
    metal: opts.metal,
  });
}

/** Accessible name including tooth count and price/ballpark hint for silver. */
export function quickSetAriaLabel(
  set: QuickSetDef,
  style: QuickStyleId | null,
  metal: MetalId | null,
  estimate: EstimateResult | null,
): string {
  const parts = [set.label, `${set.toothCount} teeth`];
  if (metal && isQuoteOnlyMetal(metal)) {
    parts.push(metal === 'plating' ? 'upon request' : 'quote');
  } else if (estimate?.priced && estimate.totalCents != null) {
    parts.push(formatCents(estimate.totalCents));
  } else if (style && metal === 'silver') {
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
