import { describe, expect, it } from 'vitest';
import { readAuthSecurityConfig } from '@/lib/auth-security-config';

describe('readAuthSecurityConfig', () => {
  it('throws at production runtime when required secrets are missing', () => {
    expect(() => readAuthSecurityConfig({ NODE_ENV: 'production' })).toThrow(
      /Invalid authentication configuration/,
    );
  });

  it('throws during Vercel production build when required secrets are missing', () => {
    expect(() =>
      readAuthSecurityConfig({
        NODE_ENV: 'production',
        NEXT_PHASE: 'phase-production-build',
        VERCEL_ENV: 'production',
      }),
    ).toThrow(/Invalid authentication configuration/);
  });

  it('allows non-production next build (CI/preview/local) without production secrets', () => {
    const config = readAuthSecurityConfig({
      NODE_ENV: 'production',
      NEXT_PHASE: 'phase-production-build',
      BETTER_AUTH_URL: 'http://localhost:3000',
    });
    expect(config.origin).toBe('http://localhost:3000');
  });

  it('normalizes trailing slashes in trustedOrigins', () => {
    const config = readAuthSecurityConfig({
      NODE_ENV: 'development',
      BETTER_AUTH_URL: 'https://monetra.vercel.app/',
      AUTH_TRUSTED_ORIGINS: 'https://monetra.vercel.app/, https://preview.monetra.vercel.app/',
    });
    expect(config.trustedOrigins).toEqual([
      'https://monetra.vercel.app',
      'https://preview.monetra.vercel.app',
    ]);
  });
});
