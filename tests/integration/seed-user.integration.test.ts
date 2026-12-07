import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { categories, wallets } from '@/db/schema';
import { seedDefaultUserData } from '@/db/seed-user';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('seedDefaultUserData', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('creates 1 default cash wallet, 10 expense categories, and 5 income categories', async () => {
    const userId = await createTestUser();
    await seedDefaultUserData(userId);

    const userWallets = await db.select().from(wallets).where(eq(wallets.userId, userId));
    const userCats = await db.select().from(categories).where(eq(categories.userId, userId));

    expect(userWallets).toHaveLength(1);
    expect(userWallets[0]?.name).toBe('Tiền mặt');
    expect(userWallets[0]?.type).toBe('cash');
    expect(userWallets[0]?.openingBalance).toBe(0);

    expect(userCats.filter((c) => c.kind === 'expense')).toHaveLength(10);
    expect(userCats.filter((c) => c.kind === 'income')).toHaveLength(5);
  });
});
