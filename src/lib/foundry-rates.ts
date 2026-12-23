/**
 * Admin foundry rates. Customer pages must not import this module.
 * Defaults match the Dec 8 checkout rates. $3,631.20 is the Nov 23 spot.
 */
import 'server-only';
import { z } from 'zod';
import { getSetting, setSetting } from '@/lib/db';
import { pricing } from '@/lib/pricing.config';
import {
  calculateEstimate,
  defaultPreciousSpecs,
  type EstimateInput,
  type EstimateResult,
  type PreciousSpecs,
} from '@/lib/pricing';
import { getLatestSpot, recordSpot } from '@/lib/settings';
import { getMetalsProvider } from '@/lib/metals/provider';

export const FOUNDRY_RATES_KEY = 'foundry_rates';
export const FOUNDRY_STALE_DAYS = 30;
/** Server reads of stored rates. Saves clear this so the next price is fresh. */
export const FOUNDRY_RATES_CACHE_MS = 5 * 60 * 1000;

export const FOUNDRY_METAL_IDS = [
  'gold10k',
  'gold14k',
  'gold18k',
  'gold22k',
  'platinum',
] as const;

export type FoundryMetalId = (typeof FOUNDRY_METAL_IDS)[number];

export type FoundryMetalRate = {
  id: FoundryMetalId;
  perCm3: number;
  base: number;
  multiplier: number;
};

export type FoundryRates = {
  metals: FoundryMetalRate[];
  /** YYYY-MM-DD when these rates were last checked. */
  lastCheckedAt: string;
  note: string;
  /** Spot recorded when the rates were saved. Null until a fetched spot exists. */
  spotReferenceUsd: number | null;
  /** ISO time of that fetched spot. */
  spotReferenceAt: string | null;
};

const DEFAULT_NOTE = 'Nov 23 spot. Save this page to record the latest fetched spot.';

export function defaultFoundryRates(): FoundryRates {
  const p = pricing.precious;
  return {
    metals: [
      { id: 'gold10k', ...p.gold10k },
      { id: 'gold14k', ...p.gold14k },
      { id: 'gold18k', ...p.gold18k },
      { id: 'gold22k', ...p.gold22k },
      { id: 'platinum', ...p.platinum },
    ],
    lastCheckedAt: '2026-11-23',
    note: DEFAULT_NOTE,
    spotReferenceUsd: 3631.2,
    spotReferenceAt: '2026-11-23',
  };
}

export function foundryRatesStale(lastCheckedAt: string, now = new Date()): boolean {
  const checked = new Date(`${lastCheckedAt}T00:00:00.000Z`);
  if (Number.isNaN(checked.getTime())) return true;
  return now.getTime() - checked.getTime() > FOUNDRY_STALE_DAYS * 24 * 60 * 60 * 1000;
}

function isMetalId(value: unknown): value is FoundryMetalId {
  return (
    value === 'gold10k' ||
    value === 'gold14k' ||
    value === 'gold18k' ||
    value === 'gold22k' ||
    value === 'platinum'
  );
}

export function mergeFoundryRates(raw: unknown): FoundryRates {
  const base = defaultFoundryRates();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const incoming = Array.isArray(o.metals) ? o.metals : [];
  const metals = base.metals.map((row) => {
    const patch = incoming.find(
      (item) =>
        item &&
        typeof item === 'object' &&
        isMetalId((item as { id?: unknown }).id) &&
        (item as { id: FoundryMetalId }).id === row.id,
    ) as Partial<FoundryMetalRate> | undefined;
    if (!patch) return row;
    return {
      id: row.id,
      perCm3: finite(patch.perCm3, row.perCm3),
      base: finite(patch.base, row.base),
      multiplier: finite(patch.multiplier, row.multiplier),
    };
  });
  const lastCheckedAt =
    typeof o.lastCheckedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.lastCheckedAt)
      ? o.lastCheckedAt
      : base.lastCheckedAt;
  return {
    metals,
    lastCheckedAt,
    note: typeof o.note === 'string' ? o.note.slice(0, 2000) : base.note,
    spotReferenceUsd:
      typeof o.spotReferenceUsd === 'number' && o.spotReferenceUsd > 0
        ? o.spotReferenceUsd
        : base.spotReferenceUsd,
    spotReferenceAt:
      typeof o.spotReferenceAt === 'string' && o.spotReferenceAt
        ? o.spotReferenceAt
        : base.spotReferenceAt,
  };
}

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

function positive(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

/** True when the saved rate is within 50% of the file default. */
export function foundryRateWithinBand(value: number, fallback: number): boolean {
  if (!(fallback > 0) || !(value > 0)) return false;
  return Math.abs(value - fallback) / fallback <= 0.5;
}

const defaultsForSchema = defaultFoundryRates();

const metalSaveSchema = z
  .object({
    id: z.enum(FOUNDRY_METAL_IDS),
    perCm3: z.number().positive(),
    base: z.number().positive(),
    multiplier: z.number().positive(),
  })
  .superRefine((row, ctx) => {
    const fallback = defaultsForSchema.metals.find((metal) => metal.id === row.id);
    if (!fallback || !foundryRateWithinBand(row.perCm3, fallback.perCm3)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Rate is more than 50% from the default',
        path: ['perCm3'],
      });
    }
  });

export const foundryRatesSaveSchema = z
  .object({
    metals: z.array(metalSaveSchema).length(FOUNDRY_METAL_IDS.length),
    lastCheckedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    note: z.string().max(2000),
  })
  .superRefine((body, ctx) => {
    const ids = new Set(body.metals.map((metal) => metal.id));
    if (ids.size !== FOUNDRY_METAL_IDS.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'Each metal is required once',
        path: ['metals'],
      });
    }
  });

/**
 * Pricing specs from a stored settings value.
 * Missing or non-positive fields use the file default for that metal.
 */
export function preciousSpecsFromStored(raw: unknown): PreciousSpecs {
  const defaults = defaultPreciousSpecs();
  if (!raw || typeof raw !== 'object') return defaults;
  const incoming = Array.isArray((raw as { metals?: unknown }).metals)
    ? (raw as { metals: unknown[] }).metals
    : [];
  const next = { ...defaults };
  for (const id of FOUNDRY_METAL_IDS) {
    const row = incoming.find(
      (item) =>
        item &&
        typeof item === 'object' &&
        (item as { id?: unknown }).id === id,
    ) as Partial<FoundryMetalRate> | undefined;
    if (!row) continue;
    const perCm3 = positive(row.perCm3);
    const base = positive(row.base);
    const multiplier = positive(row.multiplier);
    next[id] = {
      perCm3: perCm3 ?? defaults[id].perCm3,
      base: base ?? defaults[id].base,
      multiplier: multiplier ?? defaults[id].multiplier,
    };
  }
  return next;
}

let ratesCache: { at: number; specs: PreciousSpecs } | null = null;

export function clearFoundryRatesCache(): void {
  ratesCache = null;
}

/** Stored rates for pricing. Never throws. Falls back to the file defaults. */
export async function getCachedPreciousSpecs(now = Date.now()): Promise<PreciousSpecs> {
  if (ratesCache && now - ratesCache.at < FOUNDRY_RATES_CACHE_MS) {
    return ratesCache.specs;
  }
  let specs = defaultPreciousSpecs();
  try {
    specs = preciousSpecsFromStored(await getSetting(FOUNDRY_RATES_KEY));
  } catch {
    specs = defaultPreciousSpecs();
  }
  ratesCache = { at: now, specs };
  return specs;
}

/** Gold and platinum totals from the stored rates. Ignores any client-sent price. */
export async function calculateServerEstimate(input: EstimateInput): Promise<EstimateResult> {
  const preciousSpecs = await getCachedPreciousSpecs();
  return calculateEstimate({ ...input, preciousSpecs });
}

export async function getFoundryRates(): Promise<FoundryRates> {
  try {
    return mergeFoundryRates(await getSetting(FOUNDRY_RATES_KEY));
  } catch {
    return defaultFoundryRates();
  }
}

export async function currentFetchedSpot(): Promise<{ usd: number; at: string } | null> {
  const provider = getMetalsProvider();
  if (provider) {
    try {
      const quote = await provider.fetchSpot();
      if (quote && quote.usdPerOz > 0) {
        await recordSpot(quote.usdPerOz, quote.source);
        return { usd: quote.usdPerOz, at: quote.fetchedAt };
      }
    } catch {
      /* use the last recorded spot */
    }
  }
  const latest = await getLatestSpot();
  if (!latest || !(latest.usd_per_oz > 0)) return null;
  return { usd: latest.usd_per_oz, at: latest.fetched_at || new Date().toISOString() };
}

export async function saveFoundryRates(
  input: FoundryRates,
): Promise<{ rates: FoundryRates; spotUpdated: boolean }> {
  const merged = mergeFoundryRates(input);
  const spot = await currentFetchedSpot();
  const rates: FoundryRates = {
    ...merged,
    spotReferenceUsd: spot?.usd ?? merged.spotReferenceUsd,
    spotReferenceAt: spot?.at ?? merged.spotReferenceAt,
  };
  await setSetting(FOUNDRY_RATES_KEY, rates);
  clearFoundryRatesCache();
  return { rates, spotUpdated: spot != null };
}
