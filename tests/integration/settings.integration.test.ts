import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { closeDb, db } from '@/db';
import { userPreferences } from '@/db/schema';
import { DEFAULT_USER_PREFERENCES } from '@/features/settings/schema';
import { getUserPreferences, updateUserPreferences } from '@/features/settings/service';
import { archiveWallet, createWallet, deleteWallet } from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('settings service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('returns default preferences when no row exists, creates row on upsert, and merges partial updates', async () => {
    const userId = await createTestUser();

    const initial = await getUserPreferences(userId);
    expect(initial).toEqual(DEFAULT_USER_PREFERENCES);

    const afterTheme = await updateUserPreferences(userId, { theme: 'dark' });
    expect(afterTheme).toEqual({
      ...DEFAULT_USER_PREFERENCES,
      theme: 'dark',
    });

    const afterAccent = await updateUserPreferences(userId, {
      accentColor: 'violet',
      hideBalancesByDefault: true,
      defaultTransactionType: 'income',
    });
    expect(afterAccent).toEqual({
      theme: 'dark',
      accentColor: 'violet',
      hideBalancesByDefault: true,
      defaultWalletId: null,
      defaultTransactionType: 'income',
    });

    const fetched = await getUserPreferences(userId);
    expect(fetched).toEqual(afterAccent);
  });

  it('enforces wallet ownership, handles archived wallets, rejects invalid input, and clears FK when default wallet is deleted', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u2, { name: 'BIDV', type: 'bank', openingBalance: 0 });

    // Rejects another user's wallet with NOT_FOUND
    await expect(
      updateUserPreferences(u1, { defaultWalletId: w2.id }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Rejects invalid schema inputs with ZodError
    await expect(
      updateUserPreferences(u1, { defaultWalletId: 'not-a-uuid' }),
    ).rejects.toBeInstanceOf(ZodError);

    // Accepts own active wallet
    const withWallet = await updateUserPreferences(u1, { defaultWalletId: w1.id });
    expect(withWallet.defaultWalletId).toBe(w1.id);

    // Archiving the wallet falls back to null on read
    await archiveWallet(u1, w1.id);
    const afterArchive = await getUserPreferences(u1);
    expect(afterArchive.defaultWalletId).toBeNull();

    // Rejects assigning an archived wallet with NOT_FOUND
    await expect(
      updateUserPreferences(u1, { defaultWalletId: w1.id }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Create another wallet, set as default, then delete it -> FK cleared via ON DELETE SET NULL
    const w1b = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    await updateUserPreferences(u1, { defaultWalletId: w1b.id });
    await deleteWallet(u1, w1b.id);

    const [rawRow] = await db
      .select({ defaultWalletId: userPreferences.defaultWalletId })
      .from(userPreferences)
      .where(eq(userPreferences.userId, u1))
      .limit(1);
    expect(rawRow?.defaultWalletId).toBeNull();
    expect((await getUserPreferences(u1)).defaultWalletId).toBeNull();
  });
});
