import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
const { requestHeaders } = vi.hoisted(() => ({ requestHeaders: new Headers() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers(requestHeaders) }));
import { db, closeDb } from '@/db';
import { account, twoFactor, user } from '@/db/schema';
import { auth } from '@/lib/auth';
import { changePasswordSecureAction, disableMfaSecureAction, replaceRecoveryCodesSecureAction } from '@/features/auth/security-actions';
import { resetTestDb } from '../helpers/db';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';

describe('safe policy errors through the real security action', () => {
  beforeEach(resetTestDb); afterAll(closeDb);
  it('preserves localized credential rejection without exposing internal errors', async () => {
    const id = randomUUID(); const email = `${id}@example.com`;
    await db.insert(user).values({ id, email, name: 'Policy', emailVerified: true });
    await db.insert(account).values({ id, userId: id, accountId: id, providerId: 'credential', password: await (await auth.$context).password.hash('oldpass8') });
    const response = await auth.api.signInEmail({ body: { email, password: 'oldpass8' }, asResponse: true });
    requestHeaders.set('cookie', response.headers.getSetCookie().map(value => value.split(';')[0]).join('; '));
    expect(await changePasswordSecureAction({ currentPassword: 'oldpass8', newPassword: 'passwordpassword', confirmPassword: 'passwordpassword' })).toMatchObject({ ok: false, error: { code: 'VALIDATION', message: expect.stringContaining('phổ biến') } });
  });
  it.each([
    { name: 'disable MFA', action: disableMfaSecureAction },
    { name: 'replace recovery codes', action: replaceRecoveryCodesSecureAction },
  ])('requires fresh proof to $name and performs only the authorized mutation', async ({ name, action }) => {
    const id = randomUUID(); const email = `${id}@example.com`; const password = 'oldpass8';
    const key = process.env.BETTER_AUTH_SECRET!;
    const backupCodes = await symmetricEncrypt({ key, data: JSON.stringify(['abcde-fghij', 'klmno-pqrst']) });
    await db.insert(user).values({ id, email, name: 'Proof', emailVerified: true, twoFactorEnabled: true });
    await db.insert(account).values({ id, userId: id, accountId: id, providerId: 'credential', password: await (await auth.$context).password.hash(password) });
    await db.insert(twoFactor).values({ id, userId: id, verified: true, secret: await symmetricEncrypt({ key, data: '12345678901234567890' }), backupCodes });
    const cookie = (response: Response) => response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    const challenge = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
    const verified = await auth.handler(new Request(`${base}/api/auth/two-factor/verify-backup-code`, {
      method: 'POST', headers: { origin: new URL(base).origin, 'content-type': 'application/json', cookie: cookie(challenge) },
      body: JSON.stringify({ code: 'abcde-fghij' }),
    }));
    expect(verified.status).toBe(200);
    requestHeaders.set('cookie', cookie(verified));

    expect(await action({ password: 'wrong', factor: { kind: 'recovery', code: 'klmno-pqrst' } }))
      .toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
    const [unchanged] = await db.select().from(twoFactor).where(eq(twoFactor.userId, id));
    expect(JSON.parse(await symmetricDecrypt({ key, data: unchanged!.backupCodes }))).toEqual(['klmno-pqrst']);

    const result = await action({ password, factor: { kind: 'recovery', code: 'klmno-pqrst' } });
    expect(result.ok).toBe(true);
    const [storedUser] = await db.select().from(user).where(eq(user.id, id));
    const [storedFactor] = await db.select().from(twoFactor).where(eq(twoFactor.userId, id));
    if (name === 'disable MFA') {
      expect(storedUser?.twoFactorEnabled).toBe(false);
      expect(storedFactor).toBeUndefined();
    } else {
      expect(storedUser?.twoFactorEnabled).toBe(true);
      expect(result.ok && result.data).toHaveLength(10);
      expect(JSON.parse(await symmetricDecrypt({ key, data: storedFactor!.backupCodes }))).toEqual(result.ok && result.data);
    }
  });
  it('does not burn a single-use recovery code when changePassword rejects a weak new password', async () => {
    const id = randomUUID(); const email = `${id}@example.com`; const password = 'oldpass8';
    const key = process.env.BETTER_AUTH_SECRET!;
    const backupCodes = await symmetricEncrypt({ key, data: JSON.stringify(['abcde-fghij', 'klmno-pqrst']) });
    await db.insert(user).values({ id, email, name: 'KeepCode', emailVerified: true, twoFactorEnabled: true });
    await db.insert(account).values({ id, userId: id, accountId: id, providerId: 'credential', password: await (await auth.$context).password.hash(password) });
    await db.insert(twoFactor).values({ id, userId: id, verified: true, secret: await symmetricEncrypt({ key, data: '12345678901234567890' }), backupCodes });
    const cookie = (response: Response) => response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    const challenge = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
    const base = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
    const verified = await auth.handler(new Request(`${base}/api/auth/two-factor/verify-backup-code`, {
      method: 'POST', headers: { origin: new URL(base).origin, 'content-type': 'application/json', cookie: cookie(challenge) },
      body: JSON.stringify({ code: 'abcde-fghij' }),
    }));
    expect(verified.status).toBe(200);
    requestHeaders.set('cookie', cookie(verified));

    const result = await changePasswordSecureAction({
      currentPassword: password,
      newPassword: 'passwordpassword',
      confirmPassword: 'passwordpassword',
      factor: { kind: 'recovery', code: 'klmno-pqrst' },
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
    const [storedFactor] = await db.select().from(twoFactor).where(eq(twoFactor.userId, id));
    expect(JSON.parse(await symmetricDecrypt({ key, data: storedFactor!.backupCodes }))).toEqual(['klmno-pqrst']);
  });
});
