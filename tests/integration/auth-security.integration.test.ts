import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { user, account } from '@/db/schema';
import { db, closeDb } from '@/db';
import { auth } from '@/lib/auth';
import { reserveRequestQuota } from '@/lib/request-quota';
import { resetTestDb } from '../helpers/db';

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
});
