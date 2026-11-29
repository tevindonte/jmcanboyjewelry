import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getClientIp, TRUSTED_PROXY_HOPS } from '@/lib/rate-limit';

/**
 * Temporary admin-only helper to verify Cloudflare+Render XFF parsing.
 * Open while signed in: GET /api/admin/debug-ip
 * Confirm `ip` is your home/visitor address (not a Cloudflare edge IP).
 * Remove this route once verified in production.
 */
export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const ip = getClientIp(request);
  const xff = request.headers.get('x-forwarded-for');
  // Temporary verification log — no secrets
  console.info('[debug-ip]', { ip, trustedProxyHops: TRUSTED_PROXY_HOPS, xff });

  return NextResponse.json({
    ip,
    trustedProxyHops: TRUSTED_PROXY_HOPS,
    xForwardedFor: xff,
    note: 'Temporary — remove /api/admin/debug-ip after verifying visitor IP.',
  });
}
