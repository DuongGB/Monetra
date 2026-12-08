import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { closeDb, db } from '@/db';
import { categories, transactions } from '@/db/schema';
import {
  archiveWallet,
  createWallet,
  deleteWallet,
  listWallets,
  unarchiveWallet,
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
    expect(all.map((w) => [w.id, w.balance])).toEqual([
      [bank.id, 5_000_000], // 1M + 5M - 0.3M - 0.7M
      [cash.id, 900_000],   // 0.2M + 0.7M
      [card.id, -500_000],
    ]);
  });

  it('sorts wallets by computed balance descending with createdAt ascending tie-breaker', async () => {
    const userId = await createTestUser();
    const momo = await createWallet(userId, { name: 'Momo', type: 'ewallet', openingBalance: 0 });
    const tcb = await createWallet(userId, { name: 'Techcombank', type: 'bank', openingBalance: 1_477_000 });
    const bidv = await createWallet(userId, { name: 'BIDV', type: 'bank', openingBalance: 5_048_000 });
    const zalo = await createWallet(userId, { name: 'ZaloPay', type: 'ewallet', openingBalance: 0 });

    const all = await listWallets(userId);
    expect(all.map((w) => w.id)).toEqual([bidv.id, tcb.id, momo.id, zalo.id]);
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

    // includeArchived = true returns archived wallets
    const withArchived = await listWallets(u1, true);
    expect(withArchived).toHaveLength(1);
    expect(withArchived[0]!.id).toBe(w1.id);
    expect(withArchived[0]!.archivedAt).not.toBeNull();

    // User 2 cannot unarchive User 1's wallet
    await expect(unarchiveWallet(u2, w1.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Unarchiving fails with CONFLICT when an active wallet with the same name exists
    const blocker = await createWallet(u1, { name: 'Momo', type: 'ewallet', openingBalance: 0 });
    await expect(unarchiveWallet(u1, w1.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    await deleteWallet(u1, blocker.id);

    // Unarchiving succeeds once no active name conflict exists
    await unarchiveWallet(u1, w1.id);
    const restored = await listWallets(u1);
    expect(restored).toHaveLength(1);
    expect(restored[0]!.id).toBe(w1.id);
    expect(restored[0]!.archivedAt).toBeNull();
  });

  it('supports updating name and openingBalance, enforces update duplicate name conflict, and rejects non-UUID ids', async () => {
    const userId = await createTestUser();
    const w1 = await createWallet(userId, { name: 'ACB', type: 'bank', openingBalance: 100_000 });
    await createWallet(userId, { name: 'TPBank', type: 'bank', openingBalance: 50_000 });

    const [incCat] = await db
      .insert(categories)
      .values({ userId, name: 'Thưởng', kind: 'income', icon: 'gift', color: '#16a34a' })
      .returning();
    await db.insert(transactions).values({
      userId,
      type: 'income',
      amount: 250_000,
      walletId: w1.id,
      categoryId: incCat!.id,
      occurredAt: new Date(),
    });

    const updated = await updateWallet(userId, w1.id, {
      name: 'ACB Salary',
      openingBalance: 400_000,
    });
    expect(updated.name).toBe('ACB Salary');
    expect(updated.openingBalance).toBe(400_000);
    expect(updated.balance).toBe(650_000);

    await expect(updateWallet(userId, w1.id, { name: 'TPBank' })).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    await expect(updateWallet(userId, 'not-a-uuid', { name: 'X' })).rejects.toBeInstanceOf(ZodError);
    await expect(archiveWallet(userId, 'not-a-uuid')).rejects.toBeInstanceOf(ZodError);
    await expect(unarchiveWallet(userId, 'not-a-uuid')).rejects.toBeInstanceOf(ZodError);
    await expect(deleteWallet(userId, 'not-a-uuid')).rejects.toBeInstanceOf(ZodError);
  });
});
