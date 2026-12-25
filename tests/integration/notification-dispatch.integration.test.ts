import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/features/notifications/providers/expo', () => ({ getExpoReceipts: vi.fn(async () => ({})), sendExpoPush: vi.fn() }));
import { eq, sql } from 'drizzle-orm';
import { db, closeDb } from '@/db';
import { notificationRegistrations, notificationSettings, notificationSnapshots, notificationDeliveries } from '@/db/schema';
import { registerDevice, setHideAmounts } from '@/features/notifications/service';
import { materializePage, claimDeliveries, loadClaimMessage, completeDelivery, withClaimSubmission, checkReceipts } from '@/features/notifications/delivery-repository';
import { getExpoReceipts } from '@/features/notifications/providers/expo';
import { createTestUser, resetTestDb } from '../helpers/db';
import { createWallet } from '@/features/wallets/service';
import { createCategory } from '@/features/categories/service';
import { createTransaction } from '@/features/transactions/service';
import { wallets } from '@/db/schema';
describe('durable daily delivery', () => {
  beforeEach(resetTestDb); afterAll(closeDb);
  const now = new Date('2026-12-10T17:00:00Z');
  async function setup() {
    const owner = await createTestUser('notify-owner');
    const device = await registerDevice(owner, { platform: 'expo', os: 'android', token: 'ExpoPushToken[notify-test]' });
    await db.update(notificationRegistrations).set({ enabledAt: new Date('2026-12-09T00:00:00Z') }).where(eq(notificationRegistrations.id, device.id));
    await db.update(notificationSettings).set({ nextNotificationAt: now }).where(eq(notificationSettings.userId, owner));
    return { owner, device };
  }
  it('materializes zero days once and only claims each delivery once concurrently', async () => {
    const { owner } = await setup();
    await Promise.all([materializePage(now, 200), materializePage(now, 200)]);
    expect(await db.select().from(notificationSnapshots)).toHaveLength(1);
    const claims = (await Promise.all([claimDeliveries(now, 200), claimDeliveries(now, 200)])).flat();
    expect(claims).toHaveLength(1);
    await setHideAmounts(owner, true);
    expect((await loadClaimMessage(claims[0]!, now))?.message.body).toBe('Tổng kết thu chi ngày 10/12 đã sẵn sàng.');
    await completeDelivery(claims[0]!, { status: 'accepted' }, now);
    expect(await claimDeliveries(new Date('2026-12-10T17:10:00Z'), 200)).toHaveLength(0);
  });
  it('does not send a queued summary after reassignment and never retries unknown submissions', async () => {
    const { device } = await setup(); await materializePage(now, 200);
    const [claim] = await claimDeliveries(now, 200);
    const other = await createTestUser('notify-other');
    await registerDevice(other, { platform: 'expo', os: 'android', token: 'ExpoPushToken[notify-test]' });
    expect(await loadClaimMessage(claim!, now)).toBeNull();
    await completeDelivery(claim!, { status: 'unknown' }, now);
    expect(await claimDeliveries(new Date('2026-12-10T17:10:00Z'), 200)).toHaveLength(0);
    expect((await db.select().from(notificationDeliveries))[0]?.status).toBe('unknown');
    expect(device.id).toBeTruthy();
  });
  it('counts occurrence dates across archived wallets, excludes transfers and freezes snapshots', async () => {
    const { owner } = await setup();
    const wallet = await createWallet(owner, { name: 'Cash', type: 'cash', openingBalance: 1000000 });
    const second = await createWallet(owner, { name: 'Bank', type: 'bank', openingBalance: 0 });
    const income = await createCategory(owner, { name: 'Income', kind: 'income', icon: 'tag', color: '#16a34a' });
    const expense = await createCategory(owner, { name: 'Expense', kind: 'expense', icon: 'tag', color: '#ef4444' });
    await createTransaction(owner, { type: 'income', amount: 500000, walletId: wallet.id, categoryId: income.id, occurredAt: new Date('2026-12-10T01:00:00Z') });
    await createTransaction(owner, { type: 'expense', amount: 200000, walletId: wallet.id, categoryId: expense.id, occurredAt: new Date('2026-12-09T18:00:00Z') });
    await createTransaction(owner, { type: 'income', amount: 400000, walletId: wallet.id, categoryId: income.id, occurredAt: new Date('2026-12-09T01:00:00Z') });
    await createTransaction(owner, { type: 'income', amount: 999, walletId: wallet.id, categoryId: income.id, occurredAt: now });
    await createTransaction(owner, { type: 'transfer', amount: 100, walletId: wallet.id, toWalletId: second.id, occurredAt: new Date('2026-12-10T01:00:00Z') });
    await db.update(wallets).set({ archivedAt: now }).where(eq(wallets.id, wallet.id));
    await materializePage(now, 200);
    const [snapshot] = await db.select().from(notificationSnapshots);
    expect(snapshot).toMatchObject({ income: 500000, expense: 200000, previousIncome: 400000, previousExpense: 0 });
    await materializePage(new Date('2026-12-10T17:20:00Z'), 200);
    expect(await db.select().from(notificationSnapshots)).toEqual([snapshot]);
  });
  it('retries definite failures, rejects stale completion and never replays stale submitting claims', async () => {
    await setup(); await materializePage(now, 200);
    const [first] = await claimDeliveries(now, 200);
    await completeDelivery(first!, { status: 'retryable' }, now);
    expect(await claimDeliveries(new Date('2026-12-10T17:00:59Z'), 200)).toHaveLength(0);
    const [retry] = await claimDeliveries(new Date('2026-12-10T17:01:00Z'), 200);
    expect(retry?.attemptId).not.toBe(first?.attemptId);
    await completeDelivery(first!, { status: 'accepted' }, now);
    expect((await db.select().from(notificationDeliveries))[0]?.status).toBe('submitting');
    expect(await claimDeliveries(new Date('2026-12-10T17:03:01Z'), 200)).toHaveLength(0);
    expect((await db.select().from(notificationDeliveries))[0]?.status).toBe('unknown');
  });
  it('does not let reassignment finish while the previous owner submission is in flight', async () => {
    await setup(); await materializePage(now, 200);
    const [claim] = await claimDeliveries(now, 4);
    const other = await createTestUser('guard-other'); const events: string[] = [];
    let entered!: () => void; let proceed!: () => void;
    const started = new Promise<void>(resolve => { entered = resolve; });
    const gate = new Promise<void>(resolve => { proceed = resolve; });
    const submission = withClaimSubmission(claim!, now, async () => { entered(); await gate; events.push('submitted'); return { status: 'accepted' }; });
    await started;
    const reassignment = registerDevice(other, { platform: 'expo', os: 'android', token: 'ExpoPushToken[notify-test]' }).then(() => { events.push('reassigned'); });
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(events).toEqual([]); proceed(); await Promise.all([submission, reassignment]);
    expect(events).toEqual(['submitted', 'reassigned']);
  });
  it('deactivates a late accepted token from its receipt after the daily send deadline', async () => {
    await setup(); await materializePage(now, 200);
    const late = new Date('2026-12-10T17:50:00Z');
    const [claim] = await claimDeliveries(late, 4);
    await completeDelivery(claim!, { status: 'accepted', receiptId: 'late-receipt' }, late);
    vi.mocked(getExpoReceipts).mockResolvedValueOnce({ 'late-receipt': { status: 'invalid' } });
    await checkReceipts(new Date('2026-12-10T18:05:00Z'));
    expect((await db.select().from(notificationRegistrations))[0]?.active).toBe(false);
  });
  it('does not let a locked receipt delay other notification work', async () => {
    await setup(); await materializePage(now, 200);
    const [claim] = await claimDeliveries(now, 4);
    await completeDelivery(claim!, { status: 'accepted', receiptId: 'locked-receipt' }, now);
    let release!: () => void; let locked!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const ready = new Promise<void>(resolve => { locked = resolve; });
    const blocker = db.transaction(async tx => {
      await tx.execute(sql`select id from notification_deliveries where id = ${claim!.id}::uuid for update`);
      locked(); await gate;
    });
    await ready;
    const checking = checkReceipts(new Date(now.getTime() + 16 * 60000));
    try {
      const finished = await Promise.race([checking.then(() => true), new Promise<boolean>(resolve => setTimeout(() => resolve(false), 500))]);
      expect(finished).toBe(true);
    } finally { release(); await blocker; await checking; }
  });
});
