import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/db';
import { authEmail, registrationAttempt, user } from '@/db/schema';
import { createRegistrationService } from '@/features/auth/registration';
import type { AuthEmailJob } from '@/features/auth/email-outbox';
import { resetTestDb } from '../helpers/db';
import { POST } from '@/app/api/auth/email-verification/route';
import { reserveAuthAttempt } from '@/features/auth/abuse';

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
  it('tells throttled verification clients when to retry without caching the response', async () => {
    const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
    const headers = new Headers({ origin: new URL(base).origin, 'content-type': 'application/json' });
    for (let attempt = 0; attempt < 30; attempt++) {
      await reserveAuthAttempt({ action: 'registration-complete', headers });
    }

    const response = await POST(new Request(`${base}/api/auth/email-verification`, {
      method: 'POST', headers, body: JSON.stringify({ action: 'complete', email: 'legacy@example.com', code: '000000' }),
    }));

    expect(response.status).toBe(429);
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'unavailable' });
  });
  it.each(['registration', 'verify-email'] as const)('reports %s enqueue failures without exposing proof or persisting partial state', async purpose => {
    vi.stubEnv('AUTH_EMAIL_ENCRYPTION_KEY', 'invalid');
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const service = createRegistrationService({ purpose, now: Date.now, secret: () => 'test-secret' });

    await expect(service.requestCode('private@example.com')).rejects.toThrow();

    expect(warning.mock.calls).toEqual([['[auth-email-enqueue-failed]', { purpose }]]);
    expect(await db.select().from(registrationAttempt)).toHaveLength(0);
    expect(await db.select().from(authEmail)).toHaveLength(0);
    warning.mockRestore();
  });
  it('verifies mixed-case legacy emails case-insensitively and rejects nonexistent accounts', async () => {
    const id = randomUUID();
    await db.insert(user).values({ id, email: 'MixedLegacy@Example.COM', name: 'Mixed', emailVerified: false });
    const mails: AuthEmailJob[] = [];
    const service = createRegistrationService({
      purpose: 'verify-email',
      now: () => 100_000,
      secret: () => 'test-secret',
      enqueue: async (_tx, job) => { mails.push(job); return 'job'; },
    });

    await service.requestCode('mixedlegacy@example.com');
    const mixedCode = mails[0]?.text.match(/\b\d{6}\b/)?.[0];
    expect(await service.completeVerification({ email: 'mixedlegacy@example.com', code: mixedCode })).toBe('completed');
    const [verified] = await db.select().from(user).where(eq(user.id, id));
    expect(verified?.emailVerified).toBe(true);

    await service.requestCode('nobody@example.com');
    const missingCode = mails[1]?.text.match(/\b\d{6}\b/)?.[0];
    expect(await service.completeVerification({ email: 'nobody@example.com', code: missingCode })).toBe('invalid');
  });
  it('resolves origin using the Host header when bound to a different host', async () => {
    const response = await POST(new Request('http://0.0.0.0:3000/api/auth/email-verification', {
      method: 'POST',
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'complete', email: 'legacy@example.com', code: '000000' }),
    }));
    expect(response.status).toBe(200);
  });
});
