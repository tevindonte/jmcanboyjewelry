import { describe, expect, it } from 'vitest';
import { getClientIp, TRUSTED_PROXY_HOPS } from './rate-limit';

function req(headers: Record<string, string>): Request {
  return new Request('http://localhost/api/test', { headers });
}

describe('getClientIp', () => {
  it('defaults trusted proxy hops to 2 (Cloudflare + Render)', () => {
    expect(TRUSTED_PROXY_HOPS).toBe(2);
  });

  it('with XFF "client, cfip" returns the visitor (client), not Cloudflare', () => {
    expect(getClientIp(req({ 'x-forwarded-for': 'client, cfip' }))).toBe(
      'client',
    );
  });

  it('ignores spoofed left-most values behind two trusted hops', () => {
    expect(
      getClientIp(
        req({ 'x-forwarded-for': 'evil.example, 203.0.113.10, 104.16.0.1' }),
      ),
    ).toBe('203.0.113.10');
  });

  it('supports overriding hop count', () => {
    expect(
      getClientIp(req({ 'x-forwarded-for': 'client, hop1, hop2' }), 1),
    ).toBe('hop2');
  });

  it('returns unknown when X-Forwarded-For is missing', () => {
    expect(getClientIp(req({}))).toBe('unknown');
  });

  it('returns unknown when there are fewer entries than trusted hops', () => {
    expect(getClientIp(req({ 'x-forwarded-for': 'only-one' }))).toBe('unknown');
  });

  it('does not use X-Real-IP (not a trusted hop chain)', () => {
    expect(
      getClientIp(
        req({
          'x-real-ip': '10.0.0.1',
        }),
      ),
    ).toBe('unknown');
  });
});
