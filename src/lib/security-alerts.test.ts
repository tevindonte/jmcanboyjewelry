import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getDoc: vi.fn(),
  createDoc: vi.fn(),
  send: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  getDoc: mocks.getDoc,
  createDoc: mocks.createDoc,
  col: { settings: 'settings' },
}));

import { setAdminNotifySenderForTests } from './admin-notify';
import {
  alertPublicRateLimit,
  alertStripeWebhookAuthFailure,
  recordAdminLoginFailure,
  resetLoginFailureBuckets,
  securityAlertEntityId,
} from './security-alerts';

describe('security-alerts dedupe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetLoginFailureBuckets();
    setAdminNotifySenderForTests(mocks.send);
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://jmcanboyjewelry.com';
    mocks.send.mockResolvedValue(undefined);
  });

  it('time-buckets entity ids for once-per-window dedupe', () => {
    const a = securityAlertEntityId('rl:contact', 3600_000, 0);
    const b = securityAlertEntityId('rl:contact', 3600_000, 1000);
    const c = securityAlertEntityId('rl:contact', 3600_000, 3600_000);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });

  it('alerts once per rate-limit key per hour (claim dedupe)', async () => {
    mocks.getDoc.mockResolvedValueOnce(null);
    mocks.createDoc.mockResolvedValueOnce({ $id: 'n1' });
    const first = await alertPublicRateLimit('contact');
    expect(first.sent).toBe(true);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send.mock.calls[0][0].text).toContain('key=contact');
    expect(mocks.send.mock.calls[0][0].text).not.toMatch(/password|token|sk_/i);

    mocks.getDoc.mockResolvedValueOnce({ $id: 'already' });
    const second = await alertPublicRateLimit('contact');
    expect(second).toEqual({ sent: false, reason: 'deduped' });
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it('admin login failure emails after 5 fails, then dedupes within the hour', async () => {
    mocks.getDoc.mockResolvedValue(null);
    mocks.createDoc.mockResolvedValue({ $id: 'n' });

    for (let i = 0; i < 4; i++) {
      const r = await recordAdminLoginFailure({
        ip: '203.0.113.1',
        email: 'admin@example.com',
      });
      expect(r.alerted).toBe(false);
    }
    expect(mocks.send).not.toHaveBeenCalled();

    const fifth = await recordAdminLoginFailure({
      ip: '203.0.113.1',
      email: 'admin@example.com',
    });
    expect(fifth.alerted).toBe(true);
    expect(mocks.send).toHaveBeenCalled();
    const body = String(mocks.send.mock.calls[0][0].text);
    expect(body).toContain('ip=203.0.113.1');
    expect(body).toContain('email=admin@example.com');
    expect(body).toMatch(/count=/);
    expect(body).not.toMatch(/password/i);

    mocks.getDoc.mockResolvedValue({ $id: 'claimed' });
    const again = await recordAdminLoginFailure({
      ip: '203.0.113.1',
      email: 'admin@example.com',
    });
    // Still over threshold but claim dedupes the email
    expect(again.alerted).toBe(false);
  });

  it('stripe auth failure alert includes kind only', async () => {
    mocks.getDoc.mockResolvedValueOnce(null);
    mocks.createDoc.mockResolvedValueOnce({ $id: 'n' });
    const r = await alertStripeWebhookAuthFailure('invalid_signature');
    expect(r.sent).toBe(true);
    expect(mocks.send.mock.calls[0][0].text).toContain('kind=invalid_signature');
    expect(mocks.send.mock.calls[0][0].text).not.toMatch(/password|token|sk_/i);
  });
});
