/**
 * Customer-facing silver prices — market reprice Dec 7, 2026.
 * Price is by total teeth, not a flat per-tooth rate.
 * gramsPerTooth still TODO(owner) from Blender volumes.
 * Spot pass-through does not change this schedule until grams are set.
 */
export const pricing = {
  currency: 'usd' as const,
  /**
   * Silver grill price in USD by total teeth (plain or window).
   * Index is the tooth count. 1 and 2 teeth share the $150 minimum.
   */
  silverByToothCount: [
    0, 150, 150, 180, 215, 270, 320, 355, 390, 420, 450, 475, 500, 530, 560, 590,
    620,
  ] as const,
  /** Deep cut add-on. Window uses the plain schedule. */
  deepCutPerToothUsd: 5,
  deepCutCapUsd: 40,
  /**
   * Finish add-ons on silver. Instant checkout.
   * Gold plating adds a few days. A later touch-up is about $20.
   */
  finishAddOnUsd: {
    black: 25,
    gold_plated: 35,
  } as const,
  /**
   * Old per-tooth rates. Not used for the customer total.
   * Kept so the admin spot tool still has a shape until grams are set.
   */
  perTooth: {
    plain: null,
    window: null,
    deepcut: null,
  } as { plain: number | null; window: number | null; deepcut: number | null },
  /** Floor after a founding discount. The 1–2 tooth price is already $150. */
  minimumOrder: 150 as number | null,
  /**
   * Charged in the deposit when we provide kit materials (mailed or in person),
   * NOT credited to the grill price (customer pays grill + kit).
   * A dentist scan has no kit fee unless we also provide kit materials.
   * There is no separate scan-plus-materials path: dentist_scan omits the fee.
   */
  kitFee: 25 as number | null,
  kitCreditedToBalance: false,
  /** Fulfillment paths that include the kit fee because we provide materials. */
  kitFeeFulfillments: ['kit_mail', 'local_impression'] as const,
  depositPercent: 50,
  /**
   * Public founding discount master switch. When false: no discount applied,
   * founding price labels / media consent / early-client FAQ stay hidden.
   * Keep founding.* config and discount math; flip this to re-enable.
   */
  foundingDiscountEnabled: false,
  founding: {
    enabled: true,
    slots: 5,
    discountPercent: 15 as number | null,
  },
  metal: {
    /** Silver $/troy oz reference for pass-through math (updated Nov 2026). */
    spotReference: 40.68,
    /** TODO(owner): print volume cm³ × 10.36 */
    gramsPerTooth: {
      plain: null as number | null,
      window: null as number | null,
      deepcut: null as number | null,
    },
    sprueAllowance: 0.3,
    /**
     * PLACEHOLDERS — replace with real foundry quote.
     * Profit notes: thin if foundry ≈ 3× these numbers.
     */
    foundry: {
      factor: 0.0775,
      fabPerDwt: 1.1,
      perPiece: 2.75,
    },
    passThrough: {
      enabled: true,
      /** Alert threshold only. Customer prices do not move with spot. */
      repriceBandPct: 5,
      minChangePerToothUsd: 1,
      roundToUsd: 1,
    },
  },
  /**
   * Instant checkout for plain gold and platinum (Dec 8, 2026).
   * Volume is 0.14 cm³ per tooth. Window uses the same volume as plain.
   * Deep cut uses that volume × 1.17, then the same price rule.
   * price = nearest $50 of max(casting × multiplier, casting + $180).
   * casting = rate × volume + base. Do not show these rates to customers.
   */
  precious: {
    volumePerToothCm3: 0.14,
    deepCutVolumeFactor: 1.17,
    floorAddUsd: 180,
    roundToUsd: 50,
    gold10k: { perCm3: 709.5, base: 3.75, multiplier: 1.43 },
    gold14k: { perCm3: 1241.26, base: 3.75, multiplier: 1.25 },
    gold18k: { perCm3: 1574.4, base: 3.75, multiplier: 1.2 },
    gold22k: { perCm3: 2407.39, base: 3.75, multiplier: 1.15 },
    platinum: { perCm3: 1605, base: 42, multiplier: 1.2 },
  },
  /**
   * Customer metal choice.
   * Silver, gold, platinum, and gold plating: instant checkout.
   * Stones stay upon request. Not dental gold, not permanent.
   */
  metals: {
    silver: {
      label: 'Sterling silver',
      shortLabel: 'Silver',
    },
    gold: {
      label: 'Gold',
      shortLabel: 'Gold',
      hint: 'Order now · not dental / not permanent',
    },
    platinum: {
      label: 'Platinum',
      shortLabel: 'Platinum',
      hint: 'Order now',
    },
    plating: {
      label: 'Gold plating',
      shortLabel: 'Plating',
      hint: 'Silver price + $35 · adds a few days',
    },
  },
} as const;

export type ToothStyle = 'none' | 'plain' | 'window' | 'deepcut';
export type ArchChoice = 'top' | 'bottom' | 'both';
export type OrderTier = 'founding' | 'friend' | 'standard';
export type MetalId = keyof typeof pricing.metals;

export type PricingConfig = typeof pricing;

export const DWT_IN_GRAMS = 1.55517;

export const METAL_IDS = Object.keys(pricing.metals) as MetalId[];

export function isMetalId(value: unknown): value is MetalId {
  return (
    value === 'silver' ||
    value === 'gold' ||
    value === 'platinum' ||
    value === 'plating'
  );
}

/** Map legacy IDs (e.g. vermeil) onto the current catalog. */
export function normalizeMetalId(value: unknown): MetalId {
  if (value === 'vermeil') return 'plating';
  return isMetalId(value) ? value : 'silver';
}

export function isQuoteOnlyMetal(metalId: MetalId): boolean {
  const entry = pricing.metals[metalId];
  return Boolean(entry && 'quoteOnly' in entry && entry.quoteOnly);
}

/** Public founding discount + founding UI. Code paths remain; flag gates them. */
export function isFoundingDiscountActive(): boolean {
  return pricing.foundingDiscountEnabled && pricing.founding.enabled;
}
