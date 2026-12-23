import 'server-only';
import { getDoc, listDocs, col, Query } from '@/lib/db';
import { sendShippingAddressReminder } from '@/lib/email';
import { claimAdminNotify } from '@/lib/admin-notify';
import { orderNeedsShippingAddress } from '@/lib/shipping-address';

const REMINDER_AFTER_MS = 24 * 60 * 60 * 1000;
const SKIP_STATUSES = new Set([
  'pending_deposit',
  'cancelled',
  'refunded',
  'shipped',
]);

export const SHIPPING_ADDRESS_EVENT = 'shipping_address';
export const SHIPPING_REMINDER_SKIP_EVENT = 'shipping_reminder_skip';

export type ShippingReminderEvent = {
  type?: unknown;
  note?: unknown;
};

/** Why this order should not get a missing-address reminder, or null if it should. */
export function shippingReminderSkipReason(opts: {
  fulfillment: unknown;
  status: unknown;
  shippingAddressJson: unknown;
  createdAt: unknown;
  now?: number;
  events?: ShippingReminderEvent[];
}): string | null {
  if (opts.fulfillment !== 'kit_mail') return 'not_kit_mail';
  if (SKIP_STATUSES.has(String(opts.status))) return 'status';
  if (!orderNeedsShippingAddress(opts.fulfillment, opts.shippingAddressJson)) {
    return 'has_address';
  }
  const events = opts.events ?? [];
  if (events.some((e) => e.type === SHIPPING_ADDRESS_EVENT)) {
    return 'address_saved';
  }
  if (events.some((e) => e.type === SHIPPING_REMINDER_SKIP_EVENT)) {
    return 'customer_replied';
  }
  const created = Date.parse(String(opts.createdAt ?? ''));
  const now = opts.now ?? Date.now();
  if (!Number.isFinite(created) || now - created < REMINDER_AFTER_MS) {
    return 'too_soon';
  }
  return null;
}

async function eventsForOrder(orderId: string): Promise<ShippingReminderEvent[]> {
  const { documents } = await listDocs(col.orderEvents, [
    Query.equal('order_id', orderId),
    Query.limit(200),
  ]);
  return documents.map((d) => ({ type: d.type, note: d.note }));
}

export async function sendDueShippingAddressReminders(now = Date.now()): Promise<{
  checked: number;
  sent: number;
}> {
  const { documents } = await listDocs(col.orders, [
    Query.equal('fulfillment', 'kit_mail'),
    Query.limit(200),
  ]);

  let sent = 0;
  for (const order of documents) {
    const events = await eventsForOrder(order.$id);
    if (
      shippingReminderSkipReason({
        fulfillment: order.fulfillment,
        status: order.status,
        shippingAddressJson: order.shipping_address_json,
        createdAt: order.$createdAt,
        now,
        events,
      })
    ) {
      continue;
    }

    // Re-read immediately before send so an admin or customer save wins.
    const fresh = await getDoc(col.orders, order.$id);
    if (!fresh) continue;
    const freshEvents = await eventsForOrder(order.$id);
    if (
      shippingReminderSkipReason({
        fulfillment: fresh.fulfillment,
        status: fresh.status,
        shippingAddressJson: fresh.shipping_address_json,
        createdAt: fresh.$createdAt,
        now,
        events: freshEvents,
      })
    ) {
      continue;
    }

    const claimed = await claimAdminNotify('shipping_reminder', order.$id);
    if (!claimed) continue;

    try {
      await sendShippingAddressReminder({
        to: String(fresh.email),
        name: String(fresh.name || 'there'),
        accessToken: String(fresh.access_token),
      });
      sent += 1;
    } catch (e) {
      console.error('shipping address reminder', order.$id, e);
    }
  }

  return { checked: documents.length, sent };
}
