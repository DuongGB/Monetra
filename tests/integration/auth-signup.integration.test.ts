import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/db';
import { user, account, registrationAttempt } from '@/db/schema';
import { createRegistrationService } from '@/features/auth/registration';
import type { AuthEmailJob } from '@/features/auth/email-outbox';
import { resetTestDb } from '../helpers/db';

let now: number; let mails: AuthEmailJob[];
const service = createRegistrationService({ now: () => now, secret: () => 'registration-test-secret', enqueue: async (_tx, job) => { mails.push(job); return randomUUID(); } });
const input = () => ({ email: 'new@example.com', name: 'New user', password: 'a new unique passphrase', code: mails.at(-1)?.text.match(/\b\d{6}\b/)?.[0] || '' });
describe('transactional public registration', () => {
  beforeEach(async () => { await resetTestDb(); now = Date.now(); mails = []; });
  afterAll(closeDb);
  it('creates a verified usable account exactly once after inbox proof', async () => {
    await service.requestCode(' NEW@example.com ');
    expect(await db.select().from(user)).toHaveLength(0);
    const results = await Promise.all([service.complete(input()), service.complete(input())]);
    expect(results.sort()).toEqual(['completed', 'invalid']);
    const [created] = await db.select().from(user); expect(created?.emailVerified).toBe(true);
    expect(await db.select().from(account)).toHaveLength(1);
    expect(await db.select().from(registrationAttempt)).toHaveLength(0);
  });
  it('enforces five guesses even when the correct code is later supplied', async () => {
    await service.requestCode('new@example.com'); const correct = input();
    const wrong = correct.code === '000000' ? '000001' : '000000';
    for (let n = 0; n < 5; n++) expect(await service.complete({ ...correct, code: wrong })).toBe('invalid');
    expect(await service.complete(correct)).toBe('invalid');
  });
  it('keeps one fixed expiry and does not enqueue again during a live code', async () => {
    const initial = await service.requestCode('new@example.com'); now += 10_000;
    expect(await service.requestCode('new@example.com')).toEqual(initial);
    expect(mails).toHaveLength(1); now += 290_000;
    expect(await service.complete(input())).toBe('invalid');
  });
  it('allows four sends and recovers after the two-hour cooldown', async () => {
    for (let n = 0; n < 4; n++) { expect((await service.requestCode('new@example.com')).status).toBe('code'); now += 300_000; }
    expect((await service.requestCode('new@example.com')).status).toBe('cooldown');
    now += 7_200_000; expect((await service.requestCode('new@example.com')).status).toBe('code');
  });
  it('rolls back proof state when enqueue fails', async () => {
    const failing = createRegistrationService({ now: () => now, secret: () => 'test', enqueue: async () => { throw new Error('queue unavailable'); } });
    await expect(failing.requestCode('new@example.com')).rejects.toThrow();
    expect(await db.select().from(registrationAttempt)).toHaveLength(0);
  });
  it('never overwrites an existing account through registration', async () => {
    const id = randomUUID(); await db.insert(user).values({ id, email: 'new@example.com', name: 'Original', emailVerified: true });
    await service.requestCode('new@example.com'); expect(mails[0]?.kind).toBe('existing-account');
    expect(await service.complete(input())).toBe('invalid');
    const [original] = await db.select().from(user).where(eq(user.id, id)); expect(original?.name).toBe('Original');
  });
});
