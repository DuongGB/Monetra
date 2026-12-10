import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/auth/registration/route';
import { closeDb, db } from '@/db';
import { account, categories, registrationAttempt, user, wallets } from '@/db/schema';
import { createRegistrationService } from '@/features/auth/registration';
import { auth } from '@/lib/auth';
import { resetTestDb } from '../helpers/db';

const { createTransport, sendMail } = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));
vi.mock('nodemailer', () => ({ default: { createTransport } }));

const email = 'new-user@example.com';
const name = 'New User';
const password = 'password123';
const baseUrl = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';
const minute = 60_000;
const registrationSecret = 'local-integration-registration-key';
let now: number;
let deliveries: { email: string; code: string; id: string }[];
let sendResult: 'accepted' | 'rejected' | 'unknown';

const registration = createRegistrationService({
  now: () => now,
  secret: () => registrationSecret,
  send: async (delivery) => {
    deliveries.push(delivery);
    return sendResult;
  },
});

function passwordAuth(path: string) {
  return auth.handler(
    new Request(new URL(`/api/auth/${path}/email`, baseUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: new URL(baseUrl).origin },
      body: JSON.stringify({ name, email, password }),
    }),
  );
}

describe('public registration', () => {
  beforeEach(async () => {
    await resetTestDb();
    now = Date.UTC(2026, 11, 9, 0, 0, 0);
    deliveries = [];
    sendResult = 'accepted';
  });

  afterAll(closeDb);

  it('verifies inbox ownership before creating a usable account with default data', async () => {
    expect((await registration.requestCode(' NEW-USER@example.com ')).status).toBe('code');
    expect(deliveries[0]).toMatchObject({ email, code: expect.stringMatching(/^\d{6}$/) });
    const [attempt] = await db.select().from(registrationAttempt);
    expect(attempt?.pendingId).toBeNull();
    expect(attempt?.deliveryId).not.toBe(deliveries[0]?.id);
    expect(attempt?.codeDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(await db.select().from(user)).toHaveLength(0);
    const code = deliveries[0]!.code;
    expect(await registration.complete({ name, email, password })).toBe('invalid');
    expect(await registration.complete({ name, email, password: 'short', code })).toBe('invalid');
    const results = await Promise.all(
      Array.from({ length: 2 }, () => registration.complete({ name, email, password, code })),
    );
    expect(results.sort()).toEqual(['completed', 'invalid']);
    const [created] = await db.select().from(user).where(eq(user.email, email));
    expect(created?.emailVerified).toBe(true);
    expect(await db.select().from(account)).toHaveLength(1);
    expect(await db.select().from(wallets).where(eq(wallets.userId, created!.id))).toHaveLength(1);
    expect(
      await db.select().from(categories).where(eq(categories.userId, created!.id)),
    ).toHaveLength(15);
    expect((await passwordAuth('sign-in')).status).toBe(200);
  });

  it('allows three resends and starts the cooldown when the fourth code expires', async () => {
    for (let count = 0; count < 4; count++) {
      expect(await registration.requestCode(email)).toEqual({
        status: 'code',
        expiresAt: now + 5 * minute,
      });
      await registration.requestCode(email.toUpperCase());
      expect(deliveries).toHaveLength(count + 1);
      now += 5 * minute;
    }
    const code = deliveries[3]!.code;
    expect(await registration.complete({ name, email, password, code })).toBe('invalid');
    const availableAt = now + 120 * minute;
    expect(await registration.requestCode(email)).toEqual({ status: 'cooldown', availableAt });
    now = availableAt - 1;
    expect((await registration.requestCode(email)).status).toBe('cooldown');
    now = availableAt;
    expect((await registration.requestCode(email)).status).toBe('code');
    expect(deliveries).toHaveLength(5);
  });

  it('allows the fourth code before it expires', async () => {
    for (let count = 0; count < 4; count++) {
      await registration.requestCode(email);
      now += 5 * minute;
    }
    now--;
    expect(await registration.complete({ name, email, password, code: deliveries[3]!.code })).toBe(
      'completed',
    );
  });

  it('rejects correct codes after five wrong guesses and accepts a fresh code after expiry', async () => {
    await registration.requestCode(email);
    const original = deliveries[0]!.code;
    const wrong = original === '000000' ? '000001' : '000000';
    for (let guess = 0; guess < 5; guess++) {
      expect(await registration.complete({ name, email, password, code: wrong })).toBe('invalid');
    }
    expect(await registration.complete({ name, email, password, code: original })).toBe('invalid');
    now += 5 * minute;
    await registration.requestCode(email);
    expect(await registration.complete({ name, email, password, code: deliveries[1]!.code })).toBe(
      'completed',
    );
  });

  it('keeps an uncertain Gmail delivery usable without sending it again', async () => {
    sendResult = 'rejected';
    expect((await registration.requestCode(email)).status).toBe('unavailable');
    sendResult = 'unknown';
    const parallel = await Promise.all([
      registration.requestCode(email),
      registration.requestCode(email),
    ]);
    expect(parallel.some((result) => result.status === 'code')).toBe(true);
    expect(deliveries).toHaveLength(2);
    now += 15_000;
    expect(await registration.requestCode(email)).toEqual({
      status: 'code',
      expiresAt: now + 285_000,
    });
    expect(deliveries).toHaveLength(2);
    expect(deliveries[0]!.id).not.toBe(deliveries[1]!.id);
    expect(await registration.complete({ name, email, password, code: deliveries[1]!.code })).toBe(
      'completed',
    );
  });

  it.each(['accepted', 'rejected'] as const)(
    'reconciles a late %s SMTP result after the lease expires',
    async (result) => {
      let markSending!: () => void;
      const sending = new Promise<void>((resolve) => {
        markSending = resolve;
      });
      let settle!: (result: 'accepted' | 'rejected') => void;
      const settlement = new Promise<'accepted' | 'rejected'>((resolve) => {
        settle = resolve;
      });
      const delayedRegistration = createRegistrationService({
        now: () => now,
        secret: () => registrationSecret,
        send: async (delivery) => {
          deliveries.push(delivery);
          markSending();
          return settlement;
        },
      });

      const delivery = delayedRegistration.requestCode(email);
      await Promise.race([sending, delivery]);
      now += minute;
      try {
        expect(await registration.requestCode(email)).toEqual({
          status: 'code',
          expiresAt: now + 4 * minute,
        });
      } finally {
        settle(result);
      }
      if (result === 'rejected') {
        expect(await delivery).toEqual({ status: 'unavailable' });
        expect(await db.select().from(registrationAttempt)).toHaveLength(0);
        expect((await registration.requestCode(email)).status).toBe('code');
        expect(deliveries).toHaveLength(2);
        return;
      }
      expect(await delivery).toEqual({ status: 'code', expiresAt: now + 5 * minute });
      expect(deliveries).toHaveLength(1);
      now += 4 * minute;
      expect(
        await registration.complete({ name, email, password, code: deliveries[0]?.code }),
      ).toBe('completed');
    },
  );

  it('accepts a leading-zero code issued before the digest migration', async () => {
    const emailKey = createHmac('sha256', registrationSecret)
      .update('monetra-registration-email\0')
      .update(email)
      .digest('hex');
    await db.insert(registrationAttempt).values({
      emailKey,
      deliveryId: '00000000-0000-4000-8000-000000000026',
      expiresAt: new Date(now + 5 * minute),
      retainUntil: new Date(now + 125 * minute),
      sends: 1,
    });
    expect(await registration.complete({ name, email, password, code: '059000' })).toBe(
      'completed',
    );
  });

  it('blocks direct signup and preserves existing unverified account sign-in', async () => {
    expect((await passwordAuth('sign-up')).ok).toBe(false);
    expect(await db.select().from(user)).toHaveLength(0);
    const id = 'legacy-user';
    const context = await auth.$context;
    await db.insert(user).values({ id, email, name, emailVerified: false });
    await db.insert(account).values({
      id,
      userId: id,
      accountId: id,
      providerId: 'credential',
      password: await context.password.hash(password),
    });
    expect(await registration.requestCode(email)).toEqual({ status: 'existing' });
    expect(deliveries).toHaveLength(0);
    expect(await db.select().from(user)).toHaveLength(1);
    expect(await db.select().from(wallets)).toHaveLength(0);
    expect((await passwordAuth('sign-in')).status).toBe(200);
  });

  it('blocks code delivery and completion when a mixed-case account already exists', async () => {
    const legacyId = 'mixed-case-user';
    expect(await registration.requestCode(email)).toEqual({
      status: 'code',
      expiresAt: now + 5 * minute,
    });
    const code = deliveries[0]!.code;

    const [legacyUser] = await db
      .insert(user)
      .values({ id: legacyId, email: email.toUpperCase(), name, emailVerified: false })
      .returning();
    const [credential] = await db
      .insert(account)
      .values({
        id: 'legacy-credential',
        accountId: legacyId,
        userId: legacyId,
        providerId: 'credential',
        password: 'original-password-hash',
      })
      .returning();

    const wrongCode = code === '000000' ? '000001' : '000000';
    expect(await registration.complete({ name, email, password, code: wrongCode })).toBe('invalid');
    expect(await registration.complete({ name, email, password, code })).toBe('existing');
    expect(await registration.complete({ name, email, password, code })).toBe('invalid');
    expect(await registration.requestCode(email)).toEqual({ status: 'existing' });
    expect(deliveries).toHaveLength(1);
    expect(await db.select().from(registrationAttempt)).toHaveLength(0);

    expect(await db.select().from(user)).toEqual([legacyUser]);
    expect(await db.select().from(account)).toEqual([credential]);
    expect(await db.select().from(wallets)).toHaveLength(0);
    expect(await db.select().from(categories)).toHaveLength(0);
  });

  it('sends and verifies a real registration request through the public API', async () => {
    const registrationUrl = new URL('/api/auth/registration', baseUrl);
    const host = '127.0.0.1:3000';
    const origin = `${registrationUrl.protocol}//${host}`;
    const post = (body: object, requestOrigin = origin) =>
      POST(
        new Request(registrationUrl, {
          method: 'POST',
          headers: { origin: requestOrigin, host, 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );
    vi.stubEnv('GMAIL_APP_PASSWORD', 'abcd efgh ijkl mnop');
    vi.stubEnv('GMAIL_USER', 'monetra@gmail.com');
    let delivered = '';
    createTransport.mockReturnValue({ sendMail });
    sendMail.mockImplementation(
      async (body: { from: { name: string; address: string }; to: string; text: string }) => {
        expect(body.from).toEqual({ name: 'Monetra', address: 'monetra@gmail.com' });
        expect(body.to).toEqual(email);
        delivered = /\b\d{6}\b/.exec(body.text)?.[0] ?? '';
        return { accepted: [email] };
      },
    );
    try {
      expect((await post({ action: 'send', email }, 'https://other.example')).status).toBe(403);
      expect((await post({ action: 'send', email: 'bad-address' })).status).toBe(400);
      expect(await (await post({ action: 'send', email })).json()).toMatchObject({
        status: 'code',
      });
      expect(delivered).toMatch(/^\d{6}$/);
      expect(
        await (await post({ action: 'complete', email, name, password, code: delivered })).json(),
      ).toEqual({ status: 'completed' });
      expect(await (await post({ action: 'send', email: email.toUpperCase() })).json()).toEqual({
        status: 'existing',
      });
      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: { user: 'monetra@gmail.com', pass: 'abcdefghijklmnop' },
        }),
      );
      expect(sendMail).toHaveBeenCalledTimes(1);
    } finally {
      vi.resetAllMocks();
      vi.unstubAllEnvs();
    }
    expect((await passwordAuth('sign-in')).status).toBe(200);
  });
});
