import { describe, expect, it } from 'vitest';
import { pricing, normalizeMetalId } from './pricing.config';
import { withFoundingDiscountEnabled } from './founding-test-utils';
import {
  calculateEstimate,
  silverGrillUsd,
  teethToPassMinimum,
  unitPriceForMetalUsd,
  type TeethMap,
} from './pricing';

const spot = pricing.metal.spotReference;

const top6Plain: TeethMap = {
  U2: 'plain',
  U3: 'plain',
  U4: 'plain',
  U5: 'plain',
  U6: 'plain',
  U7: 'plain',
};

describe('calculateEstimate', () => {
  it('1 window tooth -> total 150 (minimum after founding)', () => {
    withFoundingDiscountEnabled(() => {
      const teeth: TeethMap = { U4: 'window' };
      const result = calculateEstimate({
        arch: 'top',
        teeth,
        fulfillment: 'dentist_scan',
        tier: 'founding',
        appliedSpot: spot,
      });

      // 1 tooth is $150. 15% off is $127.50, then the $150 floor applies.
      // 3 teeth ($180 − 15% = $153) clears the floor, so two more teeth.
      expect(result.priced).toBe(true);
      expect(result.quoteOnly).toBe(false);
      expect(result.metalId).toBe('silver');
      expect(result.selectedToothCount).toBe(1);
      expect(result.regularToothSubtotalCents).toBe(15000);
      expect(result.foundingDiscountCents).toBe(Math.round(15000 * 0.15));
      expect(result.preMinimumCents).toBe(15000 - Math.round(15000 * 0.15));
      expect(result.minimumApplied).toBe(true);
      expect(result.totalCents).toBe(15000);
      expect(teethToPassMinimum(result)).toBe(2);
    });
  });

  it('Top 6 plain -> total 255', () => {
    withFoundingDiscountEnabled(() => {
      const result = calculateEstimate({
        arch: 'top',
        teeth: top6Plain,
        fulfillment: 'dentist_scan',
        tier: 'founding',
        appliedSpot: spot,
        metal: 'silver',
      });

      // Top 6 plain is $320. 15% off is $272.
      expect(result.priced).toBe(true);
      expect(result.quoteOnly).toBe(false);
      expect(result.selectedToothCount).toBe(6);
      expect(result.regularToothSubtotalCents).toBe(32000);
      expect(result.foundingDiscountCents).toBe(4800);
      expect(result.minimumApplied).toBe(false);
      expect(result.totalCents).toBe(27200);
      expect(teethToPassMinimum(result)).toBe(0);
    });
  });

  it('foundingDiscountEnabled false skips discount even with founding tier', () => {
    expect(pricing.foundingDiscountEnabled).toBe(false);
    const result = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'founding',
      appliedSpot: spot,
      metal: 'silver',
    });
    expect(result.foundingDiscountCents).toBe(0);
    expect(result.totalCents).toBe(32000);
  });

  it('legacy vermeil maps to plating and is quote-only', () => {
    expect(normalizeMetalId('vermeil')).toBe('plating');
    expect(unitPriceForMetalUsd('plain', spot, 'plating')).toBeNull();

    const result = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'founding',
      appliedSpot: spot,
      metal: 'plating',
    });

    expect(result.priced).toBe(false);
    expect(result.quoteOnly).toBe(true);
    expect(result.metalId).toBe('plating');
    expect(result.totalCents).toBeNull();
  });

  it('platinum is quote-only', () => {
    const result = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: spot,
      metal: 'platinum',
    });
    expect(result.priced).toBe(false);
    expect(result.quoteOnly).toBe(true);
    expect(result.metalId).toBe('platinum');
  });

  it('gold is quote-only and never priced for Stripe', () => {
    const result = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'founding',
      appliedSpot: spot,
      metal: 'gold',
    });

    expect(result.priced).toBe(false);
    expect(result.quoteOnly).toBe(true);
    expect(result.metalId).toBe('gold');
    expect(result.totalCents).toBeNull();
    expect(result.depositCents).toBeNull();
    expect(result.displayLabel).toBe('Quoted per order');
    expect(unitPriceForMetalUsd('plain', spot, 'gold')).toBeNull();
  });

  it('gold with admin override becomes priced', () => {
    const result = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: spot,
      metal: 'gold',
      priceOverrideCents: 120000,
    });

    expect(result.priced).toBe(true);
    expect(result.quoteOnly).toBe(false);
    expect(result.totalCents).toBe(120000);
    expect(result.depositCents).toBe(60000);
  });

  it('dentist_scan omits kit fee from deposit (kit_mail includes it)', () => {
    const kit = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'kit_mail',
      tier: 'standard',
      appliedSpot: spot,
      metal: 'silver',
    });
    const scan = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: spot,
      metal: 'silver',
    });

    expect(kit.priced).toBe(true);
    expect(scan.priced).toBe(true);
    expect(kit.kitFeeCents).toBe(Math.round((pricing.kitFee ?? 0) * 100));
    expect(scan.kitFeeCents).toBe(0);
    // Kit not credited: total = grill + kit; deposit = 50% grill + kit
    expect(kit.totalCents).toBe((scan.totalCents ?? 0) + (kit.kitFeeCents ?? 0));
    expect(kit.depositCents).toBe((scan.depositCents ?? 0) + (kit.kitFeeCents ?? 0));
    expect(kit.balanceCents).toBe(scan.balanceCents);
    expect(scan.priceSnapshot?.kitFeeUsd).toBe(0);
    expect(kit.priceSnapshot?.kitFeeUsd).toBe(pricing.kitFee);

    const local = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'local_impression',
      tier: 'standard',
      appliedSpot: spot,
      metal: 'silver',
    });
    expect(local.kitFeeCents).toBe(kit.kitFeeCents);
    expect(local.depositCents).toBe(kit.depositCents);
  });

  it('prices silver by tooth count, with window matching plain', () => {
    expect(silverGrillUsd(1, 0)).toBe(150);
    expect(silverGrillUsd(2, 0)).toBe(150);
    expect(silverGrillUsd(4, 0)).toBe(215);
    expect(silverGrillUsd(6, 0)).toBe(320);
    expect(silverGrillUsd(12, 0)).toBe(500);
    expect(silverGrillUsd(16, 0)).toBe(620);

    const plain = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: spot,
    });
    const windowTeeth: TeethMap = {
      U2: 'window',
      U3: 'window',
      U4: 'window',
      U5: 'window',
      U6: 'window',
      U7: 'window',
    };
    const windowed = calculateEstimate({
      arch: 'top',
      teeth: windowTeeth,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(windowed.totalCents).toBe(plain.totalCents);
    expect(plain.totalCents).toBe(32000);
  });

  it('adds $5 per deep-cut tooth, capped at $40', () => {
    const sixDeep: TeethMap = {
      U2: 'deepcut',
      U3: 'deepcut',
      U4: 'deepcut',
      U5: 'deepcut',
      U6: 'deepcut',
      U7: 'deepcut',
    };
    const six = calculateEstimate({
      arch: 'top',
      teeth: sixDeep,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(six.totalCents).toBe(35000);

    const both: TeethMap = {};
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
      both[`U${n}`] = 'deepcut';
      both[`L${n}`] = 'deepcut';
    }
    const sixteen = calculateEstimate({
      arch: 'both',
      teeth: both,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(sixteen.totalCents).toBe(66000);
  });

  it('6 on 6 plain with a kit is $500 grill, $285 deposit, $250 balance', () => {
    const teeth: TeethMap = {};
    for (const n of [2, 3, 4, 5, 6, 7] as const) {
      teeth[`U${n}`] = 'plain';
      teeth[`L${n}`] = 'plain';
    }
    const result = calculateEstimate({
      arch: 'both',
      teeth,
      fulfillment: 'kit_mail',
      tier: 'standard',
      appliedSpot: spot,
    });
    expect(result.afterDiscountCents).toBe(50000);
    expect(result.kitFeeCents).toBe(3500);
    expect(result.totalCents).toBe(53500);
    expect(result.depositCents).toBe(28500);
    expect(result.balanceCents).toBe(25000);
  });
});
