import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetTestDb } from '../helpers/db';
import { closeDb, db } from '@/db';
import { account, user, verification } from '@/db/schema';
import { auth } from '@/lib/auth';

const { deferred, sendMail } = vi.hoisted(() => {
  // Reload auth with the mocked Next.js request scheduler.
  vi.resetModules();
  return {
    deferred: [] as Array<() => Promise<void>>,
    sendMail: vi.fn<(message: { text: string; to: string }) => Promise<{ accepted: string[] }>>(),
  };
});
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: (task: () => Promise<void>) => deferred.push(task),
}));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));

const baseUrl = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';
const userId = randomUUID();
const email = `${userId}@example.com`;
const oldPassword = 'old-test-password';
const newPassword = 'new-test-password';

function authRequest(path: string, body?: object, cookie?: string) {
  return auth.handler(
    new Request(new URL(`/api/auth/${path}`, baseUrl), {
      method: body ? 'POST' : 'GET',
      headers: {
        origin: new URL(baseUrl).origin,
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}

async function receiveResetLink() {
  const task = deferred.shift();
  if (!task) throw new Error('No reset email was scheduled');
  await task();
  const message = sendMail.mock.lastCall?.[0];
  expect(message?.to).toBe(email);
  const url = message?.text.split('\n').find((line) => line.startsWith('http'));
  assert(url, 'The reset email should include a link');
  return new URL(url);
}

describe('forgot password', () => {
  beforeEach(resetTestDb);
  afterEach(async () => {
    vi.unstubAllEnvs();
    await db.delete(verification).where(eq(verification.value, userId));
    await db.delete(user).where(eq(user.id, userId));
  });
  afterAll(closeDb);

  it('privately sends an expiring link and atomically changes the password once', async () => {
    vi.stubEnv('GMAIL_USER', 'sender@example.com');
    vi.stubEnv('GMAIL_APP_PASSWORD', '1234567890abcdef');
    sendMail.mockResolvedValue({ accepted: [email] });
    await db.insert(user).values({ id: userId, name: 'Reset Test', email, emailVerified: true });
    const context = await auth.$context;
    await db.insert(account).values({
      id: userId,
      accountId: userId,
      providerId: 'credential',
      userId,
      password: await context.password.hash(oldPassword),
    });

    const signedIn = await authRequest('sign-in/email', { email, password: oldPassword });
    expect(signedIn.status).toBe(200);
    const cookie = signedIn.headers.get('set-cookie')?.split(';')[0];
    expect(cookie).toBeTruthy();
    expect(await (await authRequest('get-session', undefined, cookie)).json()).toMatchObject({
      user: { id: userId },
    });

    const missing = await authRequest('request-password-reset', { email: `other-${email}` });
    expect(deferred).toHaveLength(0);
    const requested = await authRequest('request-password-reset', { email });
    expect(requested.status).toBe(200);
    expect(await requested.json()).toEqual(await missing.json());
    expect(sendMail).not.toHaveBeenCalled();

    const link = await receiveResetLink();
    expect(link.origin).toBe(new URL(baseUrl).origin);
    expect(link.pathname).toBe('/reset-password');
    expect(link.search).toBe('');
    const expiredToken = new URLSearchParams(link.hash.slice(1)).get('token');
    assert(expiredToken, 'The link should include a token');
    const [stored] = await db.select().from(verification).where(eq(verification.value, userId));
    assert(stored, 'The reset token should have a verification record');
    expect(stored.expiresAt.getTime() - stored.createdAt.getTime()).toBeGreaterThan(29 * 60_000);
    expect(stored.expiresAt.getTime() - stored.createdAt.getTime()).toBeLessThanOrEqual(
      30 * 60_000,
    );
    expect(stored.identifier).not.toContain(expiredToken);
    await db
      .update(verification)
      .set({ expiresAt: new Date(0) })
      .where(eq(verification.id, stored.id));
    expect((await authRequest('reset-password', { token: expiredToken, newPassword })).status).toBe(
      400,
    );

    expect((await authRequest('request-password-reset', { email })).status).toBe(200);
    const fresh = await receiveResetLink();
    const token = new URLSearchParams(fresh.hash.slice(1)).get('token');
    expect((await authRequest('reset-password', { token, newPassword: 'short' })).status).toBe(400);
    const attempts = await Promise.all([
      authRequest('reset-password', { token, newPassword }),
      authRequest('reset-password', { token, newPassword }),
    ]);
    const errorCodes = await Promise.all(attempts.map(async response => (await response.clone().json()).code));
    expect(attempts.map(({ status }) => status).sort(), JSON.stringify(errorCodes)).toEqual([200, 400]);
    expect(await (await authRequest('get-session', undefined, cookie)).json()).toBeNull();
    expect((await authRequest('sign-in/email', { email, password: oldPassword })).status).toBe(401);
    expect((await authRequest('sign-in/email', { email, password: newPassword })).status).toBe(200);
  });
});
