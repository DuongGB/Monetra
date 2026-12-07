import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { categories, transactions } from '@/db/schema';
import {
  archiveWallet,
  createWallet,
  deleteWallet,
  listWallets,
  updateWallet,
} from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('wallets service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('computes balance from opening_balance + income - expense - transfer_out + transfer_in', async () => {
    const userId = await createTestUser();
    const bank = await createWallet(userId, {
      name: 'VCB',
      type: 'bank',
      openingBalance: 1_000_000,
    });
    const cash = await createWallet(userId, {
      name: 'Tiền mặt',
      type: 'cash',
      openingBalance: 200_000,
    });
    const card = await createWallet(userId, {
      name: 'Visa',
      type: 'credit_card',
      openingBalance: -500_000,
    });

    const [incCat] = await db
      .insert(categories)
      .values({ userId, name: 'Lương', kind: 'income', icon: 'briefcase', color: '#16a34a' })
      .returning();
    const [expCat] = await db
      .insert(categories)
      .values({ userId, name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' })
      .returning();

    await db.insert(transactions).values([
      { userId, type: 'income', amount: 5_000_000, walletId: bank.id, categoryId: incCat!.id, occurredAt: new Date() },
      { userId, type: 'expense', amount: 300_000, walletId: bank.id, categoryId: expCat!.id, occurredAt: new Date() },
      { userId, type: 'transfer', amount: 700_000, walletId: bank.id, toWalletId: cash.id, occurredAt: new Date() },
    ]);

    const all = await listWallets(userId);
    const byId = new Map(all.map((w) => [w.id, w.balance]));
    expect(byId.get(bank.id)).toBe(5_000_000); // 1M + 5M - 0.3M - 0.7M
    expect(byId.get(cash.id)).toBe(900_000);   // 0.2M + 0.7M
    expect(byId.get(card.id)).toBe(-500_000);
  });

  it('enforces user isolation, duplicate active name conflict, and archive vs delete rules', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'Momo', type: 'ewallet', openingBalance: 0 });
    await expect(
      createWallet(u1, { name: 'Momo', type: 'ewallet', openingBalance: 0 }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // User 2 cannot update or archive User 1's wallet
    await expect(updateWallet(u2, w1.id, { name: 'Hacked' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    // Wallet with transactions cannot be hard-deleted, only archived
    const [expCat] = await db
      .insert(categories)
      .values({ userId: u1, name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' })
      .returning();
    await db.insert(transactions).values({
      userId: u1,
      type: 'expense',
      amount: 50_000,
      walletId: w1.id,
      categoryId: expCat!.id,
      occurredAt: new Date(),
    });

    await expect(deleteWallet(u1, w1.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    await archiveWallet(u1, w1.id);

    // Can create new active wallet with same name after archiving
    const w1New = await createWallet(u1, { name: 'Momo', type: 'ewallet', openingBalance: 0 });
    expect(w1New.id).not.toBe(w1.id);

    // Unused wallet can be hard-deleted
    await deleteWallet(u1, w1New.id);
    const active = await listWallets(u1);
    expect(active).toHaveLength(0);
  });
});
