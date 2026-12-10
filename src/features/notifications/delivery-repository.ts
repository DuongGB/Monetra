import { randomUUID } from 'node:crypto';
import { and, asc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { notificationRuns as runs, notificationSnapshots as snapshots, notificationDeliveries as deliveries, notificationRegistrations as registrations, notificationSettings as settings, transactions } from '@/db/schema';
import { formatSummaryMessage, getSummaryWindow } from './summary';
import { getExpoReceipts } from './providers/expo';
import type { SendOutcome } from './providers/types';

export type DeliveryClaim = { id: string; userId: string; registrationId: string; registrationRevision: number; attemptId: string };

export async function materializePage(day: string, now: Date, limit: number) {
  const window = getSummaryWindow(day);
  if (now < window.cutoff || now >= window.expiresAt) return { discovered: 0, complete: true };
  return db.transaction(async tx => {
    await tx.insert(runs).values({ day }).onConflictDoNothing();
    const [run] = await tx.select().from(runs).where(eq(runs.day, day)).for('update');
    if (run!.complete) return { discovered: 0, complete: true };
    const page = await tx.select().from(registrations).where(and(eq(registrations.active, true), lte(registrations.enabledAt, window.cutoff), run!.cursor ? gt(registrations.id, run!.cursor) : undefined)).orderBy(asc(registrations.id)).limit(Math.min(limit, 200));
    for (const device of page) {
      let [snapshot] = await tx.select().from(snapshots).where(and(eq(snapshots.userId, device.userId), eq(snapshots.day, day)));
      if (!snapshot) {
        const [totals] = await tx.select({
          income: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' and ${transactions.occurredAt} >= ${window.start.toISOString()}::timestamptz then ${transactions.amount} else 0 end), 0)`,
          expense: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' and ${transactions.occurredAt} >= ${window.start.toISOString()}::timestamptz then ${transactions.amount} else 0 end), 0)`,
          previousIncome: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' and ${transactions.occurredAt} < ${window.start.toISOString()}::timestamptz then ${transactions.amount} else 0 end), 0)`,
          previousExpense: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' and ${transactions.occurredAt} < ${window.start.toISOString()}::timestamptz then ${transactions.amount} else 0 end), 0)`,
        }).from(transactions).where(and(eq(transactions.userId, device.userId), gte(transactions.occurredAt, window.previousStart), lt(transactions.occurredAt, window.cutoff)));
        [snapshot] = await tx.insert(snapshots).values({ userId: device.userId, day, cutoff: window.cutoff, income: Number(totals!.income), expense: Number(totals!.expense), previousIncome: Number(totals!.previousIncome), previousExpense: Number(totals!.previousExpense) }).returning();
      }
      await tx.insert(deliveries).values({ userId: device.userId, registrationId: device.id, registrationRevision: device.revision, snapshotId: snapshot!.id, day, nextAttemptAt: now }).onConflictDoNothing();
    }
    const complete = page.length < Math.min(limit, 200);
    await tx.update(runs).set({ complete, ...(page.length ? { cursor: page[page.length - 1]!.id } : {}) }).where(eq(runs.day, day));
    return { discovered: page.length, complete };
  });
}

export async function claimDeliveries(day: string, now: Date, limit: number): Promise<DeliveryClaim[]> {
  const { cutoff, expiresAt } = getSummaryWindow(day);
  if (now < cutoff || now >= expiresAt) return [];
  return db.transaction(async tx => {
    await tx.update(deliveries).set({ status: 'unknown' }).where(and(eq(deliveries.day, day), eq(deliveries.status, 'submitting'), lt(deliveries.submittedAt, new Date(now.getTime() - 120000))));
    const rows = await tx.select().from(deliveries).where(and(eq(deliveries.day, day), inArray(deliveries.status, ['pending', 'retryable']), lte(deliveries.nextAttemptAt, now))).orderBy(asc(deliveries.nextAttemptAt), asc(deliveries.id)).limit(Math.min(limit, 200)).for('update', { skipLocked: true });
    const claims: DeliveryClaim[] = [];
    for (const row of rows) {
      const attemptId = randomUUID();
      await tx.update(deliveries).set({ status: 'submitting', submittedAt: now, attemptId, attempts: row.attempts + 1 }).where(eq(deliveries.id, row.id));
      claims.push({ id: row.id, userId: row.userId, registrationId: row.registrationId, registrationRevision: row.registrationRevision, attemptId });
    }
    return claims;
  });
}

export async function loadClaimMessage(claim: DeliveryClaim, now: Date) {
  const [row] = await db.select({ registration: registrations, snapshot: snapshots, hideAmounts: settings.hideAmounts }).from(deliveries)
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
    const nextAttemptAt = new Date(now.getTime() + delay * 1000);
    const status = outcome.status === 'retryable' && nextAttemptAt >= getSummaryWindow(row.day).expiresAt ? 'failed' : outcome.status;
    await tx.update(deliveries).set({ status, nextAttemptAt, receiptId: outcome.status === 'accepted' ? outcome.receiptId ?? null : null }).where(eq(deliveries.id, row.id));
    if (outcome.status === 'invalid') await tx.update(registrations).set({ active: false, revision: sql`${registrations.revision} + 1` }).where(and(eq(registrations.id, claim.registrationId), eq(registrations.userId, claim.userId), eq(registrations.revision, claim.registrationRevision)));
  });
}

export async function checkReceipts(day: string, now: Date) {
  const rows = await db.select().from(deliveries).where(and(eq(deliveries.day, day), eq(deliveries.status, 'accepted'), isNotNull(deliveries.receiptId), isNull(deliveries.receiptCheckedAt), lte(deliveries.submittedAt, new Date(now.getTime() - 15 * 60000)))).limit(200);
  const receipts = await getExpoReceipts(rows.map(r => r.receiptId!));
  for (const row of rows) {
    const receipt = receipts[row.receiptId!]; if (!receipt) continue;
    await db.update(deliveries).set({ receiptCheckedAt: now, ...(receipt.status !== 'accepted' ? { status: receipt.status === 'invalid' ? 'invalid' as const : 'failed' as const } : {}) }).where(and(eq(deliveries.id, row.id), eq(deliveries.status, 'accepted')));
    if (receipt.status === 'invalid') await db.update(registrations).set({ active: false, revision: sql`${registrations.revision} + 1` }).where(and(eq(registrations.id, row.registrationId), eq(registrations.userId, row.userId), eq(registrations.revision, row.registrationRevision)));
  }
}
