import { z } from 'zod';
import { NOTIFICATION_TIME_PATTERN } from './schedule';
const key = (length: number) => z.string().max(128).regex(/^[A-Za-z0-9_-]+={0,2}$/).refine(v => Buffer.from(v, 'base64url').length === length);
export const registrationSchema = z.discriminatedUnion('platform', [
  z.object({ platform: z.literal('web'), endpoint: z.string().url().max(4096).refine(v => { const u = new URL(v); return u.protocol === 'https:' && (!u.port || u.port === '443') && !u.username && !u.password; }), keys: z.object({ p256dh: key(65), auth: key(16) }).strict() }).strict(),
  z.object({ platform: z.literal('expo'), token: z.string().max(256).regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/), os: z.enum(['android', 'ios']) }).strict(),
]);
export const registrationIdSchema = z.string().uuid();
export const notificationSettingsSchema = z.object({
  hideAmounts: z.boolean().optional(),
  notificationTime: z.string().regex(NOTIFICATION_TIME_PATTERN, 'Giờ thông báo phải có định dạng HH:mm.').optional(),
}).strict().refine(value => value.hideAmounts !== undefined || value.notificationTime !== undefined, 'Chọn cài đặt cần cập nhật.');
export const reconcileRegistrationSchema = z.object({ registrationId: registrationIdSchema, revision: z.number().int().positive(), subscription: registrationSchema }).strict();
export const markInboxReadSchema = z.union([
  z.object({ id: z.string().uuid() }).strict(),
  z.object({ all: z.literal(true) }).strict(),
]);
