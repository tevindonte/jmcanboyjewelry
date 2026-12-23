import 'server-only';
import { listDocs, col, Query } from '@/lib/db';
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
    if (SKIP_STATUSES.has(String(order.status))) continue;
    if (!orderNeedsShippingAddress(order.fulfillment, order.shipping_address_json)) {
      continue;
    }
    const created = Date.parse(String(order.$createdAt ?? ''));
    if (!Number.isFinite(created) || now - created < REMINDER_AFTER_MS) continue;

    const claimed = await claimAdminNotify('shipping_reminder', order.$id);
    if (!claimed) continue;

    try {
      await sendShippingAddressReminder({
        to: String(order.email),
        name: String(order.name || 'there'),
        accessToken: String(order.access_token),
      });
      sent += 1;
    } catch (e) {
      console.error('shipping address reminder', order.$id, e);
    }
  }

  return { checked: documents.length, sent };
}
