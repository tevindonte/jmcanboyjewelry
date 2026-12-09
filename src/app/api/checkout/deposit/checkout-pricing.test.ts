import { describe, expect, it } from 'vitest';
import { pricing } from '@/lib/pricing.config';
import { withFoundingDiscountEnabled } from '@/lib/founding-test-utils';
import { calculateEstimate, silverGrillUsd, type TeethMap } from '@/lib/pricing';

const spot = pricing.metal.spotReference;

const top6Plain: TeethMap = {
  U2: 'plain',
  U3: 'plain',
  U4: 'plain',
  U5: 'plain',
  U6: 'plain',
  U7: 'plain',
};

/** Deposit charged by Stripe must match the frozen price snapshot math. */
function expectDepositMatchesSnapshot(
  result: ReturnType<typeof calculateEstimate>,
) {
  expect(result.priced).toBe(true);
  expect(result.depositCents).not.toBeNull();
  expect(result.priceSnapshot).not.toBeNull();
  const snap = result.priceSnapshot!;
  const kitFeeCents =
    snap.kitFeeUsd != null ? Math.round(snap.kitFeeUsd * 100) : 0;
  const baseDeposit = Math.round(
    (result.afterDiscountCents! * pricing.depositPercent) / 100,
  );
  const expectedTotal = pricing.kitCreditedToBalance
    ? result.afterDiscountCents!
    : result.afterDiscountCents! + kitFeeCents;
  expect(result.kitFeeCents).toBe(kitFeeCents);
  expect(result.depositCents).toBe(baseDeposit + kitFeeCents);
  expect(result.totalCents).toBe(expectedTotal);
  expect(result.balanceCents).toBe(expectedTotal - (baseDeposit + kitFeeCents));
}

describe('checkout deposit vs price snapshot', () => {
  it('normal (standard) kit_mail order', () => {
    const result = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'kit_mail',
      tier: 'standard',
      appliedSpot: spot,
      metal: 'silver',
    });
    expectDepositMatchesSnapshot(result);
    expect(result.kitFeeCents).toBe(2500);
    expect(result.priceSnapshot?.kitFeeUsd).toBe(25);
    expect(result.priceSnapshot?.tier).toBe('standard');
  });

  it('founding Top 6 plain with kit: grill 272, deposit 161, balance 136, total 297', () => {
    withFoundingDiscountEnabled(() => {
      const result = calculateEstimate({
        arch: 'top',
        teeth: top6Plain,
        fulfillment: 'kit_mail',
        tier: 'founding',
        appliedSpot: spot,
        metal: 'silver',
      });
      expectDepositMatchesSnapshot(result);
      expect(result.afterDiscountCents).toBe(27200);
      expect(result.kitFeeCents).toBe(2500);
      expect(result.totalCents).toBe(29700);
      expect(result.depositCents).toBe(16100);
      expect(result.balanceCents).toBe(13600);
    });
  });

  it('founding-discount order without kit', () => {
    withFoundingDiscountEnabled(() => {
      const result = calculateEstimate({
        arch: 'top',
        teeth: top6Plain,
        fulfillment: 'dentist_scan',
        tier: 'founding',
        appliedSpot: spot,
        metal: 'silver',
      });
      expectDepositMatchesSnapshot(result);
      expect(result.foundingDiscountCents).toBeGreaterThan(0);
      expect(result.priceSnapshot?.tier).toBe('founding');
      expect(result.priceSnapshot?.foundingDiscountPercent).toBe(15);
      // Top 6 plain $320 − 15% = $272 → deposit 50% = $136
      expect(result.totalCents).toBe(27200);
      expect(result.depositCents).toBe(13600);
    });
  });

  it('minimum-order case', () => {
    withFoundingDiscountEnabled(() => {
      const result = calculateEstimate({
        arch: 'top',
        teeth: { U4: 'window' },
        fulfillment: 'dentist_scan',
        tier: 'founding',
        appliedSpot: spot,
        metal: 'silver',
      });
      expectDepositMatchesSnapshot(result);
      expect(result.minimumApplied).toBe(true);
      expect(result.afterDiscountCents).toBe(15000);
      expect(result.depositCents).toBe(7500);
      expect(result.priceSnapshot?.minimumOrderUsd).toBe(150);
    });
  });

  it('scan-upload path omits kit fee from deposit', () => {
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
    expectDepositMatchesSnapshot(kit);
    expectDepositMatchesSnapshot(scan);
    expect(scan.kitFeeCents).toBe(0);
    expect(scan.priceSnapshot?.kitFeeUsd).toBe(0);
    expect(kit.depositCents).toBe((scan.depositCents ?? 0) + (kit.kitFeeCents ?? 0));
  });

  it('public silver schedule is the Dec 7 tooth-count table', () => {
    expect(pricing.metal.spotReference).toBe(40.68);
    expect(silverGrillUsd(6, 0)).toBe(320);
    expect(silverGrillUsd(12, 0)).toBe(500);
    expect(silverGrillUsd(16, 0)).toBe(620);
    expect(pricing.deepCutPerToothUsd).toBe(5);
    expect(pricing.deepCutCapUsd).toBe(40);
    expect(pricing.finishAddOnUsd.black).toBe(25);
    expect(pricing.finishAddOnUsd.gold_plated).toBe(35);
    expect(pricing.kitFee).toBe(25);
  });
});
