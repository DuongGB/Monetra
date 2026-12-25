import type { NotificationInboxResponse, NotificationSettings } from './contract';
import * as inboxRepo from './inbox-repository';
import * as repo from './repository';
import { markInboxReadSchema, reconcileRegistrationSchema, registrationIdSchema, registrationSchema, notificationSettingsSchema } from './schema';
import { AppError } from '@/lib/result';
import { db } from '@/db';
import { notificationRegistrations } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { sendWebPush } from './providers/web-push';
import { sendExpoPush } from './providers/expo';

export async function registerDevice(userId: string, input: unknown) {
  const parsed = registrationSchema.parse(input);
  return repo.upsertRegistration(userId, parsed);
}
export async function disableDevice(userId: string, id: string): Promise<void> {
  if (!await repo.deactivateRegistration(userId, registrationIdSchema.parse(id))) throw new AppError('NOT_FOUND', 'Thiết bị không tồn tại.');
}
export async function getRegistration(userId: string, id: string) {
  return repo.findRegistration(userId, registrationIdSchema.parse(id));
}
export async function getNotificationSettings(userId: string): Promise<NotificationSettings> {
  return { ...await repo.readNotificationPreferences(userId), webPushPublicKey: process.env.WEB_PUSH_PUBLIC_KEY || null, nativeAvailable: true };
}
export async function updateNotificationSettings(userId: string, input: unknown, now = new Date()) {
  await repo.writeNotificationPreferences(userId, notificationSettingsSchema.parse(input), now);
  return getNotificationSettings(userId);
}
export const setHideAmounts = repo.writeHideAmounts;
export const reserveTestSend = repo.reserveTest;
export async function reconcileDevice(userId: string, raw: unknown) {
  const input = reconcileRegistrationSchema.parse(raw);
  return repo.reconcileRegistration(userId, input.registrationId, input.revision, input.subscription);
}

export async function getNotificationInbox(userId: string): Promise<NotificationInboxResponse> {
  return inboxRepo.listInAppNotifications(userId);
}
export async function markNotificationInboxRead(userId: string, raw: unknown): Promise<{ unreadCount: number }> {
  return inboxRepo.markInAppNotificationsRead(userId, markInboxReadSchema.parse(raw));
}
export async function sendTestNotification(userId: string, registrationId: string, now = new Date()): Promise<void> {
  registrationIdSchema.parse(registrationId);
  if (!await reserveTestSend(userId, registrationId, now)) throw new AppError('CONFLICT', 'Vui lòng đợi một phút trước khi thử lại.');
  const [row] = await db.select().from(notificationRegistrations).where(and(eq(notificationRegistrations.id, registrationId), eq(notificationRegistrations.userId, userId), eq(notificationRegistrations.active, true)));
  if (!row) throw new AppError('NOT_FOUND', 'Thiết bị không tồn tại.');
  const message = { title: 'Monetra', body: 'Thông báo thử đã được gửi thành công.', data: { kind: 'test' as const }, tag: 'monetra-test', expiresAt: new Date(now.getTime() + 60000).toISOString() };
  const outcome = row.subscription.platform === 'web' ? await sendWebPush(row.subscription, message) : await sendExpoPush(row.subscription, message);
  if (outcome.status === 'invalid') await disableDevice(userId, registrationId);
  if (outcome.status !== 'accepted') throw new AppError('CONFLICT', 'Chưa xác nhận được thông báo thử. Kiểm tra quyền thông báo và thử lại sau.');
}
