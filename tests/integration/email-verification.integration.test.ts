import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/db';
import { user } from '@/db/schema';
import { createRegistrationService } from '@/features/auth/registration';
import type { AuthEmailJob } from '@/features/auth/email-outbox';
import { resetTestDb } from '../helpers/db';

describe('private email proof', () => {
  beforeEach(resetTestDb); afterAll(closeDb);
  it('uses identical registration envelopes for existing and new addresses', async () => {
    const id = randomUUID(); await db.insert(user).values({ id, email: 'existing@example.com', name: 'Existing', emailVerified: true });
    const mails: AuthEmailJob[] = [];
    const service = createRegistrationService({ now: () => 100_000, secret: () => 'test-secret', enqueue: async (_tx, job) => { mails.push(job); return 'job'; } });
    expect(await service.requestCode('existing@example.com')).toEqual(await service.requestCode('new@example.com'));
    expect(mails).toHaveLength(2);
    expect(mails[0]?.kind).toBe('existing-account');
    expect(mails[1]?.kind).toBe('registration');
  });
  it('verifies a legacy inbox with a single-use expiring code', async () => {
    const id = randomUUID(); const email = 'legacy@example.com';
    await db.insert(user).values({ id, email, name: 'Legacy', emailVerified: false });
    let mail: AuthEmailJob | undefined;
    const service = createRegistrationService({ purpose: 'verify-email', now: () => 100_000, secret: () => 'test-secret', enqueue: async (_tx, job) => { mail = job; return 'job'; } });
    await service.requestCode(email);
    const code = mail?.text.match(/\b\d{6}\b/)?.[0];
    expect(code).toBeTruthy();
    expect(await service.completeVerification({ email, code })).toBe('completed');
    expect(await service.completeVerification({ email, code })).toBe('invalid');
    const [verified] = await db.select().from(user).where(eq(user.id, id)); expect(verified?.emailVerified).toBe(true);
  });
});
