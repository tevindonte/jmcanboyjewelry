/**
 * Minimal security email alerts via notifyAdmin (Resend).
 * Time-bucketed entityIds give once-per-window dedupe. Never include passwords/tokens.
 */
import 'server-only';
import { notifyAdmin, type AdminNotifyEvent } from '@/lib/admin-notify';

type FailBucket = { count: number; resetAt: number };
const loginFailBuckets = new Map<string, FailBucket>();

const LOGIN_FAIL_WINDOW_MS = 15 * 60_000;
const LOGIN_FAIL_THRESHOLD = 5;
const ALERT_HOUR_MS = 60 * 60_000;
const STRIPE_ALERT_WINDOW_MS = 15 * 60_000;

export function timeBucket(windowMs: number, now = Date.now()): number {
  return Math.floor(now / windowMs);
}

export function securityAlertEntityId(
  key: string,
  windowMs: number,
  now = Date.now(),
): string {
  return `${key}:${timeBucket(windowMs, now)}`;
}

/** Test-only reset for login failure counters. */
export function resetLoginFailureBuckets(): void {
  loginFailBuckets.clear();
}

function bumpFailure(key: string): number {
  const now = Date.now();
  const existing = loginFailBuckets.get(key);
  if (!existing || existing.resetAt < now) {
    loginFailBuckets.set(key, {
      count: 1,
      resetAt: now + LOGIN_FAIL_WINDOW_MS,
    });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

async function alert(
  eventType: AdminNotifyEvent,
  entityId: string,
  subject: string,
  summaryLines: string[],
) {
  return notifyAdmin({
    eventType,
    entityId,
    subject,
    summaryLines,
    linkPath: '/admin',
  });
}

/**
 * Record a failed admin login. After 5 failures / 15m per email or IP,
 * email once per key per hour with ip, email, and count.
 */
export async function recordAdminLoginFailure(opts: {
  ip: string;
  email: string;
}): Promise<{ alerted: boolean }> {
  const email = opts.email.toLowerCase();
  const ip = opts.ip || 'unknown';
  const emailCount = bumpFailure(`email:${email}`);
  const ipCount = bumpFailure(`ip:${ip}`);

  let alerted = false;

  if (emailCount >= LOGIN_FAIL_THRESHOLD) {
    const result = await alert(
      'admin_login_failures',
      securityAlertEntityId(`login-fail-email:${email}`, ALERT_HOUR_MS),
      'Admin login failures',
      [`ip=${ip}`, `email=${email}`, `count=${emailCount}`, 'window=15m'],
    );
    if (result.sent) alerted = true;
  }

  if (ipCount >= LOGIN_FAIL_THRESHOLD) {
    const result = await alert(
      'admin_login_failures',
      securityAlertEntityId(`login-fail-ip:${ip}`, ALERT_HOUR_MS),
      'Admin login failures',
      [`ip=${ip}`, `email=${email}`, `count=${ipCount}`, 'window=15m'],
    );
    if (result.sent) alerted = true;
  }

  return { alerted };
}

/** Public form rate-limit trip — once per key per hour, key name only. */
export async function alertPublicRateLimit(keyName: string) {
  return alert(
    'public_rate_limit',
    securityAlertEntityId(`rl:${keyName}`, ALERT_HOUR_MS),
    'Public form rate limit',
    [`key=${keyName}`],
  );
}

/** Stripe webhook signature / missing secret — once per 15 minutes. */
export async function alertStripeWebhookAuthFailure(kind: string) {
  return alert(
    'stripe_webhook_auth',
    securityAlertEntityId(`stripe-auth:${kind}`, STRIPE_ALERT_WINDOW_MS),
    'Stripe webhook auth failure',
    [`kind=${kind}`],
  );
}

/** Verified event, then processing threw — event.id + type only. */
export async function alertStripeWebhookProcessingError(opts: {
  eventId: string;
  eventType: string;
}) {
  return alert(
    'stripe_webhook_processing',
    securityAlertEntityId(
      `stripe-proc:${opts.eventId}`,
      STRIPE_ALERT_WINDOW_MS,
    ),
    'Stripe webhook processing error',
    [`event.id=${opts.eventId}`, `type=${opts.eventType}`],
  );
}
