/**
 * Quick-order presets for /build. Pure helpers — same teeth/prices as applying
 * the equivalent selection in the full builder.
 */
import type { GoldColor, SilverFinishId } from './custom-request';
import { isQuoteOnlyMetal, pricing, type MetalId, type ToothStyle } from './pricing.config';
import {
  calculateEstimate,
  formatCents,
  silverGrillUsd,
  type EstimateResult,
  type PreciousSpecs,
  type TeethMap,
  type ToothId,
} from './pricing';
import type { ArchChoice, OrderTier } from './pricing.config';

export type QuickSetId = 'top4' | 'top6' | 'top8' | 'bottom6' | '6on6' | '8on8';
/** Tooth styles + stones (stones is quote-only, not a priced ToothStyle). */
export type QuickStyleId = 'plain' | 'window' | 'deepcut' | 'stones';
export type QuickMetalParam = 'silver' | '10k' | '14k' | '18k' | '22k' | 'platinum';
export type QuickGoldKarat = 10 | 14 | 18 | 22;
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
  { id: 'plain', label: 'Plain', description: 'Full cap, classic solid cover.' },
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
  {
    id: 'black',
    label: 'Black finish',
    description: `+$${pricing.finishAddOnUsd.black} on the silver price.`,
  },
  {
    id: 'gold_plated',
    label: 'Gold plated',
    description: `+$${pricing.finishAddOnUsd.gold_plated} on the silver price. Adds a few days. Touch-ups later are about $20.`,
  },
];

export const FINISH_WEAR_NOTE =
  'Black and gold finishes are a thin surface layer. They wear with use, fastest on edges and where it rubs. Touch-ups are about $20.';

export function emptyTeethMap(): TeethMap {
  const map: TeethMap = {};
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
    map[`U${n}`] = 'none';
    map[`L${n}`] = 'none';
  }
  return map;
}

/** Counts 0–8 per arch — midline-outward (same even mapping as Top 4 / Top 6 / Top 8). */
export const ARCH_TOOTH_COUNTS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
export type ArchToothCount = (typeof ARCH_TOOTH_COUNTS)[number];

export function isArchToothCount(n: number): n is ArchToothCount {
  return (ARCH_TOOTH_COUNTS as readonly number[]).includes(n);
}

export function clampArchToothCount(n: number): ArchToothCount {
  if (n <= 0) return 0;
  if (n >= 8) return 8;
  return n as ArchToothCount;
}

/** Step ±1; clamps at 0 and 8. */
export function stepArchToothCount(
  current: ArchToothCount,
  delta: -1 | 1,
): ArchToothCount {
  return clampArchToothCount(current + delta);
}

/**
 * Midline-outward tooth IDs for an arch.
 * Even counts reuse the preset mapping (Top 2 → 4–5, Top 4 → 3–6, …).
 * Odd counts place the extra tooth on the left of the midline.
 */
export function centeredToothIds(
  arch: 'top' | 'bottom',
  count: ArchToothCount,
): ToothId[] {
  if (count === 0) return [];
  const prefix = arch === 'top' ? 'U' : 'L';
  const leftFromMid = [4, 3, 2, 1] as const;
  const rightFromMid = [5, 6, 7, 8] as const;
  const leftCount = count - Math.floor(count / 2);
  const rightCount = Math.floor(count / 2);
  const nums = [
    ...leftFromMid.slice(0, leftCount),
    ...rightFromMid.slice(0, rightCount),
  ].sort((a, b) => a - b);
  return nums.map((n) => `${prefix}${n}` as ToothId);
}

/** How many teeth are capped on an arch. */
export function selectedArchCount(
  teeth: TeethMap,
  arch: 'top' | 'bottom',
): number {
  const prefix = arch === 'top' ? 'U' : 'L';
  return Object.entries(teeth).filter(
    ([id, s]) => id.startsWith(prefix) && s && s !== 'none',
  ).length;
}

export function archChoiceFromTeeth(teeth: TeethMap): ArchChoice {
  const top = selectedArchCount(teeth, 'top');
  const bottom = selectedArchCount(teeth, 'bottom');
  if (top > 0 && bottom > 0) return 'both';
  if (bottom > 0) return 'bottom';
  return 'top';
}

/** Toggle a tooth on/off using the quick style (stones → plain caps). */
export function toggleToothInMap(
  teeth: TeethMap,
  id: ToothId,
  style: QuickStyleId,
): TeethMap {
  const next: TeethMap = { ...emptyTeethMap(), ...teeth };
  const toothStyle = toothStyleForQuickStyle(style);
  if (next[id] && next[id] !== 'none') next[id] = 'none';
  else next[id] = toothStyle;
  return next;
}

/** Re-apply a quick style onto already-selected teeth (keep selection mask). */
export function restyleTeethMap(
  teeth: TeethMap,
  style: QuickStyleId,
): TeethMap {
  const toothStyle = toothStyleForQuickStyle(style);
  const next = emptyTeethMap();
  for (const [id, s] of Object.entries(teeth)) {
    next[id as ToothId] = s && s !== 'none' ? toothStyle : 'none';
  }
  return next;
}

/**
 * Confirm-step 3D mounts only on the final quick-order step (not earlier).
 * Used by UI and tests — keep in sync with QuickOrderFlow.
 */
export function shouldMountQuickConfirmPreview(
  step: number,
  somethingElse: boolean,
): boolean {
  return step === 5 && !somethingElse;
}

export function archFromCounts(
  top: ArchToothCount,
  bottom: ArchToothCount,
): ArchChoice {
  if (top > 0 && bottom > 0) return 'both';
  if (bottom > 0) return 'bottom';
  return 'top';
}

export function countsForQuickSet(setId: QuickSetId): {
  top: ArchToothCount;
  bottom: ArchToothCount;
} {
  const def = getQuickSet(setId);
  const top = def.ids.filter((id) => id.startsWith('U')).length;
  const bottom = def.ids.filter((id) => id.startsWith('L')).length;
  return {
    top: isArchToothCount(top) ? top : 0,
    bottom: isArchToothCount(bottom) ? bottom : 0,
  };
}

export function matchQuickSetFromCounts(
  top: ArchToothCount,
  bottom: ArchToothCount,
): QuickSetId | null {
  const ids = [
    ...centeredToothIds('top', top),
    ...centeredToothIds('bottom', bottom),
  ].sort();
  for (const set of QUICK_SETS) {
    const setIds = [...set.ids].sort();
    if (
      ids.length === setIds.length &&
      ids.every((id, i) => id === setIds[i])
    ) {
      return set.id;
    }
  }
  return null;
}

export function labelForCounts(top: ArchToothCount, bottom: ArchToothCount): string {
  const matched = matchQuickSetFromCounts(top, bottom);
  if (matched) return getQuickSet(matched).label;
  if (top > 0 && bottom > 0) return `${top} on ${bottom}`;
  if (top > 0) return `Top ${top}`;
  if (bottom > 0) return `Bottom ${bottom}`;
  return 'Custom';
}

/** Infer centered counts from a teeth map (null if not a midline-outward selection). */
export function countsFromTeeth(teeth: TeethMap): {
  top: ArchToothCount;
  bottom: ArchToothCount;
} | null {
  const selected = (prefix: 'U' | 'L') =>
    Object.entries(teeth)
      .filter(([id, s]) => id.startsWith(prefix) && s && s !== 'none')
      .map(([id]) => id)
      .sort();
  const topSel = selected('U');
  const bottomSel = selected('L');
  let top: ArchToothCount | null = null;
  let bottom: ArchToothCount | null = null;
  for (const n of ARCH_TOOTH_COUNTS) {
    const ids = centeredToothIds('top', n).map(String).sort();
    if (
      topSel.length === ids.length &&
      topSel.every((id, i) => id === ids[i])
    ) {
      top = n;
    }
    const lids = centeredToothIds('bottom', n).map(String).sort();
    if (
      bottomSel.length === lids.length &&
      bottomSel.every((id, i) => id === lids[i])
    ) {
      bottom = n;
    }
  }
  if (top == null || bottom == null) return null;
  return { top, bottom };
}

/** Tooth style applied to the set (stones uses plain caps underneath). */
export function toothStyleForQuickStyle(style: QuickStyleId): ToothStyle {
  if (style === 'stones') return 'plain';
  return style;
}

export function buildTeethFromCounts(
  top: ArchToothCount,
  bottom: ArchToothCount,
  style: QuickStyleId,
): TeethMap {
  const teeth = emptyTeethMap();
  const toothStyle = toothStyleForQuickStyle(style);
  for (const id of centeredToothIds('top', top)) teeth[id] = toothStyle;
  for (const id of centeredToothIds('bottom', bottom)) teeth[id] = toothStyle;
  return teeth;
}

/** Build the same teeth map the builder would have for this set + style. */
export function buildQuickTeeth(setId: QuickSetId, style: QuickStyleId): TeethMap {
  const { top, bottom } = countsForQuickSet(setId);
  return buildTeethFromCounts(top, bottom, style);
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
  if (raw === '18k') return { metal: 'gold', goldKarat: 18 };
  if (raw === '22k') return { metal: 'gold', goldKarat: 22 };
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
  cuts?: readonly string[] | null;
}): 'deposit' | 'quote' {
  if (opts.somethingElse) return 'quote';
  if (opts.style === 'stones') return 'quote';
  if (
    (opts.metal === 'gold' || opts.metal === 'platinum') &&
    (opts.style === 'window' ||
      opts.style === 'deepcut' ||
      (opts.cuts != null && opts.cuts.length > 0))
  ) {
    return 'quote';
  }
  return isQuoteOnlyMetal(opts.metal) ? 'quote' : 'deposit';
}

export function estimateQuickOrder(opts: {
  setId?: QuickSetId | null;
  topCount?: ArchToothCount;
  bottomCount?: ArchToothCount;
  style: QuickStyleId;
  metal: MetalId;
  tier: OrderTier;
  appliedSpot: number;
  /** Default dentist_scan (grill only, no kit materials). */
  fulfillment?: 'local_impression' | 'kit_mail' | 'dentist_scan';
  goldKarat?: QuickGoldKarat;
  finish?: 'polished' | 'black' | 'gold_plated' | null;
  hasCuts?: boolean;
  preciousSpecs?: PreciousSpecs;
}): EstimateResult {
  let arch: ArchChoice;
  let teeth: TeethMap;
  if (opts.setId) {
    const def = getQuickSet(opts.setId);
    arch = def.arch;
    teeth = buildQuickTeeth(opts.setId, opts.style);
  } else {
    const top = opts.topCount ?? 0;
    const bottom = opts.bottomCount ?? 0;
    arch = archFromCounts(top, bottom);
    teeth = buildTeethFromCounts(top, bottom, opts.style);
  }
  return calculateEstimate({
    arch,
    teeth,
    fulfillment: opts.fulfillment ?? 'dentist_scan',
    tier: opts.tier,
    appliedSpot: opts.appliedSpot,
    metal: opts.metal,
    karat: opts.goldKarat,
    finish: opts.finish,
    hasCuts: opts.hasCuts,
    stones: opts.style === 'stones',
    preciousSpecs: opts.preciousSpecs,
  });
}

/** Estimate from an arbitrary teeth map (confirm-step toggles / builder sync). */
export function estimateQuickOrderFromTeeth(opts: {
  teeth: TeethMap;
  style: QuickStyleId;
  metal: MetalId;
  tier: OrderTier;
  appliedSpot: number;
  fulfillment?: 'local_impression' | 'kit_mail' | 'dentist_scan';
  goldKarat?: QuickGoldKarat;
  finish?: 'polished' | 'black' | 'gold_plated' | null;
  hasCuts?: boolean;
  preciousSpecs?: PreciousSpecs;
}): EstimateResult {
  return calculateEstimate({
    arch: archChoiceFromTeeth(opts.teeth),
    teeth: opts.teeth,
    fulfillment: opts.fulfillment ?? 'dentist_scan',
    tier: opts.tier,
    appliedSpot: opts.appliedSpot,
    metal: opts.metal,
    karat: opts.goldKarat,
    finish: opts.finish,
    hasCuts: opts.hasCuts,
    stones: opts.style === 'stones',
    preciousSpecs: opts.preciousSpecs,
  });
}

/**
 * Grill / due-today / rest for the default mailed-kit path.
 * Example Top 6 plain silver: grill $320, due today $185, rest $160.
 */
export function quickOrderKitDepositSummary(opts: {
  setId?: QuickSetId | null;
  topCount?: ArchToothCount;
  bottomCount?: ArchToothCount;
  style: QuickStyleId;
  metal: MetalId;
  tier: OrderTier;
  appliedSpot: number;
  goldKarat?: QuickGoldKarat;
  finish?: 'polished' | 'black' | 'gold_plated' | null;
  hasCuts?: boolean;
  preciousSpecs?: PreciousSpecs;
}): {
  grillCents: number;
  kitCents: number;
  dueTodayCents: number;
  restCents: number;
} | null {
  if (opts.style === 'stones') return null;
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
  } else if (style && metal === 'silver') {
    const dollars = silverGrillUsd(set.toothCount, style === 'deepcut' ? set.toothCount : 0);
    if (dollars != null) parts.push(`$${dollars}`);
  }
  return parts.join(', ');
}

export function metalParamFromState(
  metal: MetalId,
  goldKarat: QuickGoldKarat,
): QuickMetalParam | null {
  if (metal === 'silver') return 'silver';
  if (metal === 'platinum') return 'platinum';
  if (metal === 'gold') {
    if (goldKarat === 14) return '14k';
    if (goldKarat === 18) return '18k';
    if (goldKarat === 22) return '22k';
    return '10k';
  }
  return null;
}
