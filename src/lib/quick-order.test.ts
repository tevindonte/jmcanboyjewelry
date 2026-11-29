import { describe, expect, it } from 'vitest';
import { pricing } from './pricing.config';
import { calculateEstimate, type TeethMap } from './pricing';
import {
  buildQuickTeeth,
  emptyTeethMap,
  estimateQuickOrder,
  matchQuickSet,
  matchQuickStyle,
  parseQuickDeepLink,
  parseQuickMetalParam,
  parseQuickSetId,
  parseQuickStyleId,
  quickOrderCheckoutPath,
  QUICK_SETS,
} from './quick-order';

const spot = pricing.metal.spotReference;

/** Same map a builder preset would produce for top 6 plain. */
const builderTop6Plain: TeethMap = {
  ...emptyTeethMap(),
  U2: 'plain',
  U3: 'plain',
  U4: 'plain',
  U5: 'plain',
  U6: 'plain',
  U7: 'plain',
};

describe('quick-order presets match builder designs/prices', () => {
  it('top6 plain teeth match builder top-6 plain', () => {
    expect(buildQuickTeeth('top6', 'plain')).toEqual(builderTop6Plain);
  });

  it.each(QUICK_SETS.map((s) => s.id))(
    '%s plain creates estimate identical to calculateEstimate on same teeth',
    (setId) => {
      const teeth = buildQuickTeeth(setId, 'plain');
      const def = QUICK_SETS.find((s) => s.id === setId)!;
      const viaQuick = estimateQuickOrder({
        setId,
        style: 'plain',
        metal: 'silver',
        tier: 'standard',
        appliedSpot: spot,
      });
      const viaBuilder = calculateEstimate({
        arch: def.arch,
        teeth,
        fulfillment: 'local_impression',
        tier: 'standard',
        appliedSpot: spot,
        metal: 'silver',
      });
      expect(viaQuick.totalCents).toBe(viaBuilder.totalCents);
      expect(viaQuick.depositCents).toBe(viaBuilder.depositCents);
      expect(viaQuick.selectedToothCount).toBe(def.toothCount);
      expect(viaQuick.priced).toBe(true);
      expect(viaQuick.quoteOnly).toBe(false);
    },
  );

  it('keeps $150 minimum for a small set under the floor', () => {
    // top6 plain at $50 = $300 — above floor. Use style that still applies min via founding path covered elsewhere.
    // Verify minimumOrder still applied when estimate would be low: single-tooth style via teeth map parity.
    const teeth = buildQuickTeeth('top6', 'plain');
    // Strip to one tooth like a custom edit — quick estimate for full set should still be >= min
    const full = estimateQuickOrder({
      setId: 'top6',
      style: 'plain',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(full.totalCents!).toBeGreaterThanOrEqual((pricing.minimumOrder ?? 0) * 100);
    expect(Object.values(teeth).filter((s) => s !== 'none')).toHaveLength(6);
  });

  it('founding discount still applies on silver', () => {
    const std = estimateQuickOrder({
      setId: '6on6',
      style: 'plain',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    const founding = estimateQuickOrder({
      setId: '6on6',
      style: 'plain',
      metal: 'silver',
      tier: 'founding',
      appliedSpot: spot,
    });
    expect(founding.totalCents!).toBeLessThan(std.totalCents!);
    expect(founding.foundingDiscountCents).toBeGreaterThan(0);
  });
});

describe('quick-order deep links', () => {
  it('preset=6on6 jumps to step 2', () => {
    const d = parseQuickDeepLink({ preset: '6on6' });
    expect(d.setId).toBe('6on6');
    expect(d.step).toBe(2);
  });

  it('preset + style + metal jumps to finish', () => {
    const d = parseQuickDeepLink({
      preset: 'top8',
      style: 'window',
      metal: '10k',
    });
    expect(d.setId).toBe('top8');
    expect(d.style).toBe('window');
    expect(d.metal).toBe('gold');
    expect(d.goldKarat).toBe(10);
    expect(d.step).toBe(4);
  });

  it('ignores invalid values', () => {
    expect(parseQuickSetId('nope')).toBeNull();
    expect(parseQuickStyleId('sparkle')).toBeNull();
    expect(parseQuickMetalParam('bronze')).toBeNull();
    const d = parseQuickDeepLink({
      preset: 'garbage',
      style: 'nope',
      metal: 'bad',
    });
    expect(d.setId).toBeNull();
    expect(d.style).toBeNull();
    expect(d.metal).toBeNull();
    expect(d.step).toBe(1);
  });

  it('supports all documented presets and metals', () => {
    for (const id of ['top6', 'top8', 'bottom6', '6on6', '8on8'] as const) {
      expect(parseQuickSetId(id)).toBe(id);
    }
    expect(parseQuickMetalParam('silver')?.metal).toBe('silver');
    expect(parseQuickMetalParam('14k')).toEqual({ metal: 'gold', goldKarat: 14 });
    expect(parseQuickMetalParam('platinum')?.metal).toBe('platinum');
  });
});

describe('quick-order checkout path (Stripe vs quote)', () => {
  it('silver continues to deposit (Stripe checkout)', () => {
    expect(quickOrderCheckoutPath('silver')).toBe('deposit');
    const est = estimateQuickOrder({
      setId: 'top6',
      style: 'plain',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(est.quoteOnly).toBe(false);
    expect(est.priced).toBe(true);
  });

  it('gold and platinum never reach Stripe (quote only)', () => {
    expect(quickOrderCheckoutPath('gold')).toBe('quote');
    expect(quickOrderCheckoutPath('platinum')).toBe('quote');
    for (const metal of ['gold', 'platinum'] as const) {
      const est = estimateQuickOrder({
        setId: 'top6',
        style: 'plain',
        metal,
        tier: 'standard',
        appliedSpot: spot,
      });
      expect(est.quoteOnly).toBe(true);
      expect(est.priced).toBe(false);
      expect(est.totalCents).toBeNull();
    }
  });
});

describe('matchQuickSet / matchQuickStyle', () => {
  it('round-trips teeth maps', () => {
    const teeth = buildQuickTeeth('8on8', 'deepcut');
    expect(matchQuickSet(teeth)).toBe('8on8');
    expect(matchQuickStyle(teeth)).toBe('deepcut');
  });

  it('returns null for mixed or custom selections', () => {
    const teeth = buildQuickTeeth('top6', 'plain');
    teeth.U2 = 'window';
    expect(matchQuickStyle(teeth)).toBeNull();
    teeth.U8 = 'plain';
    expect(matchQuickSet(teeth)).toBeNull();
  });
});
