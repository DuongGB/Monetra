import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { inAppNotifications, notificationSettings, notificationSnapshots } from '@/db/schema';
import type { InAppNotificationDto, NotificationInboxResponse } from './contract';
import { ensureInAppSchedule } from './repository';
import { formatSummaryMessage, getSummaryReportPath } from './summary';

async function countUnread(userId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(inAppNotifications)
    .where(and(eq(inAppNotifications.userId, userId), isNull(inAppNotifications.readAt)));
  return Number(row?.total ?? 0);
}

export async function listInAppNotifications(
  userId: string,
  limit = 30,
): Promise<NotificationInboxResponse> {
  await ensureInAppSchedule(userId);

  const clampedLimit = Math.max(1, Math.min(limit, 50));
  const [[settingsRow], rows, unreadCount] = await Promise.all([
    db
      .select({ hideAmounts: notificationSettings.hideAmounts })
      .from(notificationSettings)
      .where(eq(notificationSettings.userId, userId))
      .limit(1),
    db
      .select({
        id: inAppNotifications.id,
        kind: inAppNotifications.kind,
        day: inAppNotifications.day,
        readAt: inAppNotifications.readAt,
        createdAt: inAppNotifications.createdAt,
        cutoff: notificationSnapshots.cutoff,
        income: notificationSnapshots.income,
        expense: notificationSnapshots.expense,
        previousIncome: notificationSnapshots.previousIncome,
        previousExpense: notificationSnapshots.previousExpense,
      })
      .from(inAppNotifications)
      .innerJoin(
        notificationSnapshots,
        and(
          eq(notificationSnapshots.id, inAppNotifications.snapshotId),
          eq(notificationSnapshots.userId, inAppNotifications.userId),
        ),
      )
      .where(eq(inAppNotifications.userId, userId))
      .orderBy(desc(inAppNotifications.createdAt), desc(inAppNotifications.id))
      .limit(clampedLimit),
    countUnread(userId),
  ]);

  const hideAmounts = settingsRow?.hideAmounts ?? false;

  const items: InAppNotificationDto[] = rows.map((row) => {
    const message = formatSummaryMessage(
      {
        day: row.day,
        cutoff: row.cutoff.toISOString(),
        today: { income: Number(row.income), expense: Number(row.expense) },
        yesterday: { income: Number(row.previousIncome), expense: Number(row.previousExpense) },
      },
      hideAmounts,
      row.createdAt,
    );

    return {
      id: row.id,
      kind: row.kind,
      day: row.day,
      title: message.title,
      body: message.body,
      href: getSummaryReportPath(row.day),
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  });

  return { items, unreadCount };
}

export async function markInAppNotificationsRead(
  userId: string,
  target: { id: string } | { all: true },
  now = new Date(),
): Promise<{ unreadCount: number }> {
  const condition =
    'all' in target
      ? and(eq(inAppNotifications.userId, userId), isNull(inAppNotifications.readAt))
      : and(
          eq(inAppNotifications.userId, userId),
          eq(inAppNotifications.id, target.id),
          isNull(inAppNotifications.readAt),
        );

  await db.update(inAppNotifications).set({ readAt: now }).where(condition);
  return { unreadCount: await countUnread(userId) };
}
