import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { categories, transactions, wallets } from '@/db/schema';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('database schema constraints', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('rejects non-positive amount and transfer to same wallet', async () => {
    const userId = await createTestUser();
    const [wallet] = await db
      .insert(wallets)
      .values({ userId, name: 'Tiền mặt', type: 'cash', openingBalance: 0 })
      .returning();
    const [cat] = await db
      .insert(categories)
      .values({ userId, name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' })
      .returning();

    await expect(
      db.insert(transactions).values({
        userId,
        type: 'expense',
        amount: 0,
        walletId: wallet!.id,
        categoryId: cat!.id,
        occurredAt: new Date(),
      }),
    ).rejects.toThrow();

    await expect(
      db.insert(transactions).values({
        userId,
        type: 'transfer',
        amount: 50_000,
        walletId: wallet!.id,
        toWalletId: wallet!.id,
        occurredAt: new Date(),
      }),
    ).rejects.toThrow();
  });

  it('allows reusing wallet name after archiving but blocks duplicate active names', async () => {
    const userId = await createTestUser();
    await db.insert(wallets).values({
      userId,
      name: 'Momo',
      type: 'ewallet',
      openingBalance: 0,
      archivedAt: new Date(),
    });

    await db.insert(wallets).values({
      userId,
      name: 'Momo',
      type: 'ewallet',
      openingBalance: 0,
    });

    await expect(
      db.insert(wallets).values({
        userId,
        name: 'Momo',
        type: 'ewallet',
        openingBalance: 0,
      }),
    ).rejects.toThrow();
  });

  it('has a rate_limit table with the columns Better Auth expects', async () => {
    const rows = await db.execute<{ column_name: string }>(
      sql`SELECT column_name FROM information_schema.columns WHERE table_name = 'rate_limit' ORDER BY column_name`,
    );
    expect(rows.map((r) => r.column_name)).toEqual(['count', 'id', 'key', 'last_request']);
  });
});
