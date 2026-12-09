import {
  pricing,
  DWT_IN_GRAMS,
  normalizeMetalId,
  isQuoteOnlyMetal,
  type ArchChoice,
  type MetalId,
  type OrderTier,
  type ToothStyle,
} from './pricing.config';
import { costs } from './costs.config';

export type ToothId =
  | `U${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`
  | `L${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export type TeethMap = Partial<Record<ToothId, ToothStyle>>;

export type PriceSnapshot = {
  appliedSpot: number;
  spotReference: number;
  unitPricesUsd: Partial<Record<'plain' | 'window' | 'deepcut', number>>;
  metalAdjustUsd: Partial<Record<'plain' | 'window' | 'deepcut', number>>;
  metalId: MetalId;
  platingFeePerToothUsd: number;
  tier: OrderTier;
  foundingDiscountPercent: number | null;
  kitFeeUsd: number | null;
  minimumOrderUsd: number | null;
  frozenAt: string;
};

export type FulfillmentChoice = 'kit_mail' | 'local_impression' | 'dentist_scan';

export type PreciousKarat = 10 | 14 | 18 | 22;

export type PreciousMetalSpec = { perCm3: number; base: number; multiplier: number };

export type PreciousSpecs = {
  gold10k: PreciousMetalSpec;
  gold14k: PreciousMetalSpec;
  gold18k: PreciousMetalSpec;
  gold22k: PreciousMetalSpec;
  platinum: PreciousMetalSpec;
};

export type EstimateInput = {
  arch: ArchChoice;
  teeth: TeethMap;
  fulfillment: FulfillmentChoice;
  tier: OrderTier;
  /** Spot currently applied to live prices (from settings). */
  appliedSpot: number;
  /** Customer metal choice. Defaults to silver. */
  metal?: MetalId;
  /** Admin manual total in cents. Replaces the calculated grill price. */
  priceOverrideCents?: number | null;
  /** Karat when metal is gold. Default 10. */
  karat?: PreciousKarat;
  /** Silver finish. Adds the flat fee when metal is silver. */
  finish?: 'polished' | 'black' | 'gold_plated' | null;
  /** Cuts and textures: +$5 a tooth, capped at $40. */
  hasCuts?: boolean;
  /** Stones stay a quote. */
  stones?: boolean;
  /**
   * Server-loaded foundry rates. When omitted, gold and platinum use the file defaults.
   * Deposit checkout always passes the stored rates and ignores any client total.
   */
  preciousSpecs?: PreciousSpecs;
};

export function defaultPreciousSpecs(): PreciousSpecs {
  const p = pricing.precious;
  return {
    gold10k: { ...p.gold10k },
    gold14k: { ...p.gold14k },
    gold18k: { ...p.gold18k },
    gold22k: { ...p.gold22k },
    platinum: { ...p.platinum },
  };
}

/** Whether this fulfillment path includes the kit-materials fee in the deposit. */
export function fulfillmentChargesKitFee(fulfillment: FulfillmentChoice): boolean {
  return (pricing.kitFeeFulfillments as readonly string[]).includes(fulfillment);
}

export type EstimateResult = {
  priced: boolean;
  /** True when metal is quote-only (solid gold) and no manual override. */
  quoteOnly: boolean;
  currency: string;
  tier: OrderTier;
  metalId: MetalId;
  platingFeePerToothUsd: number;
  platingFeeCents: number | null;
  unitPricesUsd: Partial<Record<'plain' | 'window' | 'deepcut', number>>;
  metalAdjustUsd: Partial<Record<'plain' | 'window' | 'deepcut', number>>;
  toothSubtotalCents: number | null;
  /** Regular (pre-discount) tooth subtotal. */
  regularToothSubtotalCents: number | null;
  foundingDiscountCents: number | null;
  /**
   * Grill total after founding discount, before minimum clamp.
   * Useful for explaining why the minimum order line appears.
   */
  preMinimumCents: number | null;
  afterDiscountCents: number | null;
  minimumApplied: boolean;
  kitFeeCents: number | null;
  totalCents: number | null;
  depositCents: number | null;
  balanceCents: number | null;
  selectedToothCount: number;
  displayLabel: string;
  priceSnapshot: PriceSnapshot | null;
  /** Shown on gold/platinum window, deep cut, or cuts. Not a checkout price. */
  ballparkUsd?: number | null;
  /** Admin quote email. Not shown to customers. */
  quoteRule?: string | null;
};

const STYLE_KEYS = ['plain', 'window', 'deepcut'] as const;

export function toothIdsForArch(arch: ArchChoice): ToothId[] {
  const top = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `U${n}` as ToothId);
  const bottom = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `L${n}` as ToothId);
  if (arch === 'top') return top;
  if (arch === 'bottom') return bottom;
  return [...top, ...bottom];
}

export function isPricedStyle(style: ToothStyle): style is 'plain' | 'window' | 'deepcut' {
  return style === 'plain' || style === 'window' || style === 'deepcut';
}

export function usdToCents(usd: number): number {
  return Math.round(usd * 100);
}

export function roundTo(value: number, stepUsd: number): number {
  if (stepUsd <= 0) return value;
  return Math.round(value / stepUsd) * stepUsd;
}

/** Foundry metal charge per DWT at a given spot ($/oz). */
export function ratePerDwt(spot: number): number {
  const { factor, fabPerDwt } = pricing.metal.foundry;
  return spot * factor + fabPerDwt;
}

export function dwtPerTooth(style: 'plain' | 'window' | 'deepcut'): number | null {
  const grams = pricing.metal.gramsPerTooth[style];
  if (grams === null) return null;
  return (grams * (1 + pricing.metal.sprueAllowance)) / DWT_IN_GRAMS;
}

/** Per-tooth foundry cost in USD at spot. Null if grams unset. */
export function foundryCostPerTooth(
  style: 'plain' | 'window' | 'deepcut',
  spot: number,
): number | null {
  const dwt = dwtPerTooth(style);
  if (dwt === null) return null;
  return dwt * ratePerDwt(spot) + pricing.metal.foundry.perPiece;
}

/**
 * Metal pass-through adjustment vs reference spot.
 * Returns 0 when grams are unset (base prices still usable).
 * Applies minChangePerToothUsd gate when computing live adjust from appliedSpot.
 */
export function metalAdjustUsd(
  style: 'plain' | 'window' | 'deepcut',
  appliedSpot: number,
  opts?: { enforceMinChange?: boolean },
): number {
  if (!pricing.metal.passThrough.enabled) return 0;

  const atApplied = foundryCostPerTooth(style, appliedSpot);
  const atRef = foundryCostPerTooth(style, pricing.metal.spotReference);
  if (atApplied === null || atRef === null) return 0;

  let adjust = atApplied - atRef;
  const { minChangePerToothUsd, roundToUsd } = pricing.metal.passThrough;

  if (opts?.enforceMinChange !== false && Math.abs(adjust) < minChangePerToothUsd) {
    return 0;
  }

  return roundTo(adjust, roundToUsd);
}

/**
 * Customer silver price for a set.
 * Window counts the same as plain. Each deep-cut tooth adds deepCutPerToothUsd,
 * capped at deepCutCapUsd. Returns null when the tooth count is outside the schedule.
 */
export function silverGrillUsd(toothCount: number, deepCutCount: number): number | null {
  if (toothCount <= 0) return 0;
  if (!Number.isInteger(toothCount) || toothCount >= pricing.silverByToothCount.length) {
    return null;
  }
  const base = pricing.silverByToothCount[toothCount];
  const deep = Math.max(0, Math.min(deepCutCount, toothCount));
  const extra = Math.min(pricing.deepCutCapUsd, deep * pricing.deepCutPerToothUsd);
  return base + extra;
}

/** Cuts and textures. Same dollars as a silver deep cut, on top of the metal price. */
export function surfaceAddOnUsd(toothCount: number): number {
  if (!Number.isInteger(toothCount) || toothCount <= 0) return 0;
  return Math.min(
    pricing.deepCutCapUsd,
    toothCount * pricing.deepCutPerToothUsd,
  );
}

function preciousRate(
  metal: 'gold' | 'platinum',
  karat: PreciousKarat,
  specs?: PreciousSpecs,
) {
  const table = specs ?? defaultPreciousSpecs();
  if (metal === 'platinum') return table.platinum;
  if (karat === 14) return table.gold14k;
  if (karat === 18) return table.gold18k;
  if (karat === 22) return table.gold22k;
  return table.gold10k;
}

/**
 * Instant gold or platinum price for average-size teeth.
 * Window uses the plain volume. Deep-cut teeth use that volume × 1.17.
 */
export function preciousCastingUsd(opts: {
  metal: 'gold' | 'platinum';
  karat?: PreciousKarat;
  toothCount: number;
  deepCutCount?: number;
  specs?: PreciousSpecs;
}): number | null {
  const toothCount = opts.toothCount;
  if (!Number.isInteger(toothCount) || toothCount <= 0) return null;
  const deep = Math.min(toothCount, Math.max(0, opts.deepCutCount ?? 0));
  const plain = toothCount - deep;
  const vol = pricing.precious.volumePerToothCm3;
  const volume = plain * vol + deep * vol * pricing.precious.deepCutVolumeFactor;
  const spec = preciousRate(opts.metal, opts.karat ?? 10, opts.specs);
  return Math.round((spec.perCm3 * volume + spec.base) * 100) / 100;
}

export function preciousGrillUsd(opts: {
  metal: 'gold' | 'platinum';
  karat?: PreciousKarat;
  toothCount: number;
  deepCutCount?: number;
  specs?: PreciousSpecs;
}): number | null {
  const toothCount = opts.toothCount;
  if (!Number.isInteger(toothCount) || toothCount < 0) return null;
  if (toothCount === 0) return 0;
  const casting = preciousCastingUsd(opts);
  if (casting == null) return null;
  const spec = preciousRate(opts.metal, opts.karat ?? 10, opts.specs);
  const raw = Math.max(
    casting * spec.multiplier,
    casting + pricing.precious.floorAddUsd,
  );
  const step = pricing.precious.roundToUsd;
  return Math.round(raw / step) * step;
}

export type PreciousStyleQuote = {
  rule: string;
  castingUsd: number;
  priceUsd: number;
};

/**
 * Gold and platinum window, deep cut, or cuts stay a quote.
 * The ballpark uses the same math as checkout, then we email a price.
 * Plain sets return null (those check out).
 */
export function preciousStyleQuote(opts: {
  metal: 'gold' | 'platinum';
  karat?: PreciousKarat;
  toothCount: number;
  deepCutCount?: number;
  windowCount?: number;
  hasCuts?: boolean;
  specs?: PreciousSpecs;
}): PreciousStyleQuote | null {
  const toothCount = opts.toothCount;
  const deepCutCount = Math.max(0, opts.deepCutCount ?? 0);
  const windowCount = Math.max(0, opts.windowCount ?? 0);
  const hasCuts = Boolean(opts.hasCuts);
  if (toothCount <= 0) return null;
  if (windowCount <= 0 && deepCutCount <= 0 && !hasCuts) return null;
  const plainPrice = preciousGrillUsd({
    metal: opts.metal,
    karat: opts.karat,
    toothCount,
    deepCutCount,
    specs: opts.specs,
  });
  if (plainPrice == null) return null;
  const priceUsd = plainPrice + (hasCuts ? surfaceAddOnUsd(toothCount) : 0);
  const castingUsd =
    preciousCastingUsd({
      metal: opts.metal,
      karat: opts.karat,
      toothCount,
      deepCutCount,
      specs: opts.specs,
    }) ?? 0;
  const rules: string[] = [];
  if (windowCount > 0) rules.push('window: price as plain');
  if (deepCutCount > 0) {
    rules.push('deep cut: plain casting × 1.17, then the checkout rule');
  }
  if (hasCuts) rules.push('cuts and textures: +$5 a tooth, up to $40');
  return { rule: rules.join('. '), castingUsd, priceUsd };
}

/** True when this design must be Save & request quote. Silver styles stay false. */
export function metalStyleNeedsQuote(opts: {
  metal: MetalId;
  teeth: TeethMap;
  hasCuts?: boolean;
}): boolean {
  if (opts.metal !== 'gold' && opts.metal !== 'platinum') return false;
  if (opts.hasCuts) return true;
  return Object.values(opts.teeth).some(
    (style) => style === 'window' || style === 'deepcut',
  );
}

/** Live unit price in USD for a style at appliedSpot. Null while per-tooth rates are unset. */
export function unitPriceUsd(
  style: 'plain' | 'window' | 'deepcut',
  appliedSpot: number,
): number | null {
  const base = pricing.perTooth[style];
  if (base === null) return null;
  const adjust = metalAdjustUsd(style, appliedSpot);
  return roundTo(base + adjust, pricing.metal.passThrough.roundToUsd);
}

/**
 * Whether spot has moved far enough to alert.
 * Customer prices do not change from this. Admin "Apply" is separate.
 */
export function shouldRepriceAppliedSpot(
  latestSpot: number,
  appliedSpot: number,
): boolean {
  if (!pricing.metal.passThrough.enabled) return false;
  if (appliedSpot <= 0) return true;
  const pct = (Math.abs(latestSpot - appliedSpot) / appliedSpot) * 100;
  return pct >= pricing.metal.passThrough.repriceBandPct;
}

/**
 * Pending per-tooth adjustments if we applied `candidateSpot` now.
 */
export function pendingAdjustments(candidateSpot: number): Record<
  'plain' | 'window' | 'deepcut',
  { adjustUsd: number; unitUsd: number | null; foundryUsd: number | null }
> {
  const out = {} as Record<
    'plain' | 'window' | 'deepcut',
    { adjustUsd: number; unitUsd: number | null; foundryUsd: number | null }
  >;
  for (const style of STYLE_KEYS) {
    const adjustUsd = metalAdjustUsd(style, candidateSpot);
    const base = pricing.perTooth[style];
    out[style] = {
      adjustUsd,
      unitUsd:
        base === null
          ? null
          : roundTo(base + adjustUsd, pricing.metal.passThrough.roundToUsd),
      foundryUsd: foundryCostPerTooth(style, candidateSpot),
    };
  }
  return out;
}

function platingFeePerToothUsd(_metalId: MetalId): number {
  // Gold plating is quote-only; no automatic per-tooth fee at checkout.
  return 0;
}

/** Live unit price for checkout metals (silver). Quote-only metals return null. */
export function unitPriceForMetalUsd(
  style: 'plain' | 'window' | 'deepcut',
  appliedSpot: number,
  metalId: MetalId = 'silver',
): number | null {
  if (isQuoteOnlyMetal(metalId)) return null;
  const base = unitPriceUsd(style, appliedSpot);
  if (base === null) return null;
  return roundTo(base + platingFeePerToothUsd(metalId), pricing.metal.passThrough.roundToUsd);
}

function unpricedResult(
  partial: Partial<EstimateResult> & {
    tier: OrderTier;
    selectedToothCount: number;
    metalId?: MetalId;
  },
): EstimateResult {
  const metalId = partial.metalId ?? 'silver';
  const quoteOnly = isQuoteOnlyMetal(metalId);
  return {
    priced: false,
    currency: pricing.currency,
    platingFeePerToothUsd: platingFeePerToothUsd(metalId),
    platingFeeCents: null,
    unitPricesUsd: {},
    metalAdjustUsd: {},
    toothSubtotalCents: null,
    regularToothSubtotalCents: null,
    foundingDiscountCents: null,
    preMinimumCents: null,
    afterDiscountCents: null,
    minimumApplied: false,
    kitFeeCents: null,
    totalCents: null,
    depositCents: null,
    balanceCents: null,
    displayLabel: 'Quoted per order',
    priceSnapshot: null,
    ...partial,
    metalId,
    quoteOnly: partial.quoteOnly ?? quoteOnly,
  };
}

/**
 * How many more plain (cheapest) teeth are needed so the post-discount
 * subtotal clears the minimum order. Returns 0 when already clear / empty.
 */
export function teethToPassMinimum(
  estimate: Pick<EstimateResult, 'minimumApplied' | 'tier' | 'selectedToothCount'>,
): number {
  if (!estimate.minimumApplied || estimate.selectedToothCount === 0) return 0;
  if (pricing.minimumOrder === null) return 0;
  const minCents = usdToCents(pricing.minimumOrder);
  const discountPercent =
    estimate.tier === 'founding' &&
    pricing.foundingDiscountEnabled &&
    pricing.founding.enabled &&
    pricing.founding.discountPercent != null
      ? pricing.founding.discountPercent
      : 0;

  const room = pricing.silverByToothCount.length - 1 - estimate.selectedToothCount;
  for (let add = 1; add <= room; add += 1) {
    const usd = silverGrillUsd(estimate.selectedToothCount + add, 0);
    if (usd == null) return 0;
    const regular = usdToCents(usd);
    const discount = Math.round((regular * discountPercent) / 100);
    if (regular - discount >= minCents) return add;
  }
  return 0;
}

/**
 * Pure estimate — client UI and server checkout.
 * Server recomputes; never trust a client-sent total.
 */
export function calculateEstimate(input: EstimateInput): EstimateResult {
  const { tier, appliedSpot } = input;
  const metalId = normalizeMetalId(input.metal);
  const plateUsd = platingFeePerToothUsd(metalId);

  if (input.stones) {
    const selectedToothCount = Object.values(input.teeth).filter(
      (style) => style && style !== 'none',
    ).length;
    return unpricedResult({
      tier,
      metalId,
      quoteOnly: true,
      selectedToothCount,
      displayLabel: 'Upon request',
    });
  }

  // Admin manual total. Deposit is still the deposit percent. Kit is not added.
  if (input.priceOverrideCents != null) {
    const totalCents = input.priceOverrideCents;
    const depositCents = Math.round((totalCents * pricing.depositPercent) / 100);
    const snapshot: PriceSnapshot = {
      appliedSpot,
      spotReference: pricing.metal.spotReference,
      unitPricesUsd: {},
      metalAdjustUsd: {},
      metalId,
      platingFeePerToothUsd: plateUsd,
      tier,
      foundingDiscountPercent: null,
      kitFeeUsd: null,
      minimumOrderUsd: pricing.minimumOrder,
      frozenAt: new Date().toISOString(),
    };
    return {
      priced: true,
      quoteOnly: false,
      currency: pricing.currency,
      tier,
      metalId,
      platingFeePerToothUsd: plateUsd,
      platingFeeCents: 0,
      unitPricesUsd: {},
      metalAdjustUsd: {},
      toothSubtotalCents: totalCents,
      regularToothSubtotalCents: totalCents,
      foundingDiscountCents: 0,
      preMinimumCents: totalCents,
      afterDiscountCents: totalCents,
      minimumApplied: false,
      kitFeeCents: 0,
      totalCents,
      depositCents,
      balanceCents: totalCents - depositCents,
      selectedToothCount: 0,
      displayLabel: formatCents(totalCents),
      priceSnapshot: snapshot,
    };
  }

  // Quote-only metals with no override — never Stripe-priced online
  if (isQuoteOnlyMetal(metalId)) {
    const allowed = new Set(toothIdsForArch(input.arch));
    let selectedToothCount = 0;
    for (const [id, style] of Object.entries(input.teeth) as [ToothId, ToothStyle][]) {
      if (!allowed.has(id)) continue;
      if (!style || style === 'none') continue;
      selectedToothCount += 1;
    }
    return unpricedResult({
      tier,
      metalId,
      quoteOnly: true,
      selectedToothCount,
      displayLabel: 'Quoted per order',
    });
  }

  const allowed = new Set(toothIdsForArch(input.arch));
  const unitPricesUsd: Partial<Record<'plain' | 'window' | 'deepcut', number>> = {};
  const metalAdj: Partial<Record<'plain' | 'window' | 'deepcut', number>> = {};

  for (const style of STYLE_KEYS) {
    const unit = unitPriceForMetalUsd(style, appliedSpot, metalId);
    if (unit !== null) unitPricesUsd[style] = unit;
    metalAdj[style] = metalAdjustUsd(style, appliedSpot);
  }

  let selectedToothCount = 0;
  let deepCutCount = 0;
  let windowCount = 0;
  let missingUnit = false;

  for (const [id, style] of Object.entries(input.teeth) as [ToothId, ToothStyle][]) {
    if (!allowed.has(id)) continue;
    if (!style || style === 'none') continue;
    selectedToothCount += 1;
    if (!isPricedStyle(style)) {
      missingUnit = true;
      continue;
    }
    if (style === 'deepcut') deepCutCount += 1;
    if (style === 'window') windowCount += 1;
  }

  if (
    !missingUnit &&
    (metalId === 'gold' || metalId === 'platinum') &&
    metalStyleNeedsQuote({
      metal: metalId,
      teeth: input.teeth,
      hasCuts: input.hasCuts,
    })
  ) {
    const quoted = preciousStyleQuote({
      metal: metalId,
      karat: input.karat ?? 10,
      toothCount: selectedToothCount,
      deepCutCount,
      windowCount,
      hasCuts: input.hasCuts,
      specs: input.preciousSpecs,
    });
    if (quoted) {
      return unpricedResult({
        tier,
        metalId,
        quoteOnly: true,
        selectedToothCount,
        unitPricesUsd,
        metalAdjustUsd: metalAdj,
        displayLabel: `Ballpark ${formatUsd(quoted.priceUsd)}`,
        ballparkUsd: quoted.priceUsd,
        quoteRule: quoted.rule,
      });
    }
  }

  let grillUsd: number | null = null;
  if (!missingUnit) {
    if (metalId === 'gold' || metalId === 'platinum') {
      grillUsd = preciousGrillUsd({
        metal: metalId,
        karat: input.karat ?? 10,
        toothCount: selectedToothCount,
        deepCutCount: 0,
        specs: input.preciousSpecs,
      });
    } else {
      grillUsd = silverGrillUsd(selectedToothCount, deepCutCount);
      if (grillUsd != null && metalId === 'plating') {
        grillUsd += pricing.finishAddOnUsd.gold_plated;
      } else if (
        grillUsd != null &&
        metalId === 'silver' &&
        input.finish &&
        input.finish !== 'polished'
      ) {
        grillUsd += pricing.finishAddOnUsd[input.finish];
      }
    }
    if (grillUsd != null && input.hasCuts) {
      grillUsd += surfaceAddOnUsd(selectedToothCount);
    }
  }
  if (grillUsd === null) missingUnit = true;

  const platingFeeCents = usdToCents(plateUsd * selectedToothCount);

  // Empty design: show $0 (not "Quoted per order")
  if (!missingUnit && selectedToothCount === 0) {
    return {
      priced: true,
      quoteOnly: false,
      currency: pricing.currency,
      tier,
      metalId,
      platingFeePerToothUsd: plateUsd,
      platingFeeCents: 0,
      unitPricesUsd,
      metalAdjustUsd: metalAdj,
      toothSubtotalCents: 0,
      regularToothSubtotalCents: 0,
      foundingDiscountCents: 0,
      preMinimumCents: 0,
      afterDiscountCents: 0,
      minimumApplied: false,
      kitFeeCents: 0,
      totalCents: 0,
      depositCents: 0,
      balanceCents: 0,
      selectedToothCount: 0,
      displayLabel: formatCents(0),
      priceSnapshot: null,
    };
  }

  if (missingUnit) {
    return unpricedResult({
      tier,
      metalId,
      selectedToothCount,
      unitPricesUsd,
      metalAdjustUsd: metalAdj,
      platingFeeCents,
      kitFeeCents: fulfillmentChargesKitFee(input.fulfillment)
        ? pricing.kitFee != null
          ? usdToCents(pricing.kitFee)
          : null
        : 0,
    });
  }

  const regularToothSubtotalCents = usdToCents(grillUsd ?? 0);
  let foundingDiscountCents = 0;

  if (
    tier === 'founding' &&
    pricing.foundingDiscountEnabled &&
    pricing.founding.enabled
  ) {
    if (pricing.founding.discountPercent === null) {
      return unpricedResult({
        tier,
        metalId,
        selectedToothCount,
        unitPricesUsd,
        metalAdjustUsd: metalAdj,
        platingFeeCents,
        toothSubtotalCents: regularToothSubtotalCents,
        regularToothSubtotalCents,
      });
    }
    foundingDiscountCents = Math.round(
      (regularToothSubtotalCents * pricing.founding.discountPercent) / 100,
    );
  }

  const preMinimumCents = regularToothSubtotalCents - foundingDiscountCents;
  let afterDiscountCents = preMinimumCents;
  let minimumApplied = false;

  if (pricing.minimumOrder !== null) {
    const minCents = usdToCents(pricing.minimumOrder);
    if (afterDiscountCents < minCents) {
      afterDiscountCents = minCents;
      minimumApplied = true;
    }
  }

  let kitFeeCents = 0;
  if (fulfillmentChargesKitFee(input.fulfillment)) {
    if (pricing.kitFee === null) {
      return unpricedResult({
        tier,
        metalId,
        selectedToothCount,
        unitPricesUsd,
        metalAdjustUsd: metalAdj,
        platingFeeCents,
        toothSubtotalCents: regularToothSubtotalCents,
        regularToothSubtotalCents,
        foundingDiscountCents,
        afterDiscountCents,
        minimumApplied,
        kitFeeCents: null,
      });
    }
    kitFeeCents = usdToCents(pricing.kitFee);
  }

  /**
   * Deposit = deposit% of grill + kit fee when we provide kit materials.
   * Balance = other deposit% of grill (kit is never part of balance).
   * kitCreditedToBalance true: customer total = grill only (legacy).
   * kitCreditedToBalance false: customer total = grill + kit.
   */
  const totalCents = pricing.kitCreditedToBalance
    ? afterDiscountCents
    : afterDiscountCents + kitFeeCents;
  const baseDeposit = Math.round((afterDiscountCents * pricing.depositPercent) / 100);
  const depositCents = baseDeposit + kitFeeCents;
  const balanceCents = totalCents - depositCents;

  const snapshot: PriceSnapshot = {
    appliedSpot,
    spotReference: pricing.metal.spotReference,
    unitPricesUsd,
    metalAdjustUsd: metalAdj,
    metalId,
    platingFeePerToothUsd: plateUsd,
    tier,
    foundingDiscountPercent:
      tier === 'founding' && pricing.foundingDiscountEnabled
        ? pricing.founding.discountPercent
        : null,
    kitFeeUsd: fulfillmentChargesKitFee(input.fulfillment) ? pricing.kitFee : 0,
    minimumOrderUsd: pricing.minimumOrder,
    frozenAt: new Date().toISOString(),
  };

  return {
    priced: true,
    quoteOnly: false,
    currency: pricing.currency,
    tier,
    metalId,
    platingFeePerToothUsd: plateUsd,
    platingFeeCents,
    unitPricesUsd,
    metalAdjustUsd: metalAdj,
    toothSubtotalCents: regularToothSubtotalCents,
    regularToothSubtotalCents,
    foundingDiscountCents,
    preMinimumCents,
    afterDiscountCents,
    minimumApplied,
    kitFeeCents,
    totalCents,
    depositCents,
    balanceCents,
    selectedToothCount,
    displayLabel: formatCents(totalCents),
    priceSnapshot: snapshot,
  };
}

export function formatCents(cents: number | null | undefined, currency = 'usd'): string {
  if (cents === null || cents === undefined) return 'Quoted per order';
  const dollars = cents / 100;
  const whole = Number.isInteger(dollars);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(dollars);
}

export function formatUsd(usd: number | null | undefined): string {
  if (usd === null || usd === undefined) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(usd);
}

/** Admin margin: foundry + internal costs. */
export function estimateOrderCost(
  teeth: TeethMap,
  fulfillment: FulfillmentChoice,
  appliedSpot: number,
  totalCents: number | null,
) {
  let foundryUsd = 0;
  let missingFoundry = false;
  let toothCount = 0;

  for (const style of Object.values(teeth)) {
    if (!style || style === 'none') continue;
    if (!isPricedStyle(style)) continue;
    toothCount += 1;
    const c = foundryCostPerTooth(style, appliedSpot);
    if (c === null) missingFoundry = true;
    else foundryUsd += c;
  }

  const hasArch = toothCount > 0;
  const resin = hasArch ? costs.resinPerArchUsd : 0;
  const kit = fulfillmentChargesKitFee(fulfillment) ? costs.kitCostUsd : 0;
  const shipping = costs.shippingUsd;

  const parts: Array<number | null> = [
    missingFoundry ? null : foundryUsd,
    resin,
    kit,
    shipping,
  ];

  let stripeFee: number | null = null;
  if (
    totalCents != null &&
    costs.stripeFeeRate != null &&
    costs.stripeFeeFixedUsd != null
  ) {
    stripeFee = (totalCents / 100) * costs.stripeFeeRate + costs.stripeFeeFixedUsd;
    parts.push(stripeFee);
  }

  const totalCostUsd = parts.every((p) => p !== null)
    ? (parts as number[]).reduce((a, b) => a + b, 0)
    : null;

  const marginCents =
    totalCents != null && totalCostUsd != null
      ? totalCents - usdToCents(totalCostUsd)
      : null;

  return {
    foundryUsd: missingFoundry ? null : foundryUsd,
    resinUsd: resin,
    kitCostUsd: kit,
    shippingUsd: shipping,
    stripeFeeUsd: stripeFee,
    totalCostUsd,
    marginCents,
  };
}
