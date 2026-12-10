'use client';
import { bindAccount } from './client-state';
import { browserNotificationClient } from './browser-client';
import { isNativeNotificationShell, nativeNotificationClient, prepareNativeNotificationAccount, requestNativeNotification } from './native-client';
import type { DeviceStatus, NotificationUnavailableReason } from './contract';
export interface NotificationDeviceClient { getStatus(): Promise<DeviceStatus>; getUnavailableReason?(): NotificationUnavailableReason | null; enable(): Promise<void>; disable(): Promise<void>; sendTest(): Promise<void>; }
export const bindNotificationAccount = bindAccount;
export async function markNotificationAccountReady() { if (isNativeNotificationShell()) await requestNativeNotification('account-ready'); }
export async function reconcileNotificationAccount(): Promise<DeviceStatus> {
  if (isNativeNotificationShell()) { await prepareNativeNotificationAccount(); await markNotificationAccountReady(); }
  return getNotificationDeviceClient().getStatus();
}
export function getNotificationDeviceClient(): NotificationDeviceClient { return isNativeNotificationShell() ? nativeNotificationClient : browserNotificationClient; }
export async function prepareNotificationSignOut(): Promise<void> {
  await getNotificationDeviceClient().disable();
}
