import { describe, expect, it } from 'vitest';
import { getWebsiteOrigin, parseWebUrl } from '../../apps/mobile/src/website-url';

describe('Monetra mobile website origin', () => {
  it('normalizes an HTTPS origin', () => {
    expect(getWebsiteOrigin('https://Monetra.example:443/', false)).toBe('https://monetra.example');
  });

  it.each(['localhost:3000', '192.168.1.10:3000', '10.0.2.2:3000', 'monetra.local', '[::1]'])(
    'allows local HTTP only in development for %s',
    (host) => {
      const url = `http://${host}`;
      expect(getWebsiteOrigin(url, true)).toBe(url);
      expect(getWebsiteOrigin(url, false)).toBeNull();
    },
  );

  it.each([
    undefined,
    'monetra.example',
    'http://monetra.example',
    'https://monetra.example/login',
    'https://monetra.example/?mode=preview',
    'https://monetra.example/#',
  ])('rejects invalid configuration %s', (value) => {
    expect(getWebsiteOrigin(value, true)).toBeNull();
  });
});

describe('Monetra mobile navigation URLs', () => {
  it('preserves the path, query, and fragment for web links', () => {
    const url = 'https://monetra.example/transactions?month=2026-12#history';
    expect(parseWebUrl(url)?.href).toBe(url);
  });

  it.each([
    'https://monetra.example@elsewhere.example/',
    'file:///tmp/test',
    'about:blank',
    'javascript:void(0)',
  ])('rejects unsupported navigation to %s', (url) => {
    expect(parseWebUrl(url)).toBeNull();
  });
});
