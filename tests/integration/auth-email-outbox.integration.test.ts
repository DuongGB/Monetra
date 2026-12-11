import { randomBytes } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { db, closeDb } from '@/db';
import { authEmail } from '@/db/schema';
import { enqueueAuthEmail } from '@/features/auth/email-outbox';
import { drainAuthEmails } from '@/features/auth/email-worker';
import { resetTestDb } from '../helpers/db';
const { send } = vi.hoisted(() => ({ send: vi.fn(async () => 'accepted' as 'accepted' | 'unknown' | 'rejected') }));
vi.mock('@/features/auth/gmail-mail', () => ({ sendGmail: send }));
describe('durable authentication email delivery', () => {
  beforeEach(async () => { await resetTestDb(); vi.stubEnv('AUTH_EMAIL_KEY_VERSION', 'v1'); vi.stubEnv('AUTH_EMAIL_ENCRYPTION_KEY', randomBytes(32).toString('base64')); send.mockClear(); send.mockResolvedValue('accepted'); });
  afterAll(closeDb);
  const job = () => ({ kind: 'password-reset' as const, to: 'private@example.com', subject: 'Reset', text: 'private token', idempotencyKey: 'unique-reset', expiresAt: new Date(Date.now() + 300_000) });
  it('encrypts enqueue, deduplicates, and purges payload after acceptance', async () => {
    const id = await enqueueAuthEmail(db, job());
    expect(await enqueueAuthEmail(db, job())).toBe(id);
    const [before] = await db.select().from(authEmail).where(eq(authEmail.id, id));
    expect(JSON.stringify(before)).not.toContain('private');
    const result = await drainAuthEmails(); expect(result.accepted).toBe(1);
    expect(result.oldestQueuedAgeSeconds).toBe(0);
    const [after] = await db.select().from(authEmail).where(eq(authEmail.id, id));
    expect(after?.payload).toBeNull();
  });
  it('rolls back mail with its parent transaction', async () => {
    await expect(db.transaction(async tx => { await enqueueAuthEmail(tx, job()); throw new Error('rollback'); })).rejects.toThrow('rollback');
    expect(await db.select().from(authEmail)).toHaveLength(0);
  });
  it('does not double claim under concurrent drains', async () => {
    await enqueueAuthEmail(db, job());
    const results = await Promise.all([drainAuthEmails(), drainAuthEmails()]);
    expect(results.reduce((sum, result) => sum + result.accepted, 0)).toBe(1);
  });
  it('expires queued secrets and retries ambiguous delivery without refreshing expiry', async () => {
    const id = await enqueueAuthEmail(db, job()); send.mockResolvedValue('unknown');
    expect((await drainAuthEmails()).retried).toBe(1);
    const [row] = await db.select().from(authEmail).where(eq(authEmail.id, id));
    expect(row?.attempts).toBe(1);
    await db.update(authEmail).set({ expiresAt: new Date(0) }).where(eq(authEmail.id, id));
    expect((await drainAuthEmails()).expired).toBe(1);
    const [expired] = await db.select().from(authEmail).where(eq(authEmail.id, id));
    expect(expired?.payload).toBeNull();
  });
});
