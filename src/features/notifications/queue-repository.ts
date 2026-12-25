import { sql } from 'drizzle-orm';
import { db } from '@/db';
import type { DeliveryClaim } from './delivery-repository';
import { discoverOccurrences } from './occurrence-repository';
import { setNotificationDbBudget } from './db-budget';

export async function materializePage(now: Date, limit: number, deadline?: number) {
  await discoverOccurrences(now, deadline);
  const pageSize = Math.max(1, Math.min(limit, 200));
  return db.transaction(async tx => {
    await setNotificationDbBudget(tx, deadline);
    const [result] = await tx.execute<{ discovered: number; complete: boolean }>(sql`
      with candidates as materialized (
        select * from notification_occurrences
        where not complete and scheduled_at <= ${now.toISOString()}::timestamptz and expires_at > ${now.toISOString()}::timestamptz
        order by scheduled_at, id limit 200 for update skip locked
      ), page as materialized (
        select o.id as occurrence_id, o.user_id, o.day, o.scheduled_at, o.expires_at, r.id, r.revision
        from candidates o join notification_registrations r on r.user_id = o.user_id and r.active
          and r.enabled_at < o.scheduled_at and (o.cursor is null or r.id > o.cursor)
        order by o.scheduled_at, o.id, r.id limit ${pageSize}
      ), owners as (
        select distinct user_id, day from candidates
      ), windows as (
        select *, day::date::timestamp at time zone 'Asia/Ho_Chi_Minh' as start_at,
          (day::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' as cutoff,
          (day::date - 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' as previous_start from owners
      ), totals as (
        select o.user_id, o.day, o.cutoff,
          coalesce(sum(t.amount) filter (where t.type = 'income' and t.occurred_at >= o.start_at), 0) as income,
          coalesce(sum(t.amount) filter (where t.type = 'expense' and t.occurred_at >= o.start_at), 0) as expense,
          coalesce(sum(t.amount) filter (where t.type = 'income' and t.occurred_at < o.start_at), 0) as previous_income,
          coalesce(sum(t.amount) filter (where t.type = 'expense' and t.occurred_at < o.start_at), 0) as previous_expense
        from windows o left join transactions t on t.user_id = o.user_id
          and t.occurred_at >= o.previous_start and t.occurred_at < o.cutoff
        group by o.user_id, o.day, o.cutoff
      ), inserted as (
        insert into notification_snapshots (user_id, day, cutoff, version, income, expense, previous_income, previous_expense)
        select user_id, day, cutoff, 2, income, expense, previous_income, previous_expense from totals
        -- A no-op conflict update returns an existing immutable snapshot even
        -- when it committed after this statement's Read Committed snapshot.
        on conflict (user_id, day, version) do update set cutoff = notification_snapshots.cutoff returning id, user_id, day
      ), known as (
        select id, user_id, day from inserted
      ), in_app as (
        insert into in_app_notifications (user_id, kind, day, snapshot_id, created_at)
        select c.user_id, 'daily-summary', c.day, s.id, c.scheduled_at
        from candidates c join known s on s.user_id = c.user_id and s.day = c.day
        on conflict (user_id, kind, day) do nothing returning id
      ), queued as (
        insert into notification_deliveries (user_id, registration_id, registration_revision, snapshot_id, day, scheduled_at, expires_at, next_attempt_at)
        select p.user_id, p.id, p.revision, s.id, p.day, p.scheduled_at, p.expires_at, ${now.toISOString()}::timestamptz
        from page p join known s on s.user_id = p.user_id and s.day = p.day
        on conflict (registration_id, day) do nothing returning id
      ), cursors as (
        select o.id, coalesce((select p.id from page p where p.occurrence_id = o.id order by p.id desc limit 1), o.cursor) as cursor from candidates o
      ), updated as (
        update notification_occurrences o set cursor = c.cursor,
          complete = not exists (select 1 from notification_registrations r where r.user_id = o.user_id and r.active
            and r.enabled_at < o.scheduled_at and (c.cursor is null or r.id > c.cursor))
        from cursors c where o.id = c.id returning o.complete
      ) select ((select count(*)::int from page) + (select count(*)::int from in_app)) as discovered, not exists (select 1 from updated where not complete) as complete
    `);
    return { discovered: Number(result!.discovered), complete: result!.complete };
  });
}

export async function claimDeliveries(now: Date, limit: number, deadline?: number): Promise<DeliveryClaim[]> {
  return db.transaction(async tx => {
    await setNotificationDbBudget(tx, deadline);
    await tx.execute(sql`update notification_deliveries set status = 'unknown' where id in (
      select id from notification_deliveries where status = 'submitting' and submitted_at < ${new Date(now.getTime() - 120000).toISOString()}::timestamptz
      order by submitted_at limit 200 for update skip locked)`);
    return tx.execute<DeliveryClaim>(sql`
      with due as (
        select id from notification_deliveries where status in ('pending', 'retryable')
          and scheduled_at <= ${now.toISOString()}::timestamptz and expires_at > ${now.toISOString()}::timestamptz
          and next_attempt_at <= ${now.toISOString()}::timestamptz
        order by next_attempt_at, id limit ${Math.max(1, Math.min(limit, 4))} for update skip locked
      ) update notification_deliveries d set status = 'submitting', submitted_at = ${now.toISOString()}::timestamptz,
        attempt_id = gen_random_uuid(), attempts = d.attempts + 1 from due where d.id = due.id
      returning d.id, d.user_id as "userId", d.registration_id as "registrationId", d.registration_revision as "registrationRevision", d.attempt_id as "attemptId"
    `);
  });
}
export async function hasRemainingDeliveries(now: Date, deadline?: number): Promise<boolean> {
  return db.transaction(async tx => {
    await setNotificationDbBudget(tx, deadline);
    const [result] = await tx.execute<{ remaining: boolean }>(sql`select (
      exists (select 1 from notification_deliveries where status in ('pending', 'retryable', 'submitting') and expires_at > ${now.toISOString()}::timestamptz)
      or exists (select 1 from notification_occurrences where not complete and expires_at > ${now.toISOString()}::timestamptz)
      or exists (select 1 from notification_settings where next_notification_at <= ${now.toISOString()}::timestamptz)
    ) as remaining`);
    return result!.remaining;
  });
}
