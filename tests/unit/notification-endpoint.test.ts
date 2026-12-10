import { describe, expect, it } from 'vitest';
import { isPublicAddress, resolvePushEndpoint } from '@/features/notifications/providers/endpoint';
describe('push endpoint network safety', () => {
  it.each(['http://push.test/a', 'https://127.0.0.1/a', 'https://[::1]/a', 'https://localhost/a', 'https://a:b@push.test/a', 'https://push.test:8443/a'])('rejects unsafe destination %s', async url => {
    await expect(resolvePushEndpoint(url)).rejects.toThrow();
  });
  it('rejects mixed DNS answers and mapped internal addresses', async () => {
    await expect(resolvePushEndpoint('https://push.test/a', async () => [{ address: '8.8.8.8', family: 4 }, { address: '10.0.0.1', family: 4 }])).rejects.toThrow();
    await expect(resolvePushEndpoint('https://push.test/a', async () => [{ address: '::ffff:127.0.0.1', family: 6 }])).rejects.toThrow();
  });
  it('returns the checked address for connection pinning', async () => {
    const target = await resolvePushEndpoint('https://push.test/path', async () => [{ address: '8.8.8.8', family: 4 }]);
    expect(target.address).toBe('8.8.8.8'); expect(target.url.hostname).toBe('push.test');
  });
  it('rejects reserved IPv6 ranges regardless of zero padding', () => {
    expect(isPublicAddress('2001:0db8::1')).toBe(false);
    expect(isPublicAddress('2001::1')).toBe(false);
    expect(isPublicAddress('2001:4860:4860::8888')).toBe(true);
  });
});
