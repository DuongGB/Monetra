import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { user, wallets } from '@/db/schema';
import { auth } from '@/lib/auth';
import { resetTestDb } from '../helpers/db';

const BASE_URL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';

function signUp(email: string) {
  return auth.handler(
    new Request(`${BASE_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE_URL },
      body: JSON.stringify({ name: 'Test', email, password: 'password123' }),
    }),
  );
}

describe('sign-up email whitelist', () => {
  const originalAllowed = process.env.ALLOWED_EMAILS;

  beforeEach(async () => {
    await resetTestDb();
    process.env.ALLOWED_EMAILS = 'Allowed@Example.com';
  });

  afterEach(() => {
    if (originalAllowed === undefined) delete process.env.ALLOWED_EMAILS;
    else process.env.ALLOWED_EMAILS = originalAllowed;
  });

  afterAll(async () => {
    await closeDb();
  });

  it('rejects a non-whitelisted email with 403 and creates no user or seed data', async () => {
    const res = await signUp('stranger@example.com');

    expect(res.status).toBe(403);
    const body = (await res.json()) as { message?: string };
    expect(body.message).toBe('Email này không được phép đăng ký.');

    expect(await db.select().from(user).where(eq(user.email, 'stranger@example.com'))).toHaveLength(0);
    expect(await db.select().from(wallets)).toHaveLength(0);
  });

  it('accepts a whitelisted email (case-insensitive) and seeds default data', async () => {
    const res = await signUp('allowed@example.com');

    expect(res.status).toBe(200);
    const [created] = await db.select().from(user).where(eq(user.email, 'allowed@example.com'));
    expect(created).toBeDefined();
    expect(await db.select().from(wallets).where(eq(wallets.userId, created!.id))).toHaveLength(1);
  });
});
