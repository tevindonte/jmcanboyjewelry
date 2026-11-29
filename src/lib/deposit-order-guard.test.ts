import { describe, expect, it } from 'vitest';
import {
  PENDING_DEPOSIT_TTL_MS,
  expiredPendingOrders,
  isPendingDepositExpired,
  planDepositOrder,
} from './deposit-order-guard';

const now = Date.parse('2026-11-29T12:00:00.000Z');

describe('deposit-order-guard', () => {
  it('treats pending_deposit older than Stripe TTL as expired', () => {
    expect(
      isPendingDepositExpired(
        {
          $id: 'a',
          status: 'pending_deposit',
          $createdAt: new Date(now - PENDING_DEPOSIT_TTL_MS - 1).toISOString(),
        },
        now,
      ),
    ).toBe(true);
    expect(
      isPendingDepositExpired(
        {
          $id: 'b',
          status: 'pending_deposit',
          $createdAt: new Date(now - 60_000).toISOString(),
        },
        now,
      ),
    ).toBe(false);
  });

  it('does not block create when only expired pending exists', () => {
    const plan = planDepositOrder(
      [
        {
          $id: 'old',
          status: 'pending_deposit',
          email: 'buyer@example.com',
          $createdAt: new Date(now - PENDING_DEPOSIT_TTL_MS - 1000).toISOString(),
        },
      ],
      'buyer@example.com',
      now,
    );
    expect(plan).toEqual({ action: 'create' });
    expect(
      expiredPendingOrders(
        [
          {
            $id: 'old',
            status: 'pending_deposit',
            $createdAt: new Date(now - PENDING_DEPOSIT_TTL_MS - 1000).toISOString(),
          },
        ],
        now,
      ).map((o) => o.$id),
    ).toEqual(['old']);
  });

  it('reuses a fresh pending_deposit for the same email (abandoned Stripe retry)', () => {
    const order = {
      $id: 'pending1',
      status: 'pending_deposit',
      email: 'buyer@example.com',
      access_token: 'tok_reuse',
      $createdAt: new Date(now - 5 * 60_000).toISOString(),
    };
    expect(planDepositOrder([order], 'Buyer@Example.com', now)).toEqual({
      action: 'reuse',
      order,
    });
  });

  it('blocks when deposit is already paid', () => {
    expect(
      planDepositOrder(
        [{ $id: 'paid', status: 'deposit_paid', email: 'buyer@example.com' }],
        'buyer@example.com',
        now,
      ),
    ).toEqual({ action: 'block', reason: 'hard' });
  });

  it('blocks live pending owned by a different email', () => {
    expect(
      planDepositOrder(
        [
          {
            $id: 'other',
            status: 'pending_deposit',
            email: 'other@example.com',
            $createdAt: new Date(now - 60_000).toISOString(),
          },
        ],
        'buyer@example.com',
        now,
      ),
    ).toEqual({ action: 'block', reason: 'pending_other_email' });
  });
});
