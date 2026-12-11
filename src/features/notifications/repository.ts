import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { and, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { notificationRegistrations as registrations, notificationSettings as settings, notificationOccurrences as occurrences, user } from '@/db/schema';
import { getOccurrence, nextNotificationAt } from './schedule';
import type { RegistrationInput, RegistrationDto } from './contract';
import { AppError } from '@/lib/result';

const dto = { id: registrations.id, platform: registrations.platform, active: registrations.active, revision: registrations.revision };
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function upsertRegistration(userId: string, input: RegistrationInput): Promise<RegistrationDto> {
  const destination = input.platform === 'web' ? input.endpoint : input.token;
  const digest = createHash('sha256').update(destination).digest('hex');
  return db.transaction(async tx => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('key share');
    await ensureNotificationSchedule(tx, userId);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${digest}, 0))`);
    const [existing] = await tx.select().from(registrations).where(eq(registrations.destinationDigest, digest)).for('update');
    if (existing && existing.userId === userId && existing.active && isDeepStrictEqual(existing.subscription, input)) {
      return { id: existing.id, platform: existing.platform, active: true, revision: existing.revision };
    }
    if (existing) {
      const [updated] = await tx.update(registrations).set({ userId, platform: input.platform, subscription: input, active: true, revision: existing.revision + 1, enabledAt: new Date(), lastTestAt: null, updatedAt: new Date() }).where(eq(registrations.id, existing.id)).returning(dto);
      return updated!;
    }
    const [created] = await tx.insert(registrations).values({ userId, destinationDigest: digest, subscription: input, platform: input.platform }).returning(dto);
    return created!;
  });
}
export async function findRegistration(userId: string, id: string) {
  const [row] = await db.select(dto).from(registrations).where(and(eq(registrations.id, id), eq(registrations.userId, userId)));
  return row ?? null;
}
export async function deactivateRegistration(userId: string, id: string) {
  const rows = await db.update(registrations).set({ active: false, revision: sql`${registrations.revision} + 1`, updatedAt: new Date() }).where(and(eq(registrations.id, id), eq(registrations.userId, userId))).returning(dto);
  return rows.length > 0;
}
export async function readHideAmounts(userId: string) {
  const [row] = await db.select().from(settings).where(eq(settings.userId, userId));
  return row?.hideAmounts ?? false;
}
export async function readNotificationPreferences(userId: string) {
  const [row] = await db.select().from(settings).where(eq(settings.userId, userId));
  return { hideAmounts: row?.hideAmounts ?? false, notificationTime: row?.notificationTime ?? '00:00', nextNotificationAt: row?.nextNotificationAt?.toISOString() ?? null };
}
export async function writeNotificationPreferences(userId: string, patch: { hideAmounts?: boolean; notificationTime?: string }, now = new Date()) {
  await db.transaction(async tx => {
    await tx.insert(settings).values({ userId }).onConflictDoNothing();
    const [row] = await tx.select().from(settings).where(eq(settings.userId, userId)).for('update');
    let nextAt = row!.nextNotificationAt;
    if (patch.notificationTime !== undefined && patch.notificationTime !== row!.notificationTime) {
      nextAt = nextNotificationAt(patch.notificationTime, now);
      const [existing] = await tx.select({ id: occurrences.id }).from(occurrences).where(and(eq(occurrences.userId, userId), eq(occurrences.day, getOccurrence(nextAt).day)));
      if (existing) nextAt = nextNotificationAt(patch.notificationTime, nextAt);
    }
    await tx.update(settings).set({ ...patch, nextNotificationAt: nextAt }).where(eq(settings.userId, userId));
  });
}
async function ensureNotificationSchedule(tx: Transaction, userId: string, now = new Date()) {
  await tx.insert(settings).values({ userId }).onConflictDoNothing();
  const [row] = await tx.select().from(settings).where(eq(settings.userId, userId)).for('update');
  const [active] = await tx.select({ id: registrations.id }).from(registrations).where(and(eq(registrations.userId, userId), eq(registrations.active, true))).limit(1);
  if (!row!.nextNotificationAt || !active) {
    let nextAt = nextNotificationAt(row!.notificationTime, now);
    const [existing] = await tx.select({ id: occurrences.id }).from(occurrences).where(and(eq(occurrences.userId, userId), eq(occurrences.day, getOccurrence(nextAt).day)));
    if (existing) nextAt = nextNotificationAt(row!.notificationTime, nextAt);
    await tx.update(settings).set({ nextNotificationAt: nextAt }).where(eq(settings.userId, userId));
  }
}
export async function writeHideAmounts(userId: string, hideAmounts: boolean) {
  await db.insert(settings).values({ userId, hideAmounts }).onConflictDoUpdate({ target: settings.userId, set: { hideAmounts } });
}
export async function reserveTest(userId: string, id: string, now: Date) {
  const rows = await db.update(registrations).set({ lastTestAt: now }).where(and(eq(registrations.id, id), eq(registrations.userId, userId), eq(registrations.active, true), or(isNull(registrations.lastTestAt), lte(registrations.lastTestAt, new Date(now.getTime() - 60000))))).returning({ id: registrations.id });
  return rows.length === 1;
}

// Full subscription possession is the same capability required to register it.
// This reveals no prior owner and permits cleanup after account/session changes.
export async function releaseRegistration(input: RegistrationInput) {
  const digest = createHash('sha256').update(input.platform === 'web' ? input.endpoint : input.token).digest('hex');
  await db.update(registrations).set({ active: false, revision: sql`${registrations.revision} + 1`, updatedAt: new Date() })
    .where(and(eq(registrations.destinationDigest, digest), eq(registrations.subscription, input), eq(registrations.active, true)));
}

export async function reconcileRegistration(userId: string, id: string, revision: number, input: RegistrationInput): Promise<RegistrationDto> {
  return db.transaction(async tx => {
    const [row] = await tx.select().from(registrations).where(and(eq(registrations.id, id), eq(registrations.userId, userId))).for('update');
    if (!row || !row.active || row.revision !== revision) throw new AppError('CONFLICT', 'Đăng ký thông báo đã thay đổi. Vui lòng kiểm tra lại.');
    if (isDeepStrictEqual(row.subscription, input)) return { id: row.id, platform: row.platform, active: true, revision: row.revision };
    const destinationDigest = createHash('sha256').update(input.platform === 'web' ? input.endpoint : input.token).digest('hex');
    const [updated] = await tx.update(registrations).set({ subscription: input, platform: input.platform, destinationDigest, revision: row.revision + 1, updatedAt: new Date() }).where(eq(registrations.id, id)).returning(dto);
    return updated!;
  });
}
