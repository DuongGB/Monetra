import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db, closeDb } from '@/db';
import { user } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { registerDevice, disableDevice, getRegistration, getNotificationSettings, reserveTestSend } from '@/features/notifications/service';
import { createTestUser, resetTestDb } from '../helpers/db';
import { reconcileDevice } from '@/features/notifications/service';

describe('notification registration ownership', () => {
  beforeEach(resetTestDb);
  afterAll(closeDb);
  const input = { platform: 'expo', os: 'android', token: 'ExponentPushToken[abcdefghijklmnopqrstuv]' };
  it('starts opted out and reassigns one destination with a new revision', async () => {
    const a = await createTestUser('notify-a'); const b = await createTestUser('notify-b');
    expect((await getNotificationSettings(a)).hideAmounts).toBe(false);
    const first = await registerDevice(a, input);
    expect(await registerDevice(a, input)).toEqual(first);
    const second = await registerDevice(b, input);
    expect(second.id).toBe(first.id); expect(second.revision).toBeGreaterThan(first.revision);
    expect(await getRegistration(a, first.id)).toBeNull();
    await expect(disableDevice(a, first.id)).rejects.toThrow();
    await disableDevice(b, second.id);
    expect((await getRegistration(b, second.id))?.active).toBe(false);
  });
  it('reserves tests atomically and cascades on account deletion', async () => {
    const a = await createTestUser('notify-a'); const device = await registerDevice(a, input);
    const now = new Date('2026-12-10T12:00:00Z');
    const attempts = await Promise.all([reserveTestSend(a, device.id, now), reserveTestSend(a, device.id, now)]);
    expect(attempts.filter(Boolean)).toHaveLength(1);
    expect(await reserveTestSend(a, device.id, new Date(now.getTime() + 60000))).toBe(true);
    await db.delete(user).where(eq(user.id, a));
    expect(await getRegistration(a, device.id)).toBeNull();
  });
  it('never re-enables a disabled revision and rotates one active registration atomically', async () => {
    const a = await createTestUser('notify-cas'); const device = await registerDevice(a, input);
    const replacement = { ...input, token: 'ExpoPushToken[replacement-token]' };
    const changed = await reconcileDevice(a, { registrationId: device.id, revision: device.revision, subscription: replacement });
    expect(changed.id).toBe(device.id); expect(changed.revision).toBe(device.revision + 1);
    await expect(reconcileDevice(a, { registrationId: device.id, revision: device.revision, subscription: input })).rejects.toThrow();
    await disableDevice(a, device.id);
    await expect(reconcileDevice(a, { registrationId: device.id, revision: changed.revision, subscription: replacement })).rejects.toThrow();
    expect((await getRegistration(a, device.id))?.active).toBe(false);
  });
});
