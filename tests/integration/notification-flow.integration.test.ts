import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
const sent = vi.hoisted(() => [] as Array<{ title: string; body: string }>);
vi.mock('@/features/notifications/providers/expo', () => ({ sendExpoPush: async (_input: unknown, message: { title: string; body: string }) => { sent.push(message); return { status: 'accepted' }; }, getExpoReceipts: async () => ({}) }));
vi.mock('@/features/notifications/providers/web-push', () => ({ sendWebPush: async (_input: unknown, message: { title: string; body: string }) => { sent.push(message); return { status: 'accepted' }; } }));
import { db, closeDb } from '@/db';
import { notificationRegistrations, notificationSettings, notificationSnapshots, notificationDeliveries, user } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { createTestUser, resetTestDb } from '../helpers/db';
import { registerDevice, setHideAmounts } from '@/features/notifications/service';
import { runDailySummaryBatch } from '@/features/notifications/worker';

describe('daily summary from opt-in to delivery ledger', () => {
  beforeEach(async () => { sent.length = 0; await resetTestDb(); }); afterAll(closeDb);
  it('uses one account snapshot for both adapters, honors privacy, leaves opted-out users untouched and cleans up deletion', async () => {
    const owner = await createTestUser('flow-owner'); await createTestUser('flow-opted-out');
    await registerDevice(owner, { platform: 'expo', os: 'ios', token: 'ExpoPushToken[flow-test]' });
    await registerDevice(owner, { platform: 'web', endpoint: 'https://push.example.com/secret', keys: { auth: Buffer.alloc(16, 1).toString('base64url'), p256dh: Buffer.alloc(65, 2).toString('base64url') } });
    await db.update(notificationRegistrations).set({ enabledAt: new Date('2026-12-09T00:00:00Z') });
    await setHideAmounts(owner, true);
    await db.update(notificationSettings).set({ nextNotificationAt: new Date('2026-12-10T17:00:00Z') }).where(eq(notificationSettings.userId, owner));
    const result = await runDailySummaryBatch(new Date('2026-12-10T17:00:00Z'));
    expect(result).toMatchObject({ attempted: 2, accepted: 2 });
    expect(sent.map(message => message.body)).toEqual(['Tổng kết thu chi ngày 10/12 đã sẵn sàng.', 'Tổng kết thu chi ngày 10/12 đã sẵn sàng.']);
    expect(await db.select().from(notificationSnapshots)).toHaveLength(1);
    expect((await db.select().from(notificationDeliveries)).map(row => row.status)).toEqual(['accepted', 'accepted']);
    expect((await runDailySummaryBatch(new Date('2026-12-10T17:10:00Z'))).attempted).toBe(0);
    await db.delete(user).where(eq(user.id, owner));
    expect(await db.select().from(notificationDeliveries)).toHaveLength(0);
    expect(await db.select().from(notificationSnapshots)).toHaveLength(0);
  });
});
