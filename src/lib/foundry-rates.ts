/**
 * Admin foundry rates. Customer pages must not import this module.
 * Defaults match the Dec 8 checkout rates. $3,631.20 is the Nov 23 spot.
 */
import { getSetting, setSetting } from '@/lib/db';
import { pricing } from '@/lib/pricing.config';
import { getLatestSpot, recordSpot } from '@/lib/settings';
import { getMetalsProvider } from '@/lib/metals/provider';

export const FOUNDRY_RATES_KEY = 'foundry_rates';
export const FOUNDRY_STALE_DAYS = 30;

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
  return { rates, spotUpdated: spot != null };
}
