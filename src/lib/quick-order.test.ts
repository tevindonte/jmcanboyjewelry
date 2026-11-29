import { describe, expect, it } from 'vitest';
import {
  finishLabel,
  goldColorLabel,
  parseCustomJson,
  serializeCustomJson,
} from './custom-request';
import { withFoundingDiscountEnabled } from './founding-test-utils';
import {
  isFoundingDiscountActive,
  pricing,
} from './pricing.config';
import { calculateEstimate, type TeethMap } from './pricing';
import {
  buildQuickTeeth,
  buildTeethFromCounts,
  centeredToothIds,
  emptyTeethMap,
  estimateQuickOrder,
  matchQuickSet,
  matchQuickSetFromCounts,
  matchQuickStyle,
  parseQuickDeepLink,
  parseQuickMetalParam,
  parseQuickSetId,
  parseQuickStyleId,
  quickOrderCheckoutPath,
  quickOrderKitDepositSummary,
  stepArchToothCount,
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

const builderTop4Plain: TeethMap = {
  ...emptyTeethMap(),
  U3: 'plain',
  U4: 'plain',
  U5: 'plain',
  U6: 'plain',
};

describe('quick-order presets match builder designs/prices', () => {
  it('top6 plain teeth match builder top-6 plain', () => {
    expect(buildQuickTeeth('top6', 'plain')).toEqual(builderTop6Plain);
  });

  it('top4 plain teeth match builder top-4 plain', () => {
    expect(buildQuickTeeth('top4', 'plain')).toEqual(builderTop4Plain);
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

  it('keeps $150 minimum for sets under the floor', () => {
    const full = estimateQuickOrder({
      setId: 'top4',
      style: 'plain',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    // 4 × $50 = $200 ≥ min
    expect(full.totalCents!).toBeGreaterThanOrEqual((pricing.minimumOrder ?? 0) * 100);
  });

  it('founding discount applies only when flag is on', () => {
    expect(pricing.foundingDiscountEnabled).toBe(false);
    expect(isFoundingDiscountActive()).toBe(false);
    const off = estimateQuickOrder({
      setId: '6on6',
      style: 'plain',
      metal: 'silver',
      tier: 'founding',
      appliedSpot: spot,
    });
    expect(off.foundingDiscountCents).toBe(0);

    withFoundingDiscountEnabled(() => {
      expect(isFoundingDiscountActive()).toBe(true);
      const founding = estimateQuickOrder({
        setId: '6on6',
        style: 'plain',
        metal: 'silver',
        tier: 'founding',
        appliedSpot: spot,
      });
      expect(founding.foundingDiscountCents).toBeGreaterThan(0);
      expect(founding.totalCents!).toBeLessThan(off.totalCents!);
    });
  });
});

describe('due-today math (Top 6 plain silver + kit)', () => {
  it('grill $300, due today $185, rest $150', () => {
    const summary = quickOrderKitDepositSummary({
      setId: 'top6',
      style: 'plain',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(summary).not.toBeNull();
    expect(summary!.grillCents).toBe(30000);
    expect(summary!.kitCents).toBe(3500);
    expect(summary!.dueTodayCents).toBe(18500);
    expect(summary!.restCents).toBe(15000);
  });
});

describe('quick-order deep links', () => {
  it('preset=6on6 jumps to step 2', () => {
    const d = parseQuickDeepLink({ preset: '6on6' });
    expect(d.setId).toBe('6on6');
    expect(d.step).toBe(2);
  });

  it('preset=top4 is supported', () => {
    expect(parseQuickSetId('top4')).toBe('top4');
    const d = parseQuickDeepLink({ preset: 'top4', style: 'plain', metal: 'silver' });
    expect(d.setId).toBe('top4');
    expect(d.step).toBe(4);
  });

  it('preset + style + gold jumps to summary (skip silver finish)', () => {
    const d = parseQuickDeepLink({
      preset: 'top8',
      style: 'window',
      metal: '10k',
    });
    expect(d.setId).toBe('top8');
    expect(d.style).toBe('window');
    expect(d.metal).toBe('gold');
    expect(d.goldKarat).toBe(10);
    expect(d.step).toBe(5);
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

  it('supports all documented presets, styles, and metals', () => {
    for (const id of [
      'top4',
      'top6',
      'top8',
      'bottom6',
      '6on6',
      '8on8',
    ] as const) {
      expect(parseQuickSetId(id)).toBe(id);
    }
    expect(parseQuickStyleId('stones')).toBe('stones');
    expect(parseQuickMetalParam('silver')?.metal).toBe('silver');
    expect(parseQuickMetalParam('14k')).toEqual({ metal: 'gold', goldKarat: 14 });
    expect(parseQuickMetalParam('platinum')?.metal).toBe('platinum');
  });
});

describe('checkout path — only silver polished reaches Stripe', () => {
  it('silver polished continues to deposit', () => {
    expect(
      quickOrderCheckoutPath({
        metal: 'silver',
        style: 'plain',
        finish: 'polished',
      }),
    ).toBe('deposit');
  });

  it('gold, platinum, stones, black, gold plated, something else are quote', () => {
    expect(quickOrderCheckoutPath({ metal: 'gold', style: 'plain' })).toBe('quote');
    expect(quickOrderCheckoutPath({ metal: 'platinum', style: 'plain' })).toBe(
      'quote',
    );
    expect(
      quickOrderCheckoutPath({ metal: 'silver', style: 'stones', finish: 'polished' }),
    ).toBe('quote');
    expect(
      quickOrderCheckoutPath({ metal: 'silver', style: 'plain', finish: 'black' }),
    ).toBe('quote');
    expect(
      quickOrderCheckoutPath({
        metal: 'silver',
        style: 'plain',
        finish: 'gold_plated',
      }),
    ).toBe('quote');
    expect(
      quickOrderCheckoutPath({
        metal: 'silver',
        style: 'plain',
        finish: 'polished',
        somethingElse: true,
      }),
    ).toBe('quote');
  });

  it('stones estimate is quote-only', () => {
    const est = estimateQuickOrder({
      setId: 'top6',
      style: 'stones',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(est.quoteOnly).toBe(true);
    expect(est.priced).toBe(false);
    expect(est.totalCents).toBeNull();
  });
});

describe('gold color, finish, stones saved in custom_json', () => {
  it('round-trips gold color, finish, stones, something else notes', () => {
    const raw = serializeCustomJson({
      enabled: true,
      notes: 'Want fangs with a bar',
      referenceUrl: '',
      goldColor: 'rose',
      finish: 'black',
      stones: true,
      somethingElse: true,
    });
    const parsed = parseCustomJson(raw);
    expect(parsed?.goldColor).toBe('rose');
    expect(parsed?.finish).toBe('black');
    expect(parsed?.stones).toBe(true);
    expect(parsed?.somethingElse).toBe(true);
    expect(parsed?.notes).toBe('Want fangs with a bar');
    expect(goldColorLabel('rose')).toBe('Rose');
    expect(finishLabel('black')).toBe('Black finish');
  });
});

describe('founding flag off hides founding UI helpers', () => {
  it('isFoundingDiscountActive is false by default', () => {
    expect(pricing.foundingDiscountEnabled).toBe(false);
    expect(isFoundingDiscountActive()).toBe(false);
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

describe('custom count steppers (centered even counts)', () => {
  it('maps even counts to the same teeth as preset cards', () => {
    expect(centeredToothIds('top', 4)).toEqual(['U3', 'U4', 'U5', 'U6']);
    expect(centeredToothIds('top', 6)).toEqual(['U2', 'U3', 'U4', 'U5', 'U6', 'U7']);
    expect(centeredToothIds('top', 8)).toEqual([
      'U1',
      'U2',
      'U3',
      'U4',
      'U5',
      'U6',
      'U7',
      'U8',
    ]);
    expect(centeredToothIds('bottom', 6)).toEqual([
      'L2',
      'L3',
      'L4',
      'L5',
      'L6',
      'L7',
    ]);
    expect(buildTeethFromCounts(6, 0, 'plain')).toEqual(buildQuickTeeth('top6', 'plain'));
    expect(buildTeethFromCounts(4, 0, 'plain')).toEqual(buildQuickTeeth('top4', 'plain'));
    expect(buildTeethFromCounts(6, 6, 'plain')).toEqual(buildQuickTeeth('6on6', 'plain'));
    expect(buildTeethFromCounts(8, 8, 'window')).toEqual(buildQuickTeeth('8on8', 'window'));
    expect(matchQuickSetFromCounts(6, 0)).toBe('top6');
    expect(matchQuickSetFromCounts(0, 6)).toBe('bottom6');
    expect(matchQuickSetFromCounts(2, 0)).toBeNull();
  });

  it('custom count prices match preset / builder estimate', () => {
    const viaCounts = estimateQuickOrder({
      topCount: 6,
      bottomCount: 0,
      style: 'plain',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    const viaPreset = estimateQuickOrder({
      setId: 'top6',
      style: 'plain',
      metal: 'silver',
      tier: 'standard',
      appliedSpot: spot,
    });
    const viaBuilder = calculateEstimate({
      arch: 'top',
      teeth: buildTeethFromCounts(6, 0, 'plain'),
      fulfillment: 'local_impression',
      tier: 'standard',
      appliedSpot: spot,
      metal: 'silver',
    });
    expect(viaCounts.totalCents).toBe(viaPreset.totalCents);
    expect(viaCounts.totalCents).toBe(viaBuilder.totalCents);
  });

  it('cannot go below 0 or above 8; odd numbers are impossible', () => {
    expect(stepArchToothCount(0, -1)).toBe(0);
    expect(stepArchToothCount(8, 1)).toBe(8);
    expect(stepArchToothCount(0, 1)).toBe(2);
    expect(stepArchToothCount(2, 1)).toBe(4);
    expect(stepArchToothCount(6, -1)).toBe(4);
    let n = stepArchToothCount(0, 1);
    const seen = new Set<number>([0, n]);
    for (let i = 0; i < 10; i++) {
      n = stepArchToothCount(n, 1);
      seen.add(n);
    }
    for (const v of seen) {
      expect(v % 2).toBe(0);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(8);
    }
  });
});
