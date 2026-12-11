import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAuthRequesterKey } from '@/lib/auth-requester';

afterEach(() => vi.unstubAllEnvs());

describe('trusted auth requester', () => {
  function production() {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('BETTER_AUTH_SECRET', 'test-secret-for-hmac');
  }
  it('uses the platform address rather than client-supplied forwarding headers', () => {
    production();
    const a = getAuthRequesterKey(new Headers({ 'x-vercel-forwarded-for': '203.0.113.1' }));
    const b = getAuthRequesterKey(new Headers({ 'x-vercel-forwarded-for': '203.0.113.1', 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '8.8.8.8' }));
    expect(a).toBe(b);
    expect(a).not.toContain('203.0.113.1');
    expect(a).not.toBe(getAuthRequesterKey(new Headers({ 'x-vercel-forwarded-for': '203.0.113.2' })));
  });
  it.each(['', '1.1.1.1, 2.2.2.2', 'invalid'])('fails closed on missing/invalid platform address', (ip) => {
    production();
    expect(() => getAuthRequesterKey(new Headers({ 'x-vercel-forwarded-for': ip }))).toThrow();
  });
  it('normalizes equivalent IPv6 addresses into one quota key', () => {
    production();
    expect(getAuthRequesterKey(new Headers({ 'x-vercel-forwarded-for': '2001:db8::1' }))).toBe(
      getAuthRequesterKey(new Headers({ 'x-vercel-forwarded-for': '2001:0db8:0:0:0:0:0:1' })),
    );
  });
  it('does not trust platform-like headers outside the platform in production', () => {
    production(); vi.stubEnv('VERCEL', '');
    expect(() => getAuthRequesterKey(new Headers({ 'x-vercel-forwarded-for': '1.1.1.1' }))).toThrow();
  });
  it('supports a shared development bucket', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(getAuthRequesterKey(new Headers())).toBe('development');
  });
});
