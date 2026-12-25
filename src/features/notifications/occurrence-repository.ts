import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { setNotificationDbBudget } from './db-budget';

// Share the settings-row lock with time edits; missed windows skip in one step.
export async function discoverOccurrences(now: Date, deadline?: number) {
  await db.transaction(async tx => {
    await setNotificationDbBudget(tx, deadline);
    await tx.execute(sql`
      with due as materialized (
        select s.user_id, s.next_notification_at as scheduled_at,
          (((${now.toISOString()}::timestamptz at time zone 'Asia/Ho_Chi_Minh')::date + s.notification_time::time) at time zone 'Asia/Ho_Chi_Minh') as today_at
        from notification_settings s where s.next_notification_at <= ${now.toISOString()}::timestamptz
        order by s.next_notification_at, s.user_id limit 200 for update skip locked
      ), advanced as (
        update notification_settings s set next_notification_at = case
          when d.today_at > ${now.toISOString()}::timestamptz then d.today_at else d.today_at + interval '1 day' end
        from due d where s.user_id = d.user_id returning s.user_id, d.scheduled_at
      ) insert into notification_occurrences (user_id, day, scheduled_at, expires_at)
      select a.user_id, ((a.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date - 1)::text,
        a.scheduled_at, a.scheduled_at + interval '1 hour' from advanced a
      where a.scheduled_at > ${now.toISOString()}::timestamptz - interval '1 hour'
      on conflict (user_id, day) do nothing
    `);
  });
}
