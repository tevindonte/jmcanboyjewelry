/**
 * Deposit checkout order conflict rules.
 *
 * Stripe Checkout Sessions expire after 24h by default. Abandoned
 * `pending_deposit` rows must not permanently block a retry.
 */

/** Matches Stripe Checkout Session default expiry. */
export const PENDING_DEPOSIT_TTL_MS = 24 * 60 * 60 * 1000;

/** Statuses that always block a second deposit (paid / in progress). */
export const HARD_BLOCKING_ORDER_STATUSES = new Set([
  'deposit_paid',
  'kit_shipped',
  'impression_scheduled',
  'mold_photos_pending',
  'mold_photos_approved',
  'mold_received',
  'designing',
  'casting',
  'final_photos_sent',
  'balance_paid',
  'shipped',
]);

export type DepositOrderLike = {
  $id: string;
  status?: unknown;
  email?: unknown;
  access_token?: unknown;
  $createdAt?: unknown;
};

export function isPendingDepositExpired(
  order: DepositOrderLike,
  nowMs = Date.now(),
): boolean {
  if (String(order.status || '') !== 'pending_deposit') return false;
  const created = order.$createdAt ? Date.parse(String(order.$createdAt)) : NaN;
  if (!Number.isFinite(created)) return true;
  return nowMs - created >= PENDING_DEPOSIT_TTL_MS;
}

export type DepositOrderPlan =
  | { action: 'create' }
  | { action: 'reuse'; order: DepositOrderLike }
  | { action: 'block'; reason: 'hard' | 'pending_other_email' };

/**
 * Decide whether to create a new order, reuse an unpaid pending row, or block.
 * Caller should auto-cancel any expired pending_deposit rows first (or after).
 */
export function planDepositOrder(
  existing: DepositOrderLike[],
  checkoutEmail: string,
  nowMs = Date.now(),
): DepositOrderPlan {
  const email = checkoutEmail.toLowerCase();

  for (const o of existing) {
    if (HARD_BLOCKING_ORDER_STATUSES.has(String(o.status || ''))) {
      return { action: 'block', reason: 'hard' };
    }
  }

  const pending = existing.filter((o) => String(o.status || '') === 'pending_deposit');
  const live = pending.filter((o) => !isPendingDepositExpired(o, nowMs));
  const reusable = live.filter(
    (o) => String(o.email || '').toLowerCase() === email,
  );
  const otherEmail = live.filter(
    (o) => String(o.email || '').toLowerCase() !== email,
  );

  if (otherEmail.length > 0 && reusable.length === 0) {
    return { action: 'block', reason: 'pending_other_email' };
  }

  if (reusable.length > 0) {
    // Prefer the newest pending order for this email.
    const sorted = [...reusable].sort((a, b) => {
      const ta = a.$createdAt ? Date.parse(String(a.$createdAt)) : 0;
      const tb = b.$createdAt ? Date.parse(String(b.$createdAt)) : 0;
      return tb - ta;
    });
    return { action: 'reuse', order: sorted[0]! };
  }

  return { action: 'create' };
}

export function expiredPendingOrders(
  existing: DepositOrderLike[],
  nowMs = Date.now(),
): DepositOrderLike[] {
  return existing.filter(
    (o) =>
      String(o.status || '') === 'pending_deposit' &&
      isPendingDepositExpired(o, nowMs),
  );
}
