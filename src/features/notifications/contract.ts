export type SummaryTotals = { income: number; expense: number };
export type DailySummary = { day: string; cutoff: string; today: SummaryTotals; yesterday: SummaryTotals };
export type PushMessage = {
  title: string; body: string;
  data: { kind: 'daily-summary'; day: string } | { kind: 'test' };
  tag: string; expiresAt: string;
};
export type RegistrationInput =
  | { platform: 'web'; endpoint: string; keys: { p256dh: string; auth: string } }
  | { platform: 'expo'; token: string; os: 'android' | 'ios' };
export type RegistrationDto = { id: string; platform: 'web' | 'expo'; active: boolean; revision: number };
export type NotificationSettings = { hideAmounts: boolean; notificationTime: string; nextNotificationAt: string | null; webPushPublicKey: string | null; nativeAvailable: boolean };
export type InAppNotificationDto = {
  id: string;
  kind: 'daily-summary';
  day: string;
  title: string;
  body: string;
  href: string;
  readAt: string | null;
  createdAt: string;
};
export type NotificationInboxResponse = {
  items: InAppNotificationDto[];
  unreadCount: number;
};
export type DeviceStatus = 'unsupported' | 'prompt' | 'denied' | 'disabled' | 'enabled' | 'unavailable';
export type NotificationUnavailableReason = 'expo-go' | 'missing-project' | 'unsupported-device' | 'unsupported-platform';
export type NativeRequest = { channel: 'monetra-notifications'; requestId: string; action: 'status' | 'binding' | 'registered' | 'enable' | 'disable' | 'account-ready'; nonce?: string; token?: string };
export type NativeResponse = { channel: 'monetra-notifications'; requestId: string; status: DeviceStatus; unavailableReason?: NotificationUnavailableReason; token?: string; cleanupToken?: string; os?: 'android' | 'ios'; error?: string };
