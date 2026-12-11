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
  it('releases an unbound surviving subscription on sign-in, before treating the new account as disabled', async () => {
    let released = false; let unsubscribed = false;
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => ({ endpoint: 'https://push.test/old-account', toJSON: () => ({ keys: { auth: 'secret-auth', p256dh: 'secret-key' } }), unsubscribe: async () => { unsubscribed = true; } }) } }) } });
    vi.stubGlobal('fetch', async (url: string) => { if (url.endsWith('/release')) released = true; return new Response('{}'); });
    expect(await getNotificationDeviceClient().getStatus()).toBe('disabled');
    expect(released).toBe(true); expect(unsubscribed).toBe(true);
  });
  it('conditionally reconciles a rotated browser subscription under its existing consent revision', async () => {
    values.set('monetra-notification-device', JSON.stringify({ userId: 'test-user', id: 'device-id' }));
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => ({ endpoint: 'https://push.test/new-endpoint', toJSON: () => ({ keys: { auth: 'new-auth', p256dh: 'new-key' } }) }) } }) } });
    const changes: unknown[] = [];
    vi.stubGlobal('fetch', async (_url: string, options: RequestInit) => {
      if (options.method === 'POST') changes.push(JSON.parse(String(options.body)));
      return new Response(JSON.stringify({ id: 'device-id', platform: 'web', active: true, revision: options.method === 'POST' ? 4 : 3 }));
    });
    expect(await getNotificationDeviceClient().getStatus()).toBe('enabled');
    expect(changes).toEqual([{ registrationId: 'device-id', revision: 3, subscription: { platform: 'web', endpoint: 'https://push.test/new-endpoint', keys: { auth: 'new-auth', p256dh: 'new-key' } } }]);
  });
  it('displays a browser test directly without a server request or permission prompt', async () => {
    values.set('monetra-notification-device', JSON.stringify({ userId: 'test-user', id: 'device-id' }));
    const showNotification = vi.fn(async () => {});
    const requestPermission = vi.fn();
    vi.stubGlobal('Notification', { permission: 'granted', requestPermission });
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ active: { state: 'activated' }, showNotification }) } });
    const fetch = vi.fn(async () => { throw new Error('Server unavailable'); });
    vi.stubGlobal('fetch', fetch);
    await getNotificationDeviceClient().sendTest();
    await getNotificationDeviceClient().sendTest();
    expect(showNotification).toHaveBeenCalledTimes(2);
    expect(showNotification).toHaveBeenLastCalledWith('Monetra', expect.objectContaining({
      body: 'Đây là thông báo thử trên thiết bị này.', data: { kind: 'test' },
      tag: 'monetra-test', renotify: true, requireInteraction: true,
    }));
    expect(fetch).not.toHaveBeenCalled();
    expect(requestPermission).not.toHaveBeenCalled();
  });
  it('rejects a test when browser notification permission was revoked', async () => {
    values.set('monetra-notification-device', JSON.stringify({ userId: 'test-user', id: 'device-id' }));
    const showNotification = vi.fn();
    vi.stubGlobal('Notification', { permission: 'denied', requestPermission: vi.fn() });
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ active: {}, showNotification }) } });
    await expect(getNotificationDeviceClient().sendTest()).rejects.toThrow('cho phép');
    expect(showNotification).not.toHaveBeenCalled();
  });
  it('reports a missing active worker instead of claiming the test was displayed', async () => {
    values.set('monetra-notification-device', JSON.stringify({ userId: 'test-user', id: 'device-id' }));
    vi.stubGlobal('Notification', { permission: 'granted' });
    await expect(getNotificationDeviceClient().sendTest()).rejects.toThrow('chưa sẵn sàng');
  });
  it('surfaces a browser display failure instead of reporting successful delivery', async () => {
    values.set('monetra-notification-device', JSON.stringify({ userId: 'test-user', id: 'device-id' }));
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ active: {}, showNotification: async () => { throw new Error('Display rejected'); } }) } });
    await expect(getNotificationDeviceClient().sendTest()).rejects.toThrow('Display rejected');
  });
});
