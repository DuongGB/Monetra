import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bindNotificationAccount, getNotificationDeviceClient, reconcileNotificationAccount } from '@/features/notifications/client';
import { requestNativeNotification } from '@/features/notifications/native-client';
describe('native bridge resilience', () => {
  const calls: string[] = [];
  let unavailableReason: 'expo-go' | undefined;
  beforeEach(() => {
    calls.length = 0;
    unavailableReason = undefined;
    const target = new EventTarget() as EventTarget & Record<string, unknown>;
    const values = new Map([['monetra-notification-device', JSON.stringify({ id: 'device', userId: 'account-a' })]]);
    Object.assign(target, { top: target, __monetraNotificationNonce: 'nonce', localStorage: { getItem: (key: string) => values.get(key) ?? null, removeItem: (key: string) => values.delete(key) }, ReactNativeWebView: { postMessage: (raw: string) => {
      const request = JSON.parse(raw); calls.push(request.action);
      const reply = { channel: request.channel, requestId: request.requestId, status: request.action === 'status' ? 'unavailable' : 'disabled', ...(request.action === 'status' && !unavailableReason ? { error: 'Expo unavailable' } : {}), ...(unavailableReason ? { unavailableReason } : {}) };
      queueMicrotask(() => target.dispatchEvent(new CustomEvent('monetra-notification-response', { detail: reply })));
    } } });
    vi.stubGlobal('window', target); vi.stubGlobal('crypto', {}); bindNotificationAccount('account-a');
  });
  it('correlates a response in the documented insecure HTTP preview without randomUUID', async () => {
    expect((await requestNativeNotification('disable')).status).toBe('disabled');
  });
  it('signals authenticated navigation readiness before an unavailable provider token refresh', async () => {
    await expect(reconcileNotificationAccount()).rejects.toThrow('Expo unavailable');
    expect(calls.indexOf('account-ready')).toBeGreaterThanOrEqual(0);
    expect(calls.indexOf('account-ready')).toBeLessThan(calls.indexOf('status'));
  });
  it('preserves the Expo Go limitation for the Settings explanation', async () => {
    unavailableReason = 'expo-go';
    const client = getNotificationDeviceClient();
    expect(await client.getStatus()).toBe('unavailable');
    expect(client.getUnavailableReason?.()).toBe('expo-go');
  });
});
