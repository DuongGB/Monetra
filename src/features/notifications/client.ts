'use client';
import { bindAccount } from './client-state';
import { browserNotificationClient } from './browser-client';
import { clearNotificationSettingsCache } from './settings-cache';
import { isNativeNotificationShell, nativeNotificationClient, prepareNativeNotificationAccount, requestNativeNotification } from './native-client';
import type { DeviceStatus, NotificationUnavailableReason } from './contract';
export interface NotificationDeviceClient { getStatus(): Promise<DeviceStatus>; getUnavailableReason?(): NotificationUnavailableReason | null; enable(): Promise<void>; disable(): Promise<void>; sendTest(): Promise<void>; }
let boundViewerId: string | null = null;
export function bindNotificationAccount(userId: string) {
  if (boundViewerId !== userId) {
    clearNotificationSettingsCache();
    boundViewerId = userId;
  }
  bindAccount(userId);
}
export async function markNotificationAccountReady() { if (isNativeNotificationShell()) await requestNativeNotification('account-ready'); }
export async function reconcileNotificationAccount(): Promise<DeviceStatus> {
  if (isNativeNotificationShell()) { await prepareNativeNotificationAccount(); await markNotificationAccountReady(); }
  return getNotificationDeviceClient().getStatus();
}
export function getNotificationDeviceClient(): NotificationDeviceClient { return isNativeNotificationShell() ? nativeNotificationClient : browserNotificationClient; }
export async function prepareNotificationSignOut(): Promise<void> {
  clearNotificationSettingsCache();
  await getNotificationDeviceClient().disable();
}
