import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { symmetricEncrypt } from 'better-auth/crypto';
import { auth } from '@/lib/auth';
import { db, closeDb } from '@/db';
import { user, account, twoFactor } from '@/db/schema';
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
});
