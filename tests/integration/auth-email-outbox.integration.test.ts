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
  it('durably reserves the submission count before calling SMTP', async () => {
    const id = await enqueueAuthEmail(db, job()); let observed = -1;
    send.mockImplementationOnce(async () => { const [row] = await db.select().from(authEmail).where(eq(authEmail.id, id)); observed = row?.attempts || 0; return 'accepted'; });
    await drainAuthEmails(); expect(observed).toBe(1);
  });
  it('never submits a sixth time after an interrupted final attempt', async () => {
    const id = await enqueueAuthEmail(db, job());
    await db.update(authEmail).set({ attempts: 5, leaseToken: 'crashed-worker', leaseUntil: new Date(0) }).where(eq(authEmail.id, id));
    expect((await drainAuthEmails()).failed).toBe(1);
    const [row] = await db.select().from(authEmail).where(eq(authEmail.id, id)); expect(row?.payload).toBeNull();
  });
  it('does not double claim under concurrent drains', async () => {
    await enqueueAuthEmail(db, job());
    const results = await Promise.all([drainAuthEmails(), drainAuthEmails()]);
    expect(results.reduce((sum, result) => sum + result.accepted, 0)).toBe(1);
  });
  it('does not retry permanent rejection or alert on expected backoff', async () => {
    await enqueueAuthEmail(db, job()); send.mockResolvedValue('rejected');
    expect(await drainAuthEmails()).toMatchObject({ failed: 1, retried: 0 });
    await enqueueAuthEmail(db, { ...job(), idempotencyKey: 'backoff-job' }); send.mockResolvedValue('unknown');
    expect(await drainAuthEmails()).toMatchObject({ retried: 1, oldestQueuedAgeSeconds: 0 });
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
  it('fails permanently without retrying and purges payload when decryption fails', async () => {
    const id = await enqueueAuthEmail(db, job());
    vi.stubEnv('AUTH_EMAIL_ENCRYPTION_KEY', randomBytes(32).toString('base64'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(await drainAuthEmails()).toMatchObject({ failed: 1, retried: 0 });
      const [row] = await db.select().from(authEmail).where(eq(authEmail.id, id));
      expect(row?.status).toBe('failed');
      expect(row?.payload).toBeNull();
      expect(warn).toHaveBeenCalledWith('[auth-email-permanent-failure]', { reason: 'decrypt_failed' });
    } finally {
      warn.mockRestore();
    }
  });
});
