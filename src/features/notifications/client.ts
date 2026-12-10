'use client';
import { bindAccount } from './client-state';
import { browserNotificationClient } from './browser-client';
import { isNativeNotificationShell, nativeNotificationClient, requestNativeNotification } from './native-client';
import type { DeviceStatus } from './contract';
export interface NotificationDeviceClient { getStatus(): Promise<DeviceStatus>; enable(): Promise<void>; disable(): Promise<void>; sendTest(): Promise<void>; }
export const bindNotificationAccount = bindAccount;
export async function markNotificationAccountReady() { if (isNativeNotificationShell()) await requestNativeNotification('account-ready'); }
export function getNotificationDeviceClient(): NotificationDeviceClient { return isNativeNotificationShell() ? nativeNotificationClient : browserNotificationClient; }
export async function prepareNotificationSignOut(): Promise<void> {
  await getNotificationDeviceClient().disable();
}
