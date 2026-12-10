import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bindNotificationAccount, getNotificationDeviceClient, prepareNotificationSignOut } from '@/features/notifications/client';
describe('notification browser consent and cleanup', () => {
  const values = new Map<string, string>();
  beforeEach(() => {
    values.clear();
    vi.stubGlobal('window', { isSecureContext: true, localStorage: { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.stubGlobal('Notification', { permission: 'default', requestPermission: vi.fn(async () => 'denied') });
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => undefined }, userAgent: 'browser' });
    vi.stubGlobal('PushManager', function () {});
    bindNotificationAccount('test-user');
  });
  it('does not ask permission while reading status, and denied enable does not register', async () => {
    expect(await getNotificationDeviceClient().getStatus()).toBe('prompt');
    expect(Notification.requestPermission).not.toHaveBeenCalled();
    await expect(getNotificationDeviceClient().enable()).rejects.toThrow();
    expect(Notification.requestPermission).toHaveBeenCalledOnce();
  });
  it('keeps sign-out blocked if server deactivation fails', async () => {
    values.set('monetra-notification-device', JSON.stringify({ userId: 'test-user', id: 'device-id' }));
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 500 }));
    await expect(prepareNotificationSignOut()).rejects.toThrow();
    expect(values.has('monetra-notification-device')).toBe(true);
  });
  it('releases a surviving browser subscription even if its local registration ID was lost', async () => {
    let unsubscribed = false;
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => ({ endpoint: 'https://push.test/secret', toJSON: () => ({ keys: { auth: 'secret-auth', p256dh: 'secret-key' } }), unsubscribe: async () => { unsubscribed = true; } }) } }) } });
    const requests: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { requests.push(url); return new Response('{}'); });
    await prepareNotificationSignOut();
    expect(requests).toEqual(['/api/notifications/registrations/release']);
    expect(unsubscribed).toBe(true);
  });
});
