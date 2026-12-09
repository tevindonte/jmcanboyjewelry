import { beforeEach, describe, expect, it, vi } from 'vitest';
import { preciousGrillUsd } from './pricing';
import {
  FOUNDRY_RATES_CACHE_MS,
  clearFoundryRatesCache,
  defaultFoundryRates,
  foundryRatesSaveSchema,
  foundryRatesStale,
  getCachedPreciousSpecs,
  mergeFoundryRates,
  preciousSpecsFromStored,
} from './foundry-rates';

vi.mock('@/lib/db', () => ({
  getSetting: vi.fn(),
  setSetting: vi.fn(),
}));

import { getSetting } from '@/lib/db';

describe('foundry rates', () => {
  it('starts from the Nov 23 spot reference', () => {
    const rates = defaultFoundryRates();
    expect(rates.spotReferenceUsd).toBe(3631.2);
    expect(rates.spotReferenceAt).toBe('2026-11-23');
    expect(rates.lastCheckedAt).toBe('2026-11-23');
    expect(rates.metals.find((m) => m.id === 'gold10k')?.perCm3).toBe(709.5);
    expect(foundryRatesStale(rates.lastCheckedAt, new Date('2026-12-09T00:00:00.000Z'))).toBe(
      false,
    );
  });

  it('shows a stale banner after 30 days', () => {
    expect(foundryRatesStale('2026-11-01', new Date('2026-12-09T00:00:00.000Z'))).toBe(true);
  });

  it('keeps unknown rows on the default rates', () => {
    const merged = mergeFoundryRates({
      metals: [{ id: 'gold10k', perCm3: 700, base: 4, multiplier: 1.5 }],
      lastCheckedAt: '2026-12-01',
      note: 'rechecked',
      spotReferenceUsd: 4100,
      spotReferenceAt: '2026-12-01T00:00:00.000Z',
    });
    expect(merged.metals.find((m) => m.id === 'gold10k')).toMatchObject({
      perCm3: 700,
      base: 4,
      multiplier: 1.5,
    });
    expect(merged.metals).toHaveLength(5);
    expect(merged.note).toBe('rechecked');
    expect(merged.spotReferenceUsd).toBe(4100);
  });

  it('changing a stored rate changes the gold price', () => {
    const baseline = preciousGrillUsd({
      metal: 'gold',
      karat: 10,
      toothCount: 6,
    });
    const specs = preciousSpecsFromStored({
      metals: [{ id: 'gold10k', perCm3: 800, base: 3.75, multiplier: 1.43 }],
    });
    const changed = preciousGrillUsd({
      metal: 'gold',
      karat: 10,
      toothCount: 6,
      specs,
    });
    expect(baseline).toBe(850);
    expect(changed).toBe(950);
    expect(changed).not.toBe(baseline);
  });

  it('invalid or missing stored values fall back to the file defaults', () => {
    const fallback = preciousGrillUsd({
      metal: 'gold',
      karat: 10,
      toothCount: 6,
      specs: preciousSpecsFromStored(null),
    });
    const invalid = preciousGrillUsd({
      metal: 'gold',
      karat: 10,
      toothCount: 6,
      specs: preciousSpecsFromStored({
        metals: [{ id: 'gold10k', perCm3: 0, base: -4, multiplier: 'nope' }],
      }),
    });
    expect(fallback).toBe(850);
    expect(invalid).toBe(850);
    expect(preciousSpecsFromStored(undefined).platinum.perCm3).toBe(1605);
  });

  it('rejects a rate more than 50% from the default', () => {
    const defaults = defaultFoundryRates();
    const tenTimes = {
      metals: defaults.metals.map((metal) =>
        metal.id === 'gold10k' ? { ...metal, perCm3: metal.perCm3 * 10 } : metal,
      ),
      lastCheckedAt: '2026-12-09',
      note: 'typo',
    };
    expect(foundryRatesSaveSchema.safeParse(tenTimes).success).toBe(false);

    const smallEdit = {
      ...tenTimes,
      metals: defaults.metals.map((metal) =>
        metal.id === 'gold10k' ? { ...metal, perCm3: metal.perCm3 * 1.1 } : metal,
      ),
    };
    expect(foundryRatesSaveSchema.safeParse(smallEdit).success).toBe(true);
  });
});

describe('foundry rate cache', () => {
  beforeEach(() => {
    clearFoundryRatesCache();
    vi.mocked(getSetting).mockReset();
  });

  it('reads a stored rate, then reuses it for five minutes', async () => {
    vi.mocked(getSetting).mockResolvedValue({
      metals: [{ id: 'gold10k', perCm3: 800, base: 3.75, multiplier: 1.43 }],
    });
    const first = await getCachedPreciousSpecs(1_000);
    const again = await getCachedPreciousSpecs(1_000 + 60_000);
    expect(first.gold10k.perCm3).toBe(800);
    expect(again.gold10k.perCm3).toBe(800);
    expect(getSetting).toHaveBeenCalledTimes(1);

    await getCachedPreciousSpecs(1_000 + FOUNDRY_RATES_CACHE_MS + 1);
    expect(getSetting).toHaveBeenCalledTimes(2);
  });

  it('falls back when the settings store throws', async () => {
    vi.mocked(getSetting).mockRejectedValue(new Error('Appwrite down'));
    const specs = await getCachedPreciousSpecs(9_000);
    expect(
      preciousGrillUsd({ metal: 'gold', karat: 10, toothCount: 6, specs }),
    ).toBe(850);
  });
});