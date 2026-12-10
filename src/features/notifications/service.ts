import type { NotificationSettings } from './contract';
import * as repo from './repository';
import { registrationIdSchema, registrationSchema } from './schema';
import { AppError } from '@/lib/result';

export async function registerDevice(userId: string, input: unknown) {
  return repo.upsertRegistration(userId, registrationSchema.parse(input));
}
export async function disableDevice(userId: string, id: string): Promise<void> {
  if (!await repo.deactivateRegistration(userId, registrationIdSchema.parse(id))) throw new AppError('NOT_FOUND', 'Thiết bị không tồn tại.');
}
export async function getRegistration(userId: string, id: string) {
  return repo.findRegistration(userId, registrationIdSchema.parse(id));
}
export async function getNotificationSettings(userId: string): Promise<NotificationSettings> {
  return { hideAmounts: await repo.readHideAmounts(userId), webPushPublicKey: process.env.WEB_PUSH_PUBLIC_KEY || null, nativeAvailable: true };
}
export const setHideAmounts = repo.writeHideAmounts;
export const reserveTestSend = repo.reserveTest;
