const base = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
const secret = process.env.CRON_SECRET;

if (!base || !secret) {
  console.error('NEXT_PUBLIC_SITE_URL and CRON_SECRET are required');
  process.exit(1);
}

const res = await fetch(`${base}/api/cron/shipping-reminder`, {
  headers: { Authorization: `Bearer ${secret}` },
});
const text = await res.text();
console.log(text);
if (!res.ok) process.exit(1);
