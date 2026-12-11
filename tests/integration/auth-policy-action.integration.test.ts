import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
const { requestHeaders } = vi.hoisted(() => ({ requestHeaders: new Headers() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers(requestHeaders) }));
import { db, closeDb } from '@/db';
import { account, user } from '@/db/schema';
import { auth } from '@/lib/auth';
import { changePasswordSecureAction } from '@/features/auth/security-actions';
import { resetTestDb } from '../helpers/db';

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
});
