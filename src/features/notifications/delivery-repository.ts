import { and, eq, gte, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { db, type Db } from '@/db';
import { notificationSnapshots as snapshots, notificationDeliveries as deliveries, notificationRegistrations as registrations, notificationSettings as settings } from '@/db/schema';
import { formatSummaryMessage, getSummaryWindow } from './summary';
import { getExpoReceipts } from './providers/expo';
import type { SendOutcome } from './providers/types';

export type DeliveryClaim = { id: string; userId: string; registrationId: string; registrationRevision: number; attemptId: string };

export { materializePage, claimDeliveries, hasRemainingDeliveries } from './queue-repository';

export async function loadClaimMessage(claim: DeliveryClaim, now: Date, connection: Pick<Db, 'select'> = db) {
  const [row] = await connection.select({ registration: registrations, snapshot: snapshots, hideAmounts: settings.hideAmounts }).from(deliveries)
    .innerJoin(registrations, and(eq(registrations.id, deliveries.registrationId), eq(registrations.userId, deliveries.userId), eq(registrations.revision, deliveries.registrationRevision), eq(registrations.active, true)))
    .innerJoin(snapshots, and(eq(snapshots.id, deliveries.snapshotId), eq(snapshots.userId, deliveries.userId)))
    .leftJoin(settings, eq(settings.userId, deliveries.userId))
    .where(and(eq(deliveries.id, claim.id), eq(deliveries.attemptId, claim.attemptId), eq(deliveries.status, 'submitting')));
  if (!row || now >= getSummaryWindow(row.snapshot.day).expiresAt) return null;
  const s = row.snapshot;
  return { registration: row.registration.subscription, message: formatSummaryMessage({ day: s.day, cutoff: s.cutoff.toISOString(), today: { income: s.income, expense: s.expense }, yesterday: { income: s.previousIncome, expense: s.previousExpense } }, row.hideAmounts ?? false) };
}

export async function completeDelivery(claim: DeliveryClaim, outcome: SendOutcome, now: Date) {
  await db.transaction(async tx => {
    const [row] = await tx.select().from(deliveries).where(and(eq(deliveries.id, claim.id), eq(deliveries.attemptId, claim.attemptId), eq(deliveries.status, 'submitting'))).for('update');
    if (!row) return;
    const delay = Math.max([60, 300, 900][Math.min(row.attempts - 1, 2)]!, outcome.status === 'retryable' ? outcome.retryAfterSeconds ?? 0 : 0);
    const nextAttemptAt = new Date(now.getTime() + (outcome.status === 'accepted' && outcome.receiptId ? 900 : delay) * 1000);
    const status = outcome.status === 'retryable' && nextAttemptAt >= getSummaryWindow(row.day).expiresAt ? 'failed' : outcome.status;
    await tx.update(deliveries).set({ status, nextAttemptAt, receiptId: outcome.status === 'accepted' ? outcome.receiptId ?? null : null }).where(eq(deliveries.id, row.id));
    if (outcome.status === 'invalid') await tx.update(registrations).set({ active: false, revision: sql`${registrations.revision} + 1` }).where(and(eq(registrations.id, claim.registrationId), eq(registrations.userId, claim.userId), eq(registrations.revision, claim.registrationRevision)));
  });
}

export async function withClaimSubmission(claim: DeliveryClaim, now: Date, send: (payload: NonNullable<Awaited<ReturnType<typeof loadClaimMessage>>>) => Promise<SendOutcome>): Promise<SendOutcome | null> {
  return db.transaction(async tx => {
    await tx.execute(sql`set local statement_timeout = '5s'`);
    // Lock only this registration. Completion keeps its delivery→registration
    // order in a separate transaction after this lock has been released.
    const [registration] = await tx.select({ id: registrations.id }).from(registrations).where(and(eq(registrations.id, claim.registrationId), eq(registrations.userId, claim.userId), eq(registrations.revision, claim.registrationRevision), eq(registrations.active, true))).for('update');
    if (!registration) return null;
    const payload = await loadClaimMessage(claim, now, tx);
    return payload ? send(payload) : null;
  });
}

export async function checkReceipts(now: Date): Promise<boolean> {
  const recent = new Date(now.getTime() - 24 * 3600000);
  const eligible = and(eq(deliveries.status, 'accepted'), isNotNull(deliveries.receiptId), isNull(deliveries.receiptCheckedAt), gte(deliveries.submittedAt, recent));
  const rows = await db.select().from(deliveries).where(and(eligible, lte(deliveries.nextAttemptAt, now))).orderBy(deliveries.nextAttemptAt).limit(25);
  if (rows.length) await db.update(deliveries).set({ nextAttemptAt: new Date(now.getTime() + 15 * 60000) }).where(inArray(deliveries.id, rows.map(row => row.id)));
  const receipts = await getExpoReceipts(rows.map(r => r.receiptId!));
  const definitive = Object.fromEntries(Object.entries(receipts).filter(([, value]) => value.status !== 'unknown'));
  if (Object.keys(definitive).length) await db.execute(sql`
    with results as (select key as receipt_id, value->>'status' as status from jsonb_each(${JSON.stringify(definitive)}::jsonb)), updated as (
      update notification_deliveries d set receipt_checked_at = ${now.toISOString()}::timestamptz,
        status = case when r.status = 'accepted' then 'accepted' when r.status = 'invalid' then 'invalid' else 'failed' end
      from results r where d.receipt_id = r.receipt_id and d.status = 'accepted' and d.receipt_checked_at is null
      returning d.registration_id, d.user_id, d.registration_revision, d.status
    ) update notification_registrations r set active = false, revision = r.revision + 1 from updated u
      where u.status = 'invalid' and r.id = u.registration_id and r.user_id = u.user_id and r.revision = u.registration_revision
  `);
  return (await db.select({ id: deliveries.id }).from(deliveries).where(eligible).limit(1)).length > 0;
}
