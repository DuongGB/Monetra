import type { NotificationUnavailableReason } from '../../../src/features/notifications/contract';

export function getNativeNotificationUnavailableReason(input: { expoGo: boolean; physicalDevice: boolean; platform: string; projectId: unknown }): NotificationUnavailableReason | null {
  if (input.expoGo) return 'expo-go';
  if (input.platform !== 'android' && input.platform !== 'ios') return 'unsupported-platform';
  if (!input.physicalDevice) return 'unsupported-device';
  if (typeof input.projectId !== 'string' || !input.projectId.trim()) return 'missing-project';
  return null;
}
