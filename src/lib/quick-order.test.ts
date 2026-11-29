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
  emptyTeethMap,
  estimateQuickOrder,
  matchQuickSet,
  matchQuickStyle,
  parseQuickDeepLink,
  parseQuickMetalParam,
  parseQuickSetId,
  parseQuickStyleId,
  quickOrderCheckoutPath,
  quickOrderKitDepositSummary,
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
