/**
 * Simple in-memory rate limiter for serverless-friendly single-instance use.
 * For production multi-instance, swap for Upstash Redis or similar.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * How many reverse proxies append to X-Forwarded-For in front of the app.
 * Live: visitor → Cloudflare → Render → app, so two hops.
 * Example XFF: "client, cfip" → getClientIp returns "client".
 */
export const TRUSTED_PROXY_HOPS = 2;

export function rateLimit(
  key: string,
  opts: { limit: number; windowMs: number } = { limit: 10, windowMs: 60_000 },
): { ok: boolean; remaining: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
    return { ok: true, remaining: opts.limit - 1 };
  }

  if (existing.count >= opts.limit) {
    return { ok: false, remaining: 0 };
  }

  existing.count += 1;
  return { ok: true, remaining: opts.limit - existing.count };
}

/** Test-only: clear in-memory buckets between cases. */
export function resetRateLimitBuckets(): void {
  buckets.clear();
}

/**
 * Client IP for rate limiting behind a trusted proxy.
 * Uses the right-most X-Forwarded-For entry added by our proxy
 * (`TRUSTED_PROXY_HOPS`, default 2 for Cloudflare+Render). Does not trust
 * the left-most value (client-controllable). Falls back to `unknown` if the
 * header is missing or too short for the configured hop count.
 *
 * Verify on a live request: while signed in as admin, open
 * GET /api/admin/debug-ip (temporary) and confirm `ip` is your visitor IP.
 */
export function getClientIp(
  request: Request,
  trustedProxyHops: number = TRUSTED_PROXY_HOPS,
): string {
  const hops = Math.max(1, Math.floor(trustedProxyHops));
  const xff = request.headers.get('x-forwarded-for');
  if (!xff?.trim()) return 'unknown';

  const parts = xff
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < hops) return 'unknown';

  return parts[parts.length - hops] ?? 'unknown';
}
