import { describe, expect, it } from 'vitest';
import {
  defaultFoundryRates,
  foundryRatesStale,
  mergeFoundryRates,
} from './foundry-rates';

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
});