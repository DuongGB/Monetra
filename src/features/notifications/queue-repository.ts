import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { notificationRuns as runs, notificationDeliveries as deliveries } from '@/db/schema';
import { getSummaryWindow } from './summary';
import type { DeliveryClaim } from './delivery-repository';

export async function materializePage(day: string, now: Date, limit: number) {
  const window = getSummaryWindow(day);
  if (now < window.cutoff || now >= window.expiresAt) return { discovered: 0, complete: true };
  const pageSize = Math.max(1, Math.min(limit, 200));
  return db.transaction(async tx => {
    await tx.execute(sql`set local statement_timeout = '5s'`);
    await tx.insert(runs).values({ day }).onConflictDoNothing();
    const [run] = await tx.select().from(runs).where(eq(runs.day, day)).for('update');
    if (run!.complete) return { discovered: 0, complete: true };
    // One statement supplies a consistent aggregate for all owners in the page,
    // inserts only missing snapshots, and queues their device deliveries.
    const [result] = await tx.execute<{ discovered: number; page_cursor: string | null }>(sql`
      with page as materialized (
        select id, user_id, revision from notification_registrations
        where active = true and enabled_at <= ${window.cutoff.toISOString()}::timestamptz
          ${run!.cursor ? sql`and id > ${run!.cursor}::uuid` : sql``}
        order by id limit ${pageSize}
      ), owners as (select distinct user_id from page), totals as (
        select o.user_id,
          coalesce(sum(t.amount) filter (where t.type = 'income' and t.occurred_at >= ${window.start.toISOString()}::timestamptz), 0) as income,
          coalesce(sum(t.amount) filter (where t.type = 'expense' and t.occurred_at >= ${window.start.toISOString()}::timestamptz), 0) as expense,
          coalesce(sum(t.amount) filter (where t.type = 'income' and t.occurred_at < ${window.start.toISOString()}::timestamptz), 0) as previous_income,
          coalesce(sum(t.amount) filter (where t.type = 'expense' and t.occurred_at < ${window.start.toISOString()}::timestamptz), 0) as previous_expense
        from owners o left join transactions t on t.user_id = o.user_id
          and t.occurred_at >= ${window.previousStart.toISOString()}::timestamptz and t.occurred_at < ${window.cutoff.toISOString()}::timestamptz
        group by o.user_id
      ), inserted as (
        insert into notification_snapshots (id, user_id, day, cutoff, income, expense, previous_income, previous_expense)
        select gen_random_uuid(), user_id, ${day}, ${window.cutoff.toISOString()}::timestamptz, income, expense, previous_income, previous_expense from totals
        on conflict (user_id, day) do nothing returning id, user_id
      ), known_snapshots as (
        select id, user_id from inserted union all
        select s.id, s.user_id from notification_snapshots s join owners o on o.user_id = s.user_id where s.day = ${day}
      ), queued as (
        insert into notification_deliveries (id, user_id, registration_id, registration_revision, snapshot_id, day, next_attempt_at)
        select gen_random_uuid(), p.user_id, p.id, p.revision, s.id, ${day}, ${now.toISOString()}::timestamptz from page p join known_snapshots s on s.user_id = p.user_id
        on conflict (registration_id, day) do nothing returning id
      ) select (select count(*)::int from page) as discovered, (select id from page order by id desc limit 1) as page_cursor
    `);
    const discovered = Number(result!.discovered); const complete = discovered < pageSize;
    await tx.update(runs).set({ complete, ...(result!.page_cursor ? { cursor: result!.page_cursor } : {}) }).where(eq(runs.day, day));
    return { discovered, complete };
  });
}

export async function claimDeliveries(day: string, now: Date, limit: number): Promise<DeliveryClaim[]> {
  const { cutoff, expiresAt } = getSummaryWindow(day);
  if (now < cutoff || now >= expiresAt) return [];
  return db.transaction(async tx => {
    await tx.execute(sql`set local statement_timeout = '5s'`);
    await tx.execute(sql`update notification_deliveries set status = 'unknown' where day = ${day} and status = 'submitting' and submitted_at < ${new Date(now.getTime() - 120000).toISOString()}::timestamptz`);
    return tx.execute<DeliveryClaim>(sql`
      with due as (
        select id from notification_deliveries where day = ${day} and status in ('pending', 'retryable') and next_attempt_at <= ${now.toISOString()}::timestamptz
        order by next_attempt_at, id limit ${Math.max(1, Math.min(limit, 4))} for update skip locked
      ) update notification_deliveries d set status = 'submitting', submitted_at = ${now.toISOString()}::timestamptz, attempt_id = gen_random_uuid(), attempts = d.attempts + 1
      from due where d.id = due.id
      returning d.id, d.user_id as "userId", d.registration_id as "registrationId", d.registration_revision as "registrationRevision", d.attempt_id as "attemptId"
    `);
  });
}
export async function hasRemainingDeliveries(day: string): Promise<boolean> {
  return (await db.select({ id: deliveries.id }).from(deliveries).where(and(eq(deliveries.day, day), inArray(deliveries.status, ['pending', 'retryable', 'submitting']))).limit(1)).length > 0;
}
