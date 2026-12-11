import type { DeviceStatus, NotificationSettings, RegistrationDto, RegistrationInput } from './contract';
import { currentAccount, deactivateStoredDevice, forgetDevice, notificationApi, NotificationApiError, ownDevice, saveDevice, storedDevice } from './client-state';

function supported() { return typeof window !== 'undefined' && window.isSecureContext && typeof Notification !== 'undefined' && typeof PushManager !== 'undefined' && 'serviceWorker' in navigator; }
async function existingSubscription() { return (await navigator.serviceWorker.getRegistration('/'))?.pushManager?.getSubscription(); }
function subscriptionInput(subscription: PushSubscription): RegistrationInput {
  const json = subscription.toJSON();
  if (!json.keys?.auth || !json.keys.p256dh) throw new Error('Đăng ký thông báo không hợp lệ.');
  return { platform: 'web', endpoint: subscription.endpoint, keys: { auth: json.keys.auth, p256dh: json.keys.p256dh } };
}
async function releaseForeignDevice() {
  const saved = storedDevice();
  if (saved?.userId === currentAccount()) return;
  const subscription = await existingSubscription();
  if (subscription) {
    await notificationApi('registrations/release', 'POST', subscriptionInput(subscription));
    await subscription.unsubscribe();
  }
  forgetDevice();
}
export const browserNotificationClient = {
  async getStatus(): Promise<DeviceStatus> {
    if (!supported()) return 'unsupported';
    await releaseForeignDevice();
    const saved = ownDevice();
    if (Notification.permission !== 'granted') {
      if (saved) { await deactivateStoredDevice(); forgetDevice(); }
      return Notification.permission === 'denied' ? 'denied' : 'prompt';
    }
    if (!saved) return 'disabled';
    let row: RegistrationDto;
    try { row = await notificationApi<RegistrationDto>(`registrations/${encodeURIComponent(saved.id)}`); }
    catch (error) { if (error instanceof NotificationApiError && error.status === 404) { forgetDevice(); await releaseForeignDevice(); return 'disabled'; } throw error; }
    if (!row.active) { forgetDevice(); return 'disabled'; }
    const subscription = await existingSubscription();
    if (!subscription) { await deactivateStoredDevice(); forgetDevice(); return 'disabled'; }
    saveDevice(await notificationApi<RegistrationDto>('registrations/reconcile', 'POST', { registrationId: row.id, revision: row.revision, subscription: subscriptionInput(subscription) }));
    return 'enabled';
  },
  async enable(): Promise<void> {
    if (!supported()) throw new Error('Trình duyệt chưa hỗ trợ. Hãy dùng ứng dụng Monetra trên điện thoại.');
    // Ask directly from the click, before unrelated network work consumes activation.
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Thông báo chưa được cho phép. Bạn có thể đổi quyền trong cài đặt trình duyệt.');
    await releaseForeignDevice();
    const settings = await notificationApi<NotificationSettings>('settings');
    if (!settings.webPushPublicKey) throw new Error('Thông báo trình duyệt chưa được cấu hình.');
    await navigator.serviceWorker.register('/monetra-push-sw.js', { scope: '/' });
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription(); const created = !subscription;
    if (!subscription) {
      const binary = atob(settings.webPushPublicKey.replace(/-/g, '+').replace(/_/g, '/'));
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(binary, c => c.charCodeAt(0)) });
    }
    try { saveDevice(await notificationApi<RegistrationDto>('registrations', 'POST', subscriptionInput(subscription))); }
    catch (error) { if (created) await subscription.unsubscribe(); throw error; }
  },
  async disable(): Promise<void> {
    await deactivateStoredDevice();
    if (supported()) {
      const subscription = await existingSubscription();
      if (subscription) {
        // Possession-based release also covers an account switch or lost local ID.
        await notificationApi('registrations/release', 'POST', subscriptionInput(subscription));
        await subscription.unsubscribe();
      }
    }
    forgetDevice();
  },
  async sendTest(): Promise<void> {
    if (!ownDevice()) throw new Error('Hãy bật thông báo trên thiết bị này trước.');
    if (!supported()) throw new Error('Trình duyệt này chưa hỗ trợ thông báo.');
    if (Notification.permission !== 'granted') throw new Error('Hãy cho phép Monetra gửi thông báo trong cài đặt trình duyệt.');
    const registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration?.active) throw new Error('Dịch vụ thông báo chưa sẵn sàng. Hãy tắt và bật lại thông báo trên thiết bị này.');
    // Preview on this device immediately; daily summaries still use server push.
    const options: NotificationOptions & { renotify: boolean } = {
      body: 'Đây là thông báo thử trên thiết bị này.', data: { kind: 'test' },
      tag: 'monetra-test', icon: '/icon.png', renotify: true, requireInteraction: true,
    };
    await registration.showNotification('Monetra', options);
  },
};
