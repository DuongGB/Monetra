import { describe, expect, it, vi } from 'vitest';
import nextConfig from '../../next.config';
import { getSecurityHeaders } from '@/lib/security-headers';

describe('security headers', () => {
  it('defines the agreed headers', () => {
    expect(Object.fromEntries(getSecurityHeaders().map((h) => [h.key, h.value]))).toEqual({
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
    });
  });

  it('applies them to every route', async () => {
    const rules = await nextConfig.headers!();
    expect(rules).toEqual([{ source: '/:path*', headers: getSecurityHeaders() }]);
  });

  it('allows React debugging only in development', async () => {
    try {
      vi.stubEnv('NODE_ENV', 'development');
      const [development] = await nextConfig.headers!();
      const devCsp = development?.headers.find(({ key }) => key === 'Content-Security-Policy');
      expect(devCsp?.value).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval';");

      vi.stubEnv('NODE_ENV', 'production');
      const [production] = await nextConfig.headers!();
      const prodCsp = production?.headers.find(({ key }) => key === 'Content-Security-Policy');
      expect(prodCsp?.value).toContain("script-src 'self' 'unsafe-inline';");
      expect(production?.headers).toContainEqual({
        key: 'Strict-Transport-Security',
        value: 'max-age=63072000; includeSubDomains; preload',
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
