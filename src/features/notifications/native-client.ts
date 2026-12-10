import type { DeviceStatus, NativeRequest, NativeResponse, NotificationUnavailableReason, RegistrationDto } from './contract';
import { currentAccount, deactivateStoredDevice, forgetDevice, notificationApi, ownDevice, saveDevice, storedDevice } from './client-state';

declare global { interface Window { ReactNativeWebView?: { postMessage(message: string): void }; __monetraNotificationNonce?: string; } }
export function isNativeNotificationShell() { return typeof window !== 'undefined' && !!window.ReactNativeWebView; }
let requestSequence = 0;
let lastUnavailableReason: NotificationUnavailableReason | null = null;
export function requestNativeNotification(action: NativeRequest['action'], token?: string): Promise<NativeResponse> {
  return new Promise((resolve, reject) => {
    if (!window.ReactNativeWebView) { reject(new Error('Ứng dụng chưa sẵn sàng.')); return; }
    // Correlation is not an authentication secret; the native nonce is. The
    // counter also works in the documented HTTP LAN preview without randomUUID.
    const requestId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `request-${Date.now().toString(36)}-${++requestSequence}`;
    const finish = () => { clearTimeout(timer); window.removeEventListener('monetra-notification-response', listener); };
    const timer = setTimeout(() => { finish(); reject(new Error('Không thể kết nối thông báo trên thiết bị. Vui lòng thử lại.')); }, 20000);
    const listener = (event: Event) => {
      const data = (event as CustomEvent<NativeResponse>).detail;
      if (!data || data.channel !== 'monetra-notifications' || data.requestId !== requestId) return;
      if (action === 'status' || action === 'enable') lastUnavailableReason = data.unavailableReason ?? null;
      finish(); if (data.error) reject(new Error(data.error)); else resolve(data);
    };
    window.addEventListener('monetra-notification-response', listener);
    if (!window.__monetraNotificationNonce || window.top !== window) { finish(); reject(new Error('Ứng dụng chưa sẵn sàng. Vui lòng thử lại.')); return; }
    window.ReactNativeWebView.postMessage(JSON.stringify({ channel: 'monetra-notifications', requestId, action, nonce: window.__monetraNotificationNonce, ...(token ? { token } : {}) } satisfies NativeRequest));
  });
}
async function releaseNativeTokens(response: NativeResponse) {
  if (!response.os) return;
  for (const token of new Set([response.cleanupToken, response.token].filter((value): value is string => !!value))) await notificationApi('registrations/release', 'POST', { platform: 'expo', token, os: response.os });
}
export async function prepareNativeNotificationAccount() {
  const saved = storedDevice();
  if (saved?.userId === currentAccount()) return;
  const binding = await requestNativeNotification('binding');
  await releaseNativeTokens(binding);
  if (saved || binding.cleanupToken) { await requestNativeNotification('disable'); forgetDevice(); }
}
export const nativeNotificationClient = {
  getUnavailableReason(): NotificationUnavailableReason | null { return lastUnavailableReason; },
  async getStatus(): Promise<DeviceStatus> {
    await prepareNativeNotificationAccount();
    const response = await requestNativeNotification('status');
    const saved = storedDevice();
    if (saved && saved.userId !== currentAccount()) {
      await releaseNativeTokens(response);
      await requestNativeNotification('disable'); forgetDevice(); return 'disabled';
    }
    if (response.status === 'unavailable') return 'unavailable';
    if (response.status !== 'enabled') {
      if (ownDevice()) { await deactivateStoredDevice(); forgetDevice(); }
      return response.status;
    }
    if (!ownDevice()) {
      await releaseNativeTokens(response);
      await requestNativeNotification('disable'); return 'disabled';
    }
    if (!response.token || !response.os) return 'unavailable';
    const previous = ownDevice()!;
    const current = await notificationApi<RegistrationDto>(`registrations/${encodeURIComponent(previous.id)}`);
    if (!current.active) { await requestNativeNotification('disable'); forgetDevice(); return 'disabled'; }
    // Authenticated, consent-preserving reconciliation handles token rotation.
    const updated = await notificationApi<RegistrationDto>('registrations/reconcile', 'POST', { registrationId: current.id, revision: current.revision, subscription: { platform: 'expo', token: response.token, os: response.os } });
    saveDevice(updated);
    await requestNativeNotification('registered', response.token);
    return 'enabled';
  },
  async enable(): Promise<void> {
    await prepareNativeNotificationAccount();
    const response = await requestNativeNotification('enable');
    if (response.status !== 'enabled' || !response.token || !response.os) throw new Error('Hãy cho phép thông báo trong cài đặt thiết bị.');
    try { saveDevice(await notificationApi<RegistrationDto>('registrations', 'POST', { platform: 'expo', token: response.token, os: response.os })); await requestNativeNotification('registered', response.token); }
    catch (error) { await requestNativeNotification('disable'); throw error; }
  },
  async disable(): Promise<void> {
    await deactivateStoredDevice();
    const current = await requestNativeNotification('binding');
    await releaseNativeTokens(current);
    await requestNativeNotification('disable'); forgetDevice();
  },
  async sendTest(): Promise<void> {
    const saved = ownDevice(); if (!saved) throw new Error('Hãy bật thông báo trên thiết bị này trước.');
    await notificationApi('test', 'POST', { registrationId: saved.id });
  },
};
