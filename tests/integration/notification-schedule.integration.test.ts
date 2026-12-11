import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { db, closeDb } from '@/db';
import { notificationSettings, notificationRegistrations, notificationOccurrences, notificationDeliveries, notificationSnapshots } from '@/db/schema';
import { registerDevice, getNotificationSettings, updateNotificationSettings } from '@/features/notifications/service';
import { materializePage, claimDeliveries, loadClaimMessage } from '@/features/notifications/delivery-repository';
import { createTestUser, resetTestDb } from '../helpers/db';
import { createWallet } from '@/features/wallets/service';
import { createCategory } from '@/features/categories/service';
import { createTransaction } from '@/features/transactions/service';

const midnight = new Date('2026-12-10T17:00:00Z');
async function setup(id: string, time = '00:00', due = midnight) {
  const owner = await createTestUser(id);
  const device = await registerDevice(owner, { platform: 'expo', os: 'android', token: `ExpoPushToken[${id}]` });
  await updateNotificationSettings(owner, { notificationTime: time });
  await db.update(notificationSettings).set({ nextNotificationAt: due }).where(eq(notificationSettings.userId, owner));
  await db.update(notificationRegistrations).set({ enabledAt: new Date(midnight.getTime() - 86400000) }).where(eq(notificationRegistrations.id, device.id));
  return { owner, device };
}
describe('user-selected daily schedules', () => {
  beforeEach(resetTestDb); afterAll(closeDb);
  it('defaults to midnight and preserves time when saving privacy', async () => {
    const owner = await createTestUser('prefs');
    expect(await getNotificationSettings(owner)).toMatchObject({ notificationTime: '00:00', hideAmounts: false });
    await updateNotificationSettings(owner, { notificationTime: '08:00' });
    const before = await getNotificationSettings(owner);
    await updateNotificationSettings(owner, { hideAmounts: true });
    await updateNotificationSettings(owner, { notificationTime: '08:00' });
    expect(await getNotificationSettings(owner)).toMatchObject({ notificationTime: '08:00', hideAmounts: true, nextNotificationAt: before.nextNotificationAt });
    const other = await createTestUser('other');
    expect((await getNotificationSettings(other)).notificationTime).toBe('00:00');
  });
  it('discovers later due accounts even after the midnight occurrence completes', async () => {
    await setup('early');
    await setup('late', '08:00', new Date('2026-12-11T01:00:00Z'));
    await materializePage(midnight, 200);
    expect(await db.select().from(notificationOccurrences)).toHaveLength(1);
    await materializePage(new Date('2026-12-11T01:00:00Z'), 200);
    expect(await db.select().from(notificationOccurrences)).toHaveLength(2);
    expect((await db.select().from(notificationSnapshots)).map(row => row.day)).toEqual(['2026-12-10', '2026-12-10']);
    const claims = await claimDeliveries(new Date('2026-12-11T01:00:00Z'), 4);
    expect(claims).toHaveLength(1);
    expect((await loadClaimMessage(claims[0]!, new Date('2026-12-11T01:00:00Z')))?.message.expiresAt).toBe('2026-12-11T02:00:00.000Z');
  });
  it('overlapping ticks queue only once and skip a device enabled at the scheduled instant', async () => {
    const { owner } = await setup('overlap');
    const newDevice = await registerDevice(owner, { platform: 'expo', os: 'ios', token: 'ExpoPushToken[new-device]' });
    await db.update(notificationRegistrations).set({ enabledAt: midnight }).where(eq(notificationRegistrations.id, newDevice.id));
    await Promise.all([materializePage(midnight, 200), materializePage(midnight, 200)]);
    expect(await db.select().from(notificationOccurrences)).toHaveLength(1);
    expect(await db.select().from(notificationDeliveries)).toHaveLength(1);
  });
  it('skips expired outages without historical catch-up or work for opted-out accounts', async () => {
    await setup('outage');
    const inactive = await setup('inactive');
    await db.update(notificationRegistrations).set({ active: false }).where(eq(notificationRegistrations.id, inactive.device.id));
    await materializePage(new Date('2026-12-12T18:30:00Z'), 200);
    expect(await db.select().from(notificationDeliveries)).toHaveLength(0);
    expect(await db.select().from(notificationOccurrences)).toHaveLength(0);
    const [row] = await db.select().from(notificationSettings).where(eq(notificationSettings.userId, 'outage'));
    expect(row!.nextNotificationAt!.toISOString()).toBe('2026-12-13T17:00:00.000Z');
  });
  it('does not regenerate the same report when time is changed after queuing', async () => {
    const { owner } = await setup('edited');
    await materializePage(midnight, 200);
    await updateNotificationSettings(owner, { notificationTime: '08:00' }, new Date('2026-12-10T18:00:00Z'));
    expect((await getNotificationSettings(owner)).nextNotificationAt).toBe('2026-12-12T01:00:00.000Z');
    await materializePage(new Date('2026-12-11T01:00:00Z'), 200);
    expect(await db.select().from(notificationOccurrences)).toHaveLength(1);
    expect(await db.select().from(notificationDeliveries)).toHaveLength(1);
  });
  it('counts the entire previous day including its last millisecond and excludes today', async () => {
    const { owner } = await setup('boundaries', '08:00', new Date('2026-12-11T01:00:00Z'));
    const wallet = await createWallet(owner, { name: 'Cash', type: 'cash', openingBalance: 0 });
    const category = await createCategory(owner, { name: 'Income', kind: 'income', icon: 'tag', color: '#16a34a' });
    for (const [amount, date] of [[5, '2026-12-08T17:00:00Z'], [10, '2026-12-09T17:00:00Z'], [20, '2026-12-10T16:59:59.999Z'], [40, '2026-12-10T17:00:00Z']] as const) {
      await createTransaction(owner, { type: 'income', amount, walletId: wallet.id, categoryId: category.id, occurredAt: new Date(date) });
    }
    await materializePage(new Date('2026-12-11T01:00:00Z'), 200);
    const [snapshot] = await db.select().from(notificationSnapshots);
    expect(snapshot).toMatchObject({ day: '2026-12-10', income: 30, previousIncome: 5, version: 2 });
    expect(snapshot!.cutoff.toISOString()).toBe('2026-12-10T17:00:00.000Z');
  });
  it('resumes more than 200 devices without losing devices behind the occurrence cursor', async () => {
    const { owner } = await setup('many');
    await db.insert(notificationRegistrations).values(Array.from({ length: 205 }, (_, index) => ({
      userId: owner, destinationDigest: `many-${index}`, platform: 'expo' as const,
      subscription: { platform: 'expo' as const, os: 'ios' as const, token: `ExpoPushToken[many-${index}]` },
      enabledAt: new Date(midnight.getTime() - 1000),
    })));
    expect((await materializePage(midnight, 200)).discovered).toBe(200);
    expect((await materializePage(new Date(midnight.getTime() + 60000), 200)).discovered).toBe(6);
    expect(await db.select().from(notificationDeliveries)).toHaveLength(206);
    expect(await db.select().from(notificationSnapshots)).toHaveLength(1);
  });
  it('serializes a time edit with discovery without duplicating that report day', async () => {
    const { owner } = await setup('racing');
    await Promise.all([
      materializePage(midnight, 200),
      updateNotificationSettings(owner, { notificationTime: '08:00' }, midnight),
    ]);
    await materializePage(new Date('2026-12-11T01:00:00Z'), 200);
    expect(await db.select().from(notificationOccurrences)).toHaveLength(1);
    expect(await db.select().from(notificationDeliveries)).toHaveLength(1);
  });
  it('processes different report days together when a retry window crosses midnight', async () => {
    await setup('before-midnight', '23:59', new Date('2026-12-11T16:59:00Z'));
    await setup('at-midnight', '00:00', new Date('2026-12-11T17:00:00Z'));
    await materializePage(new Date('2026-12-11T16:59:00Z'), 200);
    await materializePage(new Date('2026-12-11T17:00:00Z'), 200);
    const claims = await claimDeliveries(new Date('2026-12-11T17:00:00Z'), 4);
    expect(claims).toHaveLength(2);
    const messages = await Promise.all(claims.map(claim => loadClaimMessage(claim, new Date('2026-12-11T17:00:00Z'))));
    expect(messages.map(payload => payload!.message.data)).toEqual(expect.arrayContaining([{ kind: 'daily-summary', day: '2026-12-10' }, { kind: 'daily-summary', day: '2026-12-11' }]));
  });
  it('never reuses a legacy partial snapshot or duplicates an already attempted legacy delivery', async () => {
    const { owner, device } = await setup('legacy');
    const [legacy] = await db.insert(notificationSnapshots).values({ userId: owner, day: '2026-12-10', version: 1, cutoff: new Date('2026-12-10T16:59:00Z'), income: 999, expense: 0, previousIncome: 0, previousExpense: 0 }).returning();
    await db.insert(notificationDeliveries).values({ userId: owner, registrationId: device.id, registrationRevision: 1, snapshotId: legacy!.id, day: '2026-12-10', scheduledAt: new Date('2026-12-10T16:59:00Z'), expiresAt: new Date('2026-12-10T17:59:00Z'), nextAttemptAt: midnight, status: 'accepted' });
    await materializePage(midnight, 200);
    expect((await db.select().from(notificationSnapshots)).map(row => row.version).sort()).toEqual([1, 2]);
    expect(await db.select().from(notificationDeliveries)).toHaveLength(1);
    expect(await claimDeliveries(midnight, 4)).toHaveLength(0);
  });
  it('does not lose future scheduling when first enable overlaps the due tick', async () => {
    const owner = await createTestUser('enable-race');
    const token = 'ExpoPushToken[enable-race]';
    const digest = createHash('sha256').update(token).digest('hex');
    await db.insert(notificationSettings).values({ userId: owner, nextNotificationAt: midnight });
    let release!: () => void; let locked!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const ready = new Promise<void>(resolve => { locked = resolve; });
    const blocker = db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${digest}, 0))`);
      locked(); await gate;
    });
    await ready;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(midnight.getTime() - 1));
    const enabling = registerDevice(owner, { platform: 'expo', os: 'android', token });
    try {
      let waiting = false;
      for (let attempt = 0; attempt < 100; attempt++) {
        const [row] = await db.execute<{ waiting: boolean }>(sql`select exists (select 1 from pg_locks where locktype = 'advisory' and not granted) as waiting`);
        if (row!.waiting) { waiting = true; break; }
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      expect(waiting).toBe(true);
      vi.setSystemTime(midnight);
      await materializePage(midnight, 200);
      release(); await blocker; await enabling;
      const [preference] = await db.select().from(notificationSettings).where(eq(notificationSettings.userId, owner));
      expect(preference!.nextNotificationAt).not.toBeNull();
    } finally { release(); await blocker; await enabling; vi.useRealTimers(); }
  });
  it('queues the device even when a conflicting snapshot commits after the statement starts', async () => {
    const { owner } = await setup('snapshot-race');
    await db.insert(notificationOccurrences).values({ userId: owner, day: '2026-12-10', scheduledAt: midnight, expiresAt: new Date(midnight.getTime() + 3600000) });
    let release!: () => void; let inserted!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const ready = new Promise<void>(resolve => { inserted = resolve; });
    const writer = db.transaction(async tx => {
      await tx.insert(notificationSnapshots).values({ userId: owner, day: '2026-12-10', cutoff: midnight, version: 2, income: 123, expense: 0, previousIncome: 0, previousExpense: 0 });
      inserted(); await gate;
    });
    await ready;
    const materializing = materializePage(midnight, 200);
    try {
      let waiting = false;
      for (let attempt = 0; attempt < 100; attempt++) {
        const [row] = await db.execute<{ waiting: boolean }>(sql`select exists (select 1 from pg_locks where locktype = 'transactionid' and not granted) as waiting`);
        if (row!.waiting) { waiting = true; break; }
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      expect(waiting).toBe(true);
      release(); await writer; await materializing;
      expect(await db.select().from(notificationDeliveries)).toHaveLength(1);
      expect((await db.select().from(notificationSnapshots))[0]!.income).toBe(123);
    } finally { release(); await writer; await materializing; }
  });
});
