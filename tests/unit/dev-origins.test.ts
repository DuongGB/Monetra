import { describe, expect, it } from 'vitest';
import {
  DEV_ALLOWED_ORIGINS,
  isPrivateLanOrigin,
  resolveDevTrustedOrigins,
} from '@/lib/dev-origins';

describe('isPrivateLanOrigin', () => {
  it('allows localhost, loopback, and private RFC1918 IPv4 origins with or without ports', () => {
    expect(isPrivateLanOrigin('http://localhost:3000')).toBe(true);
    expect(isPrivateLanOrigin('http://127.0.0.1:3000')).toBe(true);
    expect(isPrivateLanOrigin('http://[::1]:3000')).toBe(true);
    expect(isPrivateLanOrigin('http://192.168.1.50:3000')).toBe(true);
    expect(isPrivateLanOrigin('http://192.168.0.1')).toBe(true);
    expect(isPrivateLanOrigin('http://10.0.0.12:3000')).toBe(true);
    expect(isPrivateLanOrigin('http://172.16.0.1:3000')).toBe(true);
    expect(isPrivateLanOrigin('http://172.31.255.254:3000')).toBe(true);
    expect(isPrivateLanOrigin('http://my-laptop.local:3000')).toBe(true);
  });

  it('rejects public IPs, public domains, invalid octets, and non-http schemes', () => {
    expect(isPrivateLanOrigin('https://evil.com')).toBe(false);
    expect(isPrivateLanOrigin('http://192.168.1.1.evil.com:3000')).toBe(false);
    expect(isPrivateLanOrigin('http://8.8.8.8:3000')).toBe(false);
    expect(isPrivateLanOrigin('http://172.15.0.1:3000')).toBe(false);
    expect(isPrivateLanOrigin('http://172.32.0.1:3000')).toBe(false);
    expect(isPrivateLanOrigin('http://192.168.1.999:3000')).toBe(false);
    expect(isPrivateLanOrigin('javascript:alert(1)')).toBe(false);
    expect(isPrivateLanOrigin('not-a-url')).toBe(false);
  });
});

describe('resolveDevTrustedOrigins', () => {
  it('returns the request Origin when it is a private LAN origin outside production', () => {
    const req = new Request('http://192.168.1.50:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { origin: 'http://192.168.1.50:3000' },
    });

    expect(resolveDevTrustedOrigins(req, { isProduction: false })).toEqual([
      'http://192.168.1.50:3000',
    ]);
  });

  it('falls back to Referer origin when Origin header is absent', () => {
    const req = new Request('http://192.168.1.50:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { referer: 'http://192.168.1.50:3000/login' },
    });

    expect(resolveDevTrustedOrigins(req, { isProduction: false })).toEqual([
      'http://192.168.1.50:3000',
    ]);
  });

  it('returns an empty array for non-LAN origins even in development', () => {
    const req = new Request('http://192.168.1.50:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { origin: 'https://evil.com' },
    });

    expect(resolveDevTrustedOrigins(req, { isProduction: false })).toEqual([]);
  });

  it('always returns an empty array in production', () => {
    const req = new Request('http://192.168.1.50:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { origin: 'http://192.168.1.50:3000' },
    });

    expect(resolveDevTrustedOrigins(req, { isProduction: true })).toEqual([]);
  });

  it('returns an empty array when request is undefined', () => {
    expect(resolveDevTrustedOrigins(undefined, { isProduction: false })).toEqual([]);
  });
});

describe('DEV_ALLOWED_ORIGINS', () => {
  it('includes private LAN hostname patterns for Next.js allowedDevOrigins', () => {
    expect(DEV_ALLOWED_ORIGINS).toContain('127.0.0.1');
    expect(DEV_ALLOWED_ORIGINS).toContain('192.168.*.*');
    expect(DEV_ALLOWED_ORIGINS).toContain('10.*.*.*');
    expect(DEV_ALLOWED_ORIGINS).toContain('172.16.*.*');
    expect(DEV_ALLOWED_ORIGINS).toContain('172.31.*.*');
    expect(DEV_ALLOWED_ORIGINS).toContain('*.local');
  });
});
