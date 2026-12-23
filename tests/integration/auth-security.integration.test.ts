import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { user, account, rateLimit } from '@/db/schema';
import { db, closeDb } from '@/db';
import { auth } from '@/lib/auth';
import { reserveRequestQuota } from '@/lib/request-quota';
import { resetTestDb } from '../helpers/db';
import { eq } from 'drizzle-orm';
import { POST as registrationPost } from '@/app/api/auth/registration/route';

const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
function request(path: string, body: object, cookie?: string) {
  return auth.handler(new Request(`${base}/api/auth/${path}`, { method: 'POST', headers: { origin: new URL(base).origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }));
}

describe('authentication security boundary', () => {
  beforeEach(resetTestDb);
  afterAll(closeDb);
  it('keeps legacy passwords usable and rejects weak passwords on direct mutation', async () => {
    const id = randomUUID(); const email = `${id}@example.com`;
    await db.insert(user).values({ id, email, name: 'Legacy', emailVerified: true });
    const ctx = await auth.$context;
    await db.insert(account).values({ id, userId: id, accountId: id, providerId: 'credential', password: await ctx.password.hash('oldpass8') });
    const login = await request('sign-in/email', { email, password: 'oldpass8' });
    expect(login.status).toBe(200);
    const cookie = login.headers.get('set-cookie')?.split(';')[0];
    const weak = await request('change-password', { currentPassword: 'oldpass8', newPassword: 'newpass8' }, cookie);
    expect(weak.status).toBe(400);
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(`${'A'.repeat(35)}:0\r\n`));
    try {
      const changed = await request('change-password', { currentPassword: 'oldpass8', newPassword: 'a long unique passphrase' }, cookie);
      expect(changed.status).toBe(200);
    } finally { fetcher.mockRestore(); }
  });
  it('enforces a shared quota atomically under simultaneous requests', async () => {
    const key = `security-test:${randomUUID()}`;
    const results = await Promise.all(Array.from({ length: 12 }, () => reserveRequestQuota(key, 5, 60_000)));
    expect(results.filter((value) => value === null)).toHaveLength(5);
    expect(results.filter((value) => value !== null)).toHaveLength(7);
  });
  it('prunes stale authentication quota targets without affecting active counters', async () => {
    const id = randomUUID();
    await db.insert(rateLimit).values({ id, key: `auth:login:target:${id}`, count: 4, lastRequest: Date.now() - 172_800_000 });
    await reserveRequestQuota(`auth:cleanup:${randomUUID()}`, 5, 60_000);
    expect(await db.select().from(rateLimit).where(eq(rateLimit.id, id))).toHaveLength(0);
  });
  it('returns a safe password-policy response instead of blaming the registration code', async () => {
    const response = await registrationPost(new Request(`${base}/api/auth/registration`, { method: 'POST', headers: { origin: new URL(base).origin, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'complete', name: 'Test', email: 'policy@example.com', code: '123456', password: 'passwordpassword' }) }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ status: 'password', message: expect.stringContaining('phổ biến') });
  });
  it('disables Better Auth built-in DB rate limiter so 15m/1h quotas are not wiped and production fails closed without trusted IP', async () => {
    const ctx = await auth.$context;
    expect(ctx.options.rateLimit?.enabled).toBe(false);
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VERCEL', '1');
    try {
      const response = await request('sign-in/email', { email: 'noip@example.com', password: 'legacy-password' });
      expect(response.status).toBe(503);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
