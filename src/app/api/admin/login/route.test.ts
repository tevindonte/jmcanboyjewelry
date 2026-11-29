import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  cookiesGet: vi.fn(),
  deleteSession: vi.fn(),
  createEmailPasswordSession: vi.fn(),
  createSessionClient: vi.fn(),
  createAdminClient: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: mocks.cookiesGet,
  })),
}));

vi.mock('@/lib/appwrite/admin', () => ({
  createAdminClient: mocks.createAdminClient,
  createSessionClient: mocks.createSessionClient,
}));

vi.mock('@/lib/security-alerts', () => ({
  recordAdminLoginFailure: vi.fn(async () => ({ alerted: false })),
}));

import { DELETE, POST } from './route';
import { SESSION_COOKIE } from '@/lib/appwrite/ids';
import { resetRateLimitBuckets } from '@/lib/rate-limit';

describe('DELETE /api/admin/login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createSessionClient.mockReturnValue({
      account: { deleteSession: mocks.deleteSession },
    });
  });

  it('revokes the Appwrite session then clears the cookie', async () => {
    mocks.cookiesGet.mockReturnValue({ value: 'sess_secret' });
    mocks.deleteSession.mockResolvedValue({});

    const res = await DELETE();
    const body = await res.json();

    expect(mocks.createSessionClient).toHaveBeenCalledWith('sess_secret');
    expect(mocks.deleteSession).toHaveBeenCalledWith({ sessionId: 'current' });
    expect(body).toEqual({ ok: true });
    expect(res.status).toBe(200);

    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${SESSION_COOKIE}=`);
    expect(setCookie.toLowerCase()).toMatch(/max-age=0|expires=/);
  });

  it('still clears the cookie when revoke fails and does not leak errors', async () => {
    mocks.cookiesGet.mockReturnValue({ value: 'sess_secret' });
    mocks.deleteSession.mockRejectedValue(new Error('appwrite down: secret details'));

    const res = await DELETE();
    const body = await res.json();

    expect(body).toEqual({ ok: true });
    expect(JSON.stringify(body)).not.toContain('appwrite down');
    expect(JSON.stringify(body)).not.toContain('secret details');

    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${SESSION_COOKIE}=`);
  });

  it('clears the cookie when there is no session', async () => {
    mocks.cookiesGet.mockReturnValue(undefined);

    const res = await DELETE();
    expect(mocks.createSessionClient).not.toHaveBeenCalled();
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe('POST /api/admin/login rate limits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitBuckets();
    process.env.ADMIN_EMAIL = 'admin@example.com';
    mocks.createAdminClient.mockReturnValue({
      account: {
        createEmailPasswordSession: mocks.createEmailPasswordSession,
      },
    });
    mocks.createEmailPasswordSession.mockResolvedValue({
      secret: 'new_sess',
      expire: new Date(Date.now() + 3600_000).toISOString(),
    });
  });

  function loginRequest(opts: {
    email: string;
    password?: string;
    forwardedFor?: string;
  }) {
    return new Request('http://localhost/api/admin/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(opts.forwardedFor
          ? { 'x-forwarded-for': opts.forwardedFor }
          : {}),
      },
      body: JSON.stringify({
        email: opts.email,
        password: opts.password ?? 'wrong',
      }),
    });
  }

  it('rate limits by target email across different client IPs', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await POST(
        loginRequest({
          email: 'admin@example.com',
          // Distinct visitor IPs (3-hop XFF) so only the email bucket trips
          forwardedFor: `spoofed, 198.51.100.${i}, 104.16.0.${i}, 10.0.0.${i}`,
        }),
      );
      // Unauthorized or invalid credentials still consume the email bucket
      expect(res.status).not.toBe(429);
    }

    const blocked = await POST(
      loginRequest({
        email: 'admin@example.com',
        forwardedFor: 'spoofed, 198.51.100.99, 104.16.0.99, 10.0.0.5',
      }),
    );
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: 'Too many requests' });
  });

  it('uses the visitor IP (3 hops) for the IP rate limit, not the left-most XFF', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await POST(
        loginRequest({
          email: `user${i}@example.com`,
          // Same visitor IP; CF edge + Render internal vary on the right
          forwardedFor: `spoofed, 203.0.113.50, 104.16.${i}.1, 10.0.0.${i}`,
        }),
      );
      expect(res.status).not.toBe(429);
    }

    const blocked = await POST(
      loginRequest({
        email: 'another@example.com',
        forwardedFor: '9.9.9.9, 203.0.113.50, 104.16.9.9, 10.0.0.9',
      }),
    );
    expect(blocked.status).toBe(429);
  });
});
