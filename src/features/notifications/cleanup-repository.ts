import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { setNotificationDbBudget } from './db-budget';
import { getRetentionCutoff, NOTIFICATION_RETENTION_DAYS } from './schedule';

export { getRetentionCutoff, NOTIFICATION_RETENTION_DAYS };

export async function cleanupExpiredNotifications(
  now: Date,
  deadline?: number,
  batchLimit = 500,
): Promise<{ inApp: number; deliveries: number; occurrences: number; snapshots: number }> {
  const cutoff = getRetentionCutoff(now).toISOString();
  const limit = Math.max(1, Math.min(batchLimit, 1000));

  return db.transaction(async (tx) => {
    await setNotificationDbBudget(tx, deadline);
    const [counts] = await tx.execute<{
      in_app: number;
      deliveries: number;
      occurrences: number;
      snapshots: number;
    }>(sql`
      with deleted_in_app as (
        delete from in_app_notifications
        where id in (
          select id from in_app_notifications
          where created_at < ${cutoff}::timestamptz
          order by created_at asc
          limit ${limit}
        )
        returning id
      ),
      deleted_deliveries as (
        delete from notification_deliveries
        where id in (
          select id from notification_deliveries
          where scheduled_at < ${cutoff}::timestamptz
          order by scheduled_at asc
          limit ${limit}
        )
        returning id
      ),
      deleted_occurrences as (
        delete from notification_occurrences
        where id in (
          select id from notification_occurrences
          where scheduled_at < ${cutoff}::timestamptz
          order by scheduled_at asc
          limit ${limit}
        )
        returning id
      ),
      deleted_snapshots as (
        delete from notification_snapshots
        where id in (
          select s.id from notification_snapshots s
          where s.cutoff < ${cutoff}::timestamptz
            and not exists (
              select 1 from in_app_notifications i
              where i.snapshot_id = s.id and i.id not in (select id from deleted_in_app)
            )
            and not exists (
              select 1 from notification_deliveries d
              where d.snapshot_id = s.id and d.id not in (select id from deleted_deliveries)
            )
          order by s.cutoff asc
          limit ${limit}
        )
        returning id
      )
      select
        (select count(*)::int from deleted_in_app) as in_app,
        (select count(*)::int from deleted_deliveries) as deliveries,
        (select count(*)::int from deleted_occurrences) as occurrences,
        (select count(*)::int from deleted_snapshots) as snapshots
    `);

    return {
      inApp: Number(counts?.in_app ?? 0),
      deliveries: Number(counts?.deliveries ?? 0),
      occurrences: Number(counts?.occurrences ?? 0),
      snapshots: Number(counts?.snapshots ?? 0),
    };
  });
}
