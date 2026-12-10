import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { parseNotificationRequest } from './notification-bridge';
import { getNativeNotificationUnavailableReason } from './notification-availability';

const CONSENT_KEY = 'monetra.daily-summary-consent';
const TOKEN_KEY = 'monetra.daily-summary-registered-token';
export type NativeNotificationStatus = 'unsupported' | 'prompt' | 'denied' | 'disabled' | 'enabled' | 'unavailable';
const projectId = () => process.env.EXPO_PUBLIC_EAS_PROJECT_ID || Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
function unavailableReason() { return getNativeNotificationUnavailableReason({ expoGo: Constants.executionEnvironment === ExecutionEnvironment.StoreClient, physicalDevice: Device.isDevice, platform: Platform.OS, projectId: projectId() }); }
export async function getNativeNotificationStatus(): Promise<NativeNotificationStatus> {
  if (unavailableReason()) return 'unavailable';
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return permission.canAskAgain ? 'prompt' : 'denied';
  return await SecureStore.getItemAsync(CONSENT_KEY) === '1' ? 'enabled' : 'disabled';
}
export async function enableNativeNotifications(): Promise<{ token: string; os: 'android' | 'ios' }> {
  if (unavailableReason() || (Platform.OS !== 'android' && Platform.OS !== 'ios')) throw new Error('Cần bản cài đặt Monetra có cấu hình thông báo.');
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('daily-summary', { name: 'Tổng kết hằng ngày', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Hãy cho phép Monetra gửi thông báo trong cài đặt thiết bị.');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
  await SecureStore.setItemAsync(CONSENT_KEY, '1');
  return { token, os: Platform.OS };
}
export async function disableNativeNotifications(): Promise<void> { await SecureStore.deleteItemAsync(CONSENT_KEY); await SecureStore.deleteItemAsync(TOKEN_KEY); }

export async function handleNotificationBridgeMessage(raw: string, currentUrl: string, trustedOrigin: string, nonce?: string): Promise<string | null> {
  const message = parseNotificationRequest(raw, currentUrl, trustedOrigin, nonce);
  if (!message) return null;
  try {
    if (message.action === 'account-ready') return JSON.stringify({ channel: message.channel, requestId: message.requestId, status: 'disabled' });
    if (message.action === 'registered') {
      if (await SecureStore.getItemAsync(CONSENT_KEY) === '1') await SecureStore.setItemAsync(TOKEN_KEY, message.token!);
      return JSON.stringify({ channel: message.channel, requestId: message.requestId, status: 'enabled' });
    }
    const cleanupToken = await SecureStore.getItemAsync(TOKEN_KEY) ?? undefined;
    if (message.action === 'binding') return JSON.stringify({ channel: message.channel, requestId: message.requestId, status: cleanupToken ? 'enabled' : 'disabled', cleanupToken, os: Platform.OS });
    if (message.action === 'disable') { await disableNativeNotifications(); return JSON.stringify({ channel: message.channel, requestId: message.requestId, status: 'disabled' }); }
    if (message.action === 'enable') return JSON.stringify({ channel: message.channel, requestId: message.requestId, status: 'enabled', ...await enableNativeNotifications() });
    const status = await getNativeNotificationStatus();
    let token: string | undefined;
    if (status === 'enabled') {
      try { token = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data; }
      catch { token = cleanupToken; }
    }
    return JSON.stringify({ channel: message.channel, requestId: message.requestId, status: status === 'enabled' && !token ? 'unavailable' : status, unavailableReason: unavailableReason() ?? undefined, token, cleanupToken, os: Platform.OS });
  } catch { return JSON.stringify({ channel: message.channel, requestId: message.requestId, status: 'unavailable', unavailableReason: unavailableReason() ?? undefined, error: 'Không thể cập nhật thông báo. Kiểm tra quyền và kết nối rồi thử lại.' }); }
}

export function initializeNativeNotifications(onTap: (data: unknown) => void): () => void {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return () => {};
  Notifications.setNotificationHandler({ handleNotification: async () => {
    const consented = await SecureStore.getItemAsync(CONSENT_KEY) === '1';
    return { shouldShowBanner: consented, shouldShowList: consented, shouldPlaySound: consented, shouldSetBadge: false };
  } });
  const subscription = Notifications.addNotificationResponseReceivedListener(response => {
    onTap(response.notification.request.content.data);
    void Notifications.clearLastNotificationResponseAsync();
  });
  void Notifications.getLastNotificationResponseAsync().then(response => {
    if (response) { onTap(response.notification.request.content.data); void Notifications.clearLastNotificationResponseAsync(); }
  }).catch(() => {});
  return () => subscription.remove();
}
