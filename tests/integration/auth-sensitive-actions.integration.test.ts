import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db, closeDb } from '@/db';
import { user, account } from '@/db/schema';
import { auth } from '@/lib/auth';
import { reauthenticateSensitiveAction } from '@/features/auth/reauthentication';
import { resetTestDb } from '../helpers/db';

describe('fresh authentication for sensitive mutations', () => {
  beforeEach(resetTestDb); afterAll(closeDb);
  it('requires the current password even when the session is valid', async () => {
    const id = randomUUID(); const email = `${id}@example.com`;
    await db.insert(user).values({ id, email, name: 'Sensitive', emailVerified: true });
    await db.insert(account).values({ id, userId: id, accountId: id, providerId: 'credential', password: await (await auth.$context).password.hash('oldpass8') });
    const signed = await auth.api.signInEmail({ body: { email, password: 'oldpass8' }, asResponse: true });
    const headers = new Headers({ cookie: signed.headers.getSetCookie().map(value => value.split(';')[0]).join('; ') });
    await expect(reauthenticateSensitiveAction({ headers, expectedUserId: id, password: 'wrong' })).rejects.toThrow();
    await expect(reauthenticateSensitiveAction({ headers, expectedUserId: id, password: 'oldpass8' })).resolves.toBeUndefined();
    await expect(reauthenticateSensitiveAction({ headers, expectedUserId: 'other', password: 'oldpass8' })).rejects.toThrow();
  });
  it('refuses mutation proof without a session', async () => {
    await expect(reauthenticateSensitiveAction({ headers: new Headers(), expectedUserId: 'id', password: 'password' })).rejects.toThrow();
  });
});
