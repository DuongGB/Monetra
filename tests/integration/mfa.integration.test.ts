import { createHmac, randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import { auth } from '@/lib/auth';
import { db, closeDb } from '@/db';
import { user, account, twoFactor, session } from '@/db/schema';
import { verifySensitiveFactor } from '@/features/auth/mfa';
import { resetTestDb } from '../helpers/db';
import { eq } from 'drizzle-orm';
import { mobileRoute } from '@/features/mobile/api';
import { notificationRoute } from '@/features/notifications/http';
const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
function request(path: string, body?: object, cookie?: string) {
  return auth.handler(new Request(`${base}/api/auth/${path}`, { method: body ? 'POST' : 'GET', headers: { origin: new URL(base).origin, ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }));
}
describe('MFA authorization boundary', () => {
  beforeEach(resetTestDb); afterAll(closeDb);
  async function enrolled() {
    const id = randomUUID(); const email = `${id}@example.com`; const password = 'legacy-password';
    const secret = process.env.BETTER_AUTH_SECRET!;
    await db.insert(user).values({ id, email, name: 'MFA', emailVerified: true, twoFactorEnabled: true });
    await db.insert(account).values({ id, accountId: id, userId: id, providerId: 'credential', password: await (await auth.$context).password.hash(password) });
    await db.insert(twoFactor).values({ id, userId: id, verified: true, secret: await symmetricEncrypt({ key: secret, data: '12345678901234567890' }), backupCodes: await symmetricEncrypt({ key: secret, data: JSON.stringify(['abcde-fghij']) }) });
    return { id, email, password };
  }
  it('does not grant a session after the password step for enrolled users', async () => {
    const credentials = await enrolled(); vi.stubEnv('AUTH_MFA_ENROLLMENT_ENABLED', 'false');
    const result = await request('sign-in/email', credentials);
    expect(await result.json()).toMatchObject({ twoFactorRedirect: true });
    const cookies = result.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    expect(await (await request('get-session', undefined, cookies)).json()).toBeNull();
    const pending = new Request(`${base}/api/mobile/v1/overview`, { headers: { cookie: cookies } });
    expect((await mobileRoute(pending, async () => Response.json({ private: true }))).status).toBe(401);
    expect((await notificationRoute(pending, async () => ({ private: true }))).status).toBe(401);
    const done = await request('two-factor/verify-backup-code', { code: 'abcde-fghij', trustDevice: false }, cookies);
    expect(done.status).toBe(200);
    const authenticated = done.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    expect(await (await request('get-session', undefined, authenticated)).json()).not.toBeNull();
    for (const path of ['two-factor/disable', 'two-factor/generate-backup-codes', 'two-factor/get-totp-uri', 'change-password']) {
      expect((await request(path, { password: credentials.password, currentPassword: credentials.password, newPassword: 'a strong new passphrase' }, authenticated)).status).toBe(403);
    }
  });
  it('atomically consumes recovery proof without creating a session', async () => {
    const { id } = await enrolled();
    const results = await Promise.allSettled([verifySensitiveFactor({ userId: id, code: 'abcde-fghij', kind: 'recovery' }), verifySensitiveFactor({ userId: id, code: 'abcde-fghij', kind: 'recovery' })]);
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter(result => result.status === 'rejected')).toHaveLength(1);
  });
  it('counts malformed Unicode recovery codes as failed factor proof without consuming valid codes', async () => {
    const { id } = await enrolled();

    await expect(verifySensitiveFactor({ userId: id, code: 'ébcde-fghij', kind: 'recovery' }))
      .rejects.toMatchObject({ code: 'UNAUTHORIZED' });

    const [factor] = await db.select().from(twoFactor).where(eq(twoFactor.userId, id));
    expect(factor?.failedVerificationCount).toBe(1);
    await expect(verifySensitiveFactor({ userId: id, code: 'abcde-fghij', kind: 'recovery' }))
      .resolves.toBeUndefined();
  });
  it('preserves MFA when the password is reset with a valid recovery link', async () => {
    const credentials = await enrolled(); const token = randomUUID();
    await (await auth.$context).internalAdapter.createVerificationValue({ identifier: `reset-password:${token}`, value: credentials.id, expiresAt: new Date(Date.now() + 300_000) });
    const changed = await request('reset-password', { token, newPassword: 'a strong replacement passphrase' });
    expect(changed.status).toBe(200);
    const [stored] = await db.select().from(user).where(eq(user.id, credentials.id));
    expect(stored?.twoFactorEnabled).toBe(true);
    const login = await request('sign-in/email', { email: credentials.email, password: 'a strong replacement passphrase' });
    expect(await login.json()).toMatchObject({ twoFactorRedirect: true });
  });
  it('invalidates an abandoned challenge even if its old signed cookie is replayed', async () => {
    const credentials = await enrolled();
    const challenge = await request('sign-in/email', credentials);
    const cookie = challenge.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    expect((await request('two-factor/cancel', {}, cookie)).status).toBe(200);
    expect((await request('two-factor/verify-backup-code', { code: 'abcde-fghij' }, cookie)).status).toBe(401);
  });
  it('activates MFA only after proof, revokes older sessions, and rejects sensitive TOTP replay', async () => {
    vi.stubEnv('AUTH_MFA_ENROLLMENT_ENABLED', 'true');
    const id = randomUUID(); const email = `${id}@example.com`; const password = 'legacy-password';
    await db.insert(user).values({ id, email, name: 'Enroll', emailVerified: true });
    await db.insert(account).values({ id, userId: id, accountId: id, providerId: 'credential', password: await (await auth.$context).password.hash(password) });
    const cookie = (response: Response) => response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    const first = cookie(await request('sign-in/email', { email, password }));
    const second = cookie(await request('sign-in/email', { email, password }));
    const old = await (await request('get-session', undefined, second)).json();
    const [lateSession] = await db.select().from(session).where(eq(session.id, old.session.id));
    const enabled = await request('two-factor/enable', { password, method: 'totp' }, first);
    expect(enabled.status).toBe(200);
    expect((await enabled.json()).method).toBe('totp');
    expect((await (await request('get-session', undefined, first)).json()).user.twoFactorEnabled).toBe(false);
    const [pending] = await db.select().from(twoFactor).where(eq(twoFactor.userId, id));
    expect(pending?.verified).toBe(false);
    const secret = await symmetricDecrypt({ key: process.env.BETTER_AUTH_SECRET!, data: pending!.secret });
    const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
    const digest = createHmac('sha1', secret).update(counter).digest();
    const code = String((digest.readUInt32BE(digest.at(-1)! & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
    const confirmed = await request('two-factor/verify-totp', { code, trustDevice: true }, first);
    expect(confirmed.status).toBe(200);
    expect(confirmed.headers.getSetCookie().join(';')).not.toContain('trust_device');
    const current = cookie(confirmed);
    expect(await (await request('get-session', undefined, second)).json()).toBeNull();
    // Simulate a password verifier which read the pre-enrollment user snapshot
    // and inserts its session only after activation's cleanup has finished.
    await db.insert(session).values(lateSession!);
    expect(await (await request('get-session', undefined, second)).json()).toBeNull();
    expect((await request('update-user', { name: 'Unverified mutation' }, second)).status).toBe(401);
    expect((await (await request('get-session', undefined, current)).json()).user.twoFactorEnabled).toBe(true);
    await expect(verifySensitiveFactor({ userId: id, code, kind: 'totp' })).resolves.toBeUndefined();
    await expect(verifySensitiveFactor({ userId: id, code, kind: 'totp' })).rejects.toThrow();
    // Stale password-only session must not be able to call verify endpoints to skip lockout or self-authorize.
    expect((await request('two-factor/verify-totp', { code }, second)).status).toBe(401);
    expect(await (await request('get-session', undefined, second)).json()).toBeNull();
  });
  it('re-locks sensitive MFA verification after an earlier lockout window expires', async () => {
    const { id } = await enrolled();
    const expiredAt = new Date(Date.now() - 5_000);
    await db
      .update(twoFactor)
      .set({ failedVerificationCount: 10, lockedUntil: expiredAt })
      .where(eq(twoFactor.userId, id));

    for (let i = 0; i < 10; i++) {
      await expect(
        verifySensitiveFactor({ userId: id, code: '000000', kind: 'totp' }),
      ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    }

    const [factor] = await db.select().from(twoFactor).where(eq(twoFactor.userId, id));
    expect(factor?.failedVerificationCount).toBe(10);
    expect(factor?.lockedUntil && factor.lockedUntil.getTime()).toBeGreaterThan(Date.now());
    await expect(
      verifySensitiveFactor({ userId: id, code: 'abcde-fghij', kind: 'recovery' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});
