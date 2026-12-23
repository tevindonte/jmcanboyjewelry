import { NextResponse } from 'next/server';
import { sendDueShippingAddressReminders } from '@/lib/shipping-reminder';

export async function GET(request: Request) {
  const auth = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await sendDueShippingAddressReminders();
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    console.error('shipping reminder cron', e);
    return NextResponse.json({ error: 'Reminder run failed' }, { status: 500 });
  }
}
