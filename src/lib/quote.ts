/**
 * Pure internal quote calculator.
 * Do not import from public client components (builder). Use /api/estimate for ballparks.
 * Admin quote UI may import this on the server/client admin surface only.
 */
import {
  GOLD_SPOT_STALE_DAYS,
  quoteConfig,
  type BallparkMetalId,
  type QuoteMetalId,
} from './quote.config';
import { pricing } from './pricing.config';
import { silverGrillUsd } from './pricing';

export type SiteSellStyle = 'plain' | 'window' | 'deepcut';
export type SiteSellFinish = 'polished' | 'black' | 'gold_plated';

/**
 * Customer silver price for the admin sell box.
 * Window matches plain. Deep cut adds $5 a tooth, capped at $40.
 * Black and gold plating add their flat fees. Stones return null (use the formula).
 */
export function silverSiteSellUsd(input: {
  teeth: number;
  style?: SiteSellStyle;
  /** When set, this many teeth are deep cut and the rest are plain or window. */
  deepCutCount?: number;
  finish?: SiteSellFinish | null;
  stones?: boolean;
}): number | null {
  if (input.stones) return null;
  if (!Number.isFinite(input.teeth)) return null;
  const teeth = Math.floor(input.teeth);
  const deep =
    input.deepCutCount != null
      ? Math.max(0, Math.min(Math.floor(input.deepCutCount), Math.max(teeth, 0)))
      : input.style === 'deepcut'
        ? teeth
        : 0;
  const base = silverGrillUsd(teeth, deep);
  if (base == null) return null;
  if (input.finish === 'black') return base + pricing.finishAddOnUsd.black;
  if (input.finish === 'gold_plated') return base + pricing.finishAddOnUsd.gold_plated;
  return base;
}

/** Deep-cut teeth to price when the admin edits the tooth count on a saved design. */
export function deepCutTeethForSchedule(
  teethMap: Record<string, string>,
  teeth: number,
): number {
  let deep = 0;
  let total = 0;
  for (const style of Object.values(teethMap)) {
    if (style !== 'plain' && style !== 'window' && style !== 'deepcut') continue;
    total += 1;
    if (style === 'deepcut') deep += 1;
  }
  if (deep === 0 || teeth <= 0) return 0;
  if (total > 0 && deep === total) return Math.floor(teeth);
  return Math.min(deep, Math.floor(teeth));
}

export type QuoteInput = {
  metal: QuoteMetalId;
  /** Total castable volume in cm³ */
  volumeCm3: number;
  teeth: number;
  /** Manual gold/platinum spot $/troy oz (ignored for silver) */
  spotPerTroyOz?: number;
  /** Target net margin as fraction, e.g. 0.25 */
  targetMargin?: number;
  /** Include customer kit line (separate from grill margin) */
  includeKit?: boolean;
  /** Optional competitor price for comparison */
  competitorPriceUsd?: number | null;
  /** When set, replaces formula casting cost (buffer still applies on top). */
  castingCostOverrideUsd?: number | null;
};

export type QuoteResult = {
  metal: QuoteMetalId;
  volumeCm3: number;
  teeth: number;
  hours: number;
  castingCost: number;
  bufferRate: number;
  castingBuffered: number;
  laborCost: number;
  shippingCost: number;
  cardFlat: number;
  orderCost: number;
  targetMargin: number;
  formulaPrice: number;
  pricePerTooth: number | null;
  belowMinimum: boolean;
  kitPrice: number;
  kitCost: number;
  includeKit: boolean;
  totalWithKit: number;
  /** Margin fraction at an entered sell price (grill only, before kit). */
  marginAtPrice: (sellPriceUsd: number) => number;
  /** Cash left after non-labor costs (casting buffer, shipping, card %) at sell price. */
  cashAfterNonLabor: (sellPriceUsd: number) => number;
  /** (price − nonLaborCosts) / hours */
  effectiveHourly: (sellPriceUsd: number) => number;
  competitorPriceUsd: number | null;
  unverifiedPreciousMetal: boolean;
  /** True when castingCost came from castingCostOverrideUsd */
  castingCostOverridden: boolean;
  lineItems: { label: string; amount: number }[];
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function castingCostUsd(
  metal: QuoteMetalId,
  volumeCm3: number,
  spotPerTroyOz?: number,
): number {
  const { casting, gramsPerTroyOz } = quoteConfig;
  if (metal === 'silver') {
    return casting.silver.perCm3 * volumeCm3 + casting.silver.flat + casting.silver.startup;
  }
  if (metal === 'platinum') {
    return casting.platinum.perCm3 * volumeCm3 + casting.platinum.flat;
  }
  const karat = metal === 'gold10k' ? 10 : 14;
  const spot = spotPerTroyOz ?? 0;
  const density = casting.gold.density[karat];
  const purity = casting.gold.purity[karat];
  const metalPerGram = (spot / gramsPerTroyOz) * purity + casting.gold.processingPerGram;
  return volumeCm3 * density * metalPerGram + casting.gold.flat;
}

export function bufferRateFor(metal: QuoteMetalId): number {
  return metal === 'silver' ? quoteConfig.buffers.silverRemake : quoteConfig.buffers.goldSpot;
}

export function shippingFor(metal: QuoteMetalId): number {
  if (metal === 'silver') return quoteConfig.shipping.silver;
  if (metal === 'platinum') return quoteConfig.shipping.platinum;
  return quoteConfig.shipping.gold;
}

export function laborHours(teeth: number): number {
  return quoteConfig.labor.fixedHours + quoteConfig.labor.hoursPerTooth * teeth;
}

export function laborCostUsd(teeth: number): number {
  return laborHours(teeth) * quoteConfig.labor.hourlyRate;
}

/**
 * Build a full quote breakdown. Throws a clear Error for invalid volume/teeth.
 */
export function calculateQuote(input: QuoteInput): QuoteResult {
  const volumeCm3 = input.volumeCm3;
  const teeth = input.teeth;
  if (!(volumeCm3 > 0) || Number.isNaN(volumeCm3)) {
    throw new Error('Volume must be greater than 0 cm³.');
  }
  if (!(teeth > 0) || !Number.isFinite(teeth) || Math.floor(teeth) !== teeth) {
    throw new Error('Teeth count must be a positive whole number.');
  }
  if (
    (input.metal === 'gold10k' || input.metal === 'gold14k') &&
    !(input.spotPerTroyOz != null && input.spotPerTroyOz > 0)
  ) {
    throw new Error('Enter a gold spot price ($/troy oz).');
  }

  const targetMargin = input.targetMargin ?? quoteConfig.targetMarginDefault;
  if (!(targetMargin >= 0) || targetMargin >= 1 - quoteConfig.cardFee.percent) {
    throw new Error('Target margin must be between 0 and less than (1 − card %).');
  }

  const castingOverridden =
    input.castingCostOverrideUsd != null &&
    Number.isFinite(input.castingCostOverrideUsd) &&
    input.castingCostOverrideUsd >= 0;
  const castingCost = castingOverridden
    ? Number(input.castingCostOverrideUsd)
    : castingCostUsd(input.metal, volumeCm3, input.spotPerTroyOz);
  const bufferRate = bufferRateFor(input.metal);
  const castingBuffered = castingCost * (1 + bufferRate);
  const hours = laborHours(teeth);
  const laborCost = laborCostUsd(teeth);
  const shippingCost = shippingFor(input.metal);
  const cardFlat = quoteConfig.cardFee.flat;
  const orderCost = castingBuffered + laborCost + shippingCost + cardFlat;

  const denom = 1 - quoteConfig.cardFee.percent - targetMargin;
  const formulaPrice = orderCost / denom;
  const pricePerTooth = formulaPrice / teeth;
  const belowMinimum = formulaPrice < quoteConfig.minimumOrderUsd;

  const includeKit = Boolean(input.includeKit);
  const kitPrice = includeKit ? quoteConfig.kit.price : 0;
  const kitCost = includeKit ? quoteConfig.kit.cost : 0;

  const nonLaborBase = castingBuffered + shippingCost;

  function marginAtPrice(sellPriceUsd: number): number {
    if (!(sellPriceUsd > 0)) return NaN;
    const net =
      sellPriceUsd * (1 - quoteConfig.cardFee.percent) -
      cardFlat -
      castingBuffered -
      laborCost -
      shippingCost;
    return net / sellPriceUsd;
  }

  function cashAfterNonLabor(sellPriceUsd: number): number {
    if (!(sellPriceUsd > 0)) return NaN;
    const cardPercent = sellPriceUsd * quoteConfig.cardFee.percent;
    return sellPriceUsd - nonLaborBase - cardPercent - cardFlat;
  }

  function effectiveHourly(sellPriceUsd: number): number {
    if (!(hours > 0)) return NaN;
    return cashAfterNonLabor(sellPriceUsd) / hours;
  }

  const lineItems: { label: string; amount: number }[] = [
    {
      label: castingOverridden ? 'Casting (foundry quote)' : 'Casting',
      amount: round2(castingCost),
    },
    {
      label: `Buffer (${(bufferRate * 100).toFixed(0)}%)`,
      amount: round2(castingBuffered - castingCost),
    },
    { label: 'Labor', amount: round2(laborCost) },
    { label: 'Shipping', amount: round2(shippingCost) },
    { label: 'Card flat', amount: round2(cardFlat) },
    {
      label: `Card % (${(quoteConfig.cardFee.percent * 100).toFixed(0)}% of price)`,
      amount: round2(formulaPrice * quoteConfig.cardFee.percent),
    },
    { label: 'Order cost', amount: round2(orderCost) },
    { label: 'Formula price (grill)', amount: round2(formulaPrice) },
  ];
  if (includeKit) {
    lineItems.push({ label: 'Kit (customer price)', amount: kitPrice });
    lineItems.push({ label: 'Total with kit', amount: round2(formulaPrice + kitPrice) });
  }

  return {
    metal: input.metal,
    volumeCm3,
    teeth,
    hours,
    castingCost: round2(castingCost),
    bufferRate,
    castingBuffered: round2(castingBuffered),
    laborCost: round2(laborCost),
    shippingCost: round2(shippingCost),
    cardFlat,
    orderCost: round2(orderCost),
    targetMargin,
    formulaPrice: round2(formulaPrice),
    pricePerTooth: round2(pricePerTooth),
    belowMinimum,
    kitPrice,
    kitCost,
    includeKit,
    totalWithKit: round2(formulaPrice + kitPrice),
    marginAtPrice,
    cashAfterNonLabor,
    effectiveHourly,
    competitorPriceUsd:
      input.competitorPriceUsd != null && input.competitorPriceUsd > 0
        ? input.competitorPriceUsd
        : null,
    unverifiedPreciousMetal: input.metal !== 'silver',
    castingCostOverridden: castingOverridden,
    lineItems,
  };
}

/** Human-readable style mix from a teeth map, e.g. "4× plain, 2× window". */
export function summarizeTeethStyles(teeth: Record<string, string>): string {
  const counts: Record<string, number> = {};
  for (const style of Object.values(teeth)) {
    if (style === 'plain' || style === 'window' || style === 'deepcut') {
      counts[style] = (counts[style] ?? 0) + 1;
    }
  }
  const parts = (['plain', 'window', 'deepcut'] as const)
    .filter((k) => counts[k])
    .map((k) => `${counts[k]}× ${k === 'deepcut' ? 'deep cut' : k}`);
  return parts.length ? parts.join(', ') : 'none';
}

export function quoteMetalLabel(metal: QuoteMetalId): string {
  if (metal === 'gold10k') return 'Gold 10k';
  if (metal === 'gold14k') return 'Gold 14k';
  if (metal === 'platinum') return 'Platinum';
  return 'Silver';
}

/** Plain-text quote email for admin to copy (not sent automatically). */
export function buildQuoteEmailText(opts: {
  priceUsd: number;
  metal: QuoteMetalId;
  teethSummary: string;
}): string {
  const price = opts.priceUsd.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  });
  return [
    `Hi, here's your quote from JMCANBOY Jewelry.`,
    '',
    `Price: ${price}`,
    `Metal: ${quoteMetalLabel(opts.metal)}`,
    `Design: ${opts.teethSummary}`,
    '',
    `What's included: a custom removable grill made from your mold or scan, finishing, and a quality check before it ships.`,
    `Metal cost is paid upfront (with your deposit / payment schedule).`,
    `Full terms will be emailed to you with the invoice.`,
    '',
    `JMCANBOY Jewelry`,
  ].join('\n');
}

export type BallparkBand = { low: number; high: number };

/** Round formula price: low down / high up to nearest $50. High = low_raw * 1.15 before rounding. */
export function roundBallparkBand(formulaPriceUsd: number): BallparkBand {
  const low = Math.floor(formulaPriceUsd / 50) * 50;
  const high = Math.ceil((formulaPriceUsd * 1.15) / 50) * 50;
  return { low, high };
}

/**
 * Sum castable volume from a teeth map. Platinum applies platinumMultiplier.
 */
export function volumeCm3ForTeeth(
  teeth: Record<string, string>,
  metal: BallparkMetalId,
): { volumeCm3: number; toothCount: number } {
  let volumeCm3 = 0;
  let toothCount = 0;
  for (const style of Object.values(teeth)) {
    if (style === 'plain' || style === 'window' || style === 'deepcut') {
      volumeCm3 += quoteConfig.volumes[style];
      toothCount += 1;
    }
  }
  if (metal === 'platinum') {
    volumeCm3 *= quoteConfig.volumes.platinumMultiplier;
  }
  return { volumeCm3, toothCount };
}

export function resolveBallparkMetal(
  metal: string,
  goldKarat: 10 | 14 = 10,
): BallparkMetalId | null {
  if (metal === 'gold10k' || metal === 'gold14k' || metal === 'platinum') {
    return metal;
  }
  if (metal === 'gold') {
    return goldKarat === 14 ? 'gold14k' : 'gold10k';
  }
  return null;
}

/**
 * Public-facing ballpark from the admin quote formula at default margin.
 * Returns null for silver, plating, custom-only, or empty teeth (no estimate).
 */
export function calculateBallparkEstimate(input: {
  metal: string;
  teeth: Record<string, string>;
  goldKarat?: 10 | 14;
}): (BallparkBand & { metal: BallparkMetalId; configVersion: string }) | null {
  const quoteMetal = resolveBallparkMetal(input.metal, input.goldKarat ?? 10);
  if (!quoteMetal) return null;

  const { volumeCm3, toothCount } = volumeCm3ForTeeth(input.teeth, quoteMetal);
  if (toothCount === 0 || !(volumeCm3 > 0)) return null;

  const quote = calculateQuote({
    metal: quoteMetal,
    volumeCm3,
    teeth: toothCount,
    spotPerTroyOz: quoteConfig.goldSpot.usdPerTroyOz,
    targetMargin: quoteConfig.targetMarginDefault,
  });

  const band = roundBallparkBand(quote.formulaPrice);
  return {
    ...band,
    metal: quoteMetal,
    configVersion: quoteConfig.estimateConfigVersion,
  };
}

/** True when the manual gold spot date is older than GOLD_SPOT_STALE_DAYS. */
/** Percent move from the spot used when checkout rates were last checked. */
export function goldSpotMovePct(
  latestUsd: number,
  referenceUsd: number = quoteConfig.goldSpot.ratesCheckedUsd,
): number | null {
  const base = referenceUsd;
  if (!Number.isFinite(latestUsd) || latestUsd <= 0 || !base) return null;
  return (Math.abs(latestUsd - base) / base) * 100;
}

export function isGoldSpotStale(now = new Date()): boolean {
  const raw = quoteConfig.goldSpot.updatedAt;
  const updated = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(updated.getTime())) return true;
  const ageMs = now.getTime() - updated.getTime();
  return ageMs > GOLD_SPOT_STALE_DAYS * 24 * 60 * 60 * 1000;
}
