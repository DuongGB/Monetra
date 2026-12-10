import type { DeviceStatus, NativeRequest, NativeResponse, RegistrationDto } from './contract';
import { currentAccount, deactivateStoredDevice, forgetDevice, notificationApi, ownDevice, saveDevice, storedDevice } from './client-state';

declare global { interface Window { ReactNativeWebView?: { postMessage(message: string): void }; __monetraNotificationNonce?: string; } }
export function isNativeNotificationShell() { return typeof window !== 'undefined' && !!window.ReactNativeWebView; }
export function requestNativeNotification(action: NativeRequest['action']): Promise<NativeResponse> {
  return new Promise((resolve, reject) => {
    if (!window.ReactNativeWebView) { reject(new Error('Ứng dụng chưa sẵn sàng.')); return; }
    const requestId = crypto.randomUUID();
    const finish = () => { clearTimeout(timer); window.removeEventListener('monetra-notification-response', listener); };
    const timer = setTimeout(() => { finish(); reject(new Error('Không thể kết nối thông báo trên thiết bị. Vui lòng thử lại.')); }, 20000);
    const listener = (event: Event) => {
      const data = (event as CustomEvent<NativeResponse>).detail;
      if (!data || data.channel !== 'monetra-notifications' || data.requestId !== requestId) return;
      finish(); if (data.error) reject(new Error(data.error)); else resolve(data);
    };
    window.addEventListener('monetra-notification-response', listener);
    if (!window.__monetraNotificationNonce || window.top !== window) { finish(); reject(new Error('Ứng dụng chưa sẵn sàng. Vui lòng thử lại.')); return; }
    window.ReactNativeWebView.postMessage(JSON.stringify({ channel: 'monetra-notifications', requestId, action, nonce: window.__monetraNotificationNonce } satisfies NativeRequest));
  });
}
export const nativeNotificationClient = {
  async getStatus(): Promise<DeviceStatus> {
    const response = await requestNativeNotification('status');
    const saved = storedDevice();
    if (saved && saved.userId !== currentAccount()) {
      if (response.token && response.os) await notificationApi('registrations/release', 'POST', { platform: 'expo', token: response.token, os: response.os });
      await requestNativeNotification('disable'); forgetDevice(); return 'disabled';
    }
    if (response.status !== 'enabled') {
      if (ownDevice()) { await deactivateStoredDevice(); forgetDevice(); }
      return response.status;
    }
    if (!ownDevice()) {
      if (response.token && response.os) await notificationApi('registrations/release', 'POST', { platform: 'expo', token: response.token, os: response.os });
      await requestNativeNotification('disable'); return 'disabled';
    }
    if (!response.token || !response.os) return 'unavailable';
    const previous = ownDevice()!;
    const current = await notificationApi<RegistrationDto>(`registrations/${encodeURIComponent(previous.id)}`);
    if (!current.active) { await requestNativeNotification('disable'); forgetDevice(); return 'disabled'; }
    // Authenticated, consent-preserving reconciliation handles token rotation.
    const updated = await notificationApi<RegistrationDto>('registrations', 'POST', { platform: 'expo', token: response.token, os: response.os });
    if (updated.id !== previous.id) await notificationApi(`registrations/${encodeURIComponent(previous.id)}`, 'DELETE');
    saveDevice(updated);
    return 'enabled';
  },
  async enable(): Promise<void> {
    const response = await requestNativeNotification('enable');
    if (response.status !== 'enabled' || !response.token || !response.os) throw new Error('Hãy cho phép thông báo trong cài đặt thiết bị.');
    try { saveDevice(await notificationApi<RegistrationDto>('registrations', 'POST', { platform: 'expo', token: response.token, os: response.os })); }
    catch (error) { await requestNativeNotification('disable'); throw error; }
  },
  async disable(): Promise<void> {
    await deactivateStoredDevice();
    const current = await requestNativeNotification('status');
    if (current.token && current.os) await notificationApi('registrations/release', 'POST', { platform: 'expo', token: current.token, os: current.os });
    await requestNativeNotification('disable'); forgetDevice();
  },
  async sendTest(): Promise<void> {
    const saved = ownDevice(); if (!saved) throw new Error('Hãy bật thông báo trên thiết bị này trước.');
    await notificationApi('test', 'POST', { registrationId: saved.id });
  },
};
