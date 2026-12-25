import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { closeDb } from '@/db';
import { archiveCategory, createCategory } from '@/features/categories/service';
import {
  createTransaction,
  deleteTransaction,
  getLastUsedCategoryIds,
  getLastUsedWalletId,
  listTransactions,
  updateTransaction,
} from '@/features/transactions/service';
import { archiveWallet, createWallet, listWallets } from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('transactions service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('creates, updates, deletes transactions and keeps wallet balances accurate', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 1_000_000 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const expCat = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });

    const tx = await createTransaction(u1, {
      type: 'expense',
      amount: 100_000,
      walletId: w1.id,
      categoryId: expCat.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
      note: 'Bún bò',
    });

    await updateTransaction(u1, tx.id, {
      type: 'expense',
      amount: 150_000,
      walletId: w1.id,
      categoryId: expCat.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
      note: 'Bún bò + cà phê',
    });

    await createTransaction(u1, {
      type: 'transfer',
      amount: 200_000,
      walletId: w1.id,
      toWalletId: w2.id,
      occurredAt: new Date('2026-04-02T10:00:00Z'),
    });

    let balances = new Map((await listWallets(u1)).map((w) => [w.id, w.balance]));
    expect(balances.get(w1.id)).toBe(650_000);
    expect(balances.get(w2.id)).toBe(200_000);

    await deleteTransaction(u1, tx.id);
    balances = new Map((await listWallets(u1)).map((w) => [w.id, w.balance]));
    expect(balances.get(w1.id)).toBe(800_000);
  });

  it('blocks cross-user IDOR, mismatched category kind, same-wallet transfer, archived refs, and invalid UUIDs', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u2, { name: 'Other', type: 'bank', openingBalance: 0 });
    const incCat = await createCategory(u1, {
      name: 'Lương',
      kind: 'income',
      icon: 'briefcase',
      color: '#16a34a',
    });
    const expCat = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });

    // Cross-user walletId -> NOT_FOUND
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w2.id,
        categoryId: expCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Income category on expense -> VALIDATION
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w1.id,
        categoryId: incCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });

    // Transfer to same wallet -> Zod VALIDATION
    await expect(
      createTransaction(u1, {
        type: 'transfer',
        amount: 50_000,
        walletId: w1.id,
        toWalletId: w1.id,
        occurredAt: new Date(),
      }),
    ).rejects.toThrow();

    // Create a valid transaction owned by u1 to verify cross-user update/delete IDOR
    const tx = await createTransaction(u1, {
      type: 'expense',
      amount: 50_000,
      walletId: w1.id,
      categoryId: expCat.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
    });

    await expect(
      updateTransaction(u2, tx.id, {
        type: 'expense',
        amount: 99_000,
        walletId: w2.id,
        categoryId: expCat.id,
        occurredAt: new Date('2026-04-01T10:00:00Z'),
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    await expect(deleteTransaction(u2, tx.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Invalid UUID rejection before querying DB
    await expect(
      updateTransaction(u1, 'not-a-uuid', {
        type: 'expense',
        amount: 50_000,
        walletId: w1.id,
        categoryId: expCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toBeInstanceOf(ZodError);

    await expect(deleteTransaction(u1, 'not-a-uuid')).rejects.toBeInstanceOf(ZodError);

    // Archived wallet/category rejected on create
    await archiveWallet(u1, w1.id);
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w1.id,
        categoryId: expCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });

    const w1Active = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    await archiveCategory(u1, expCat.id);
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w1Active.id,
        categoryId: expCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('paginates with cursor in descending occurredAt order and tracks last used wallet', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const c1 = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });

    expect(await getLastUsedWalletId(u1)).toBeNull();

    for (let i = 1; i <= 5; i++) {
      await createTransaction(u1, {
        type: 'expense',
        amount: i * 10_000,
        walletId: w1.id,
        categoryId: c1.id,
        occurredAt: new Date(`2026-04-0${i}T10:00:00Z`),
      });
    }

    expect(await getLastUsedWalletId(u1)).toBe(w1.id);

    const page1 = await listTransactions(u1, { limit: 2 });
    expect(page1.items.map((t) => t.amount)).toEqual([50_000, 40_000]);
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await listTransactions(u1, { limit: 2, cursor: page1.nextCursor! });
    expect(page2.items.map((t) => t.amount)).toEqual([30_000, 20_000]);
  });

  it('getLastUsedWalletId skips archived wallets', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const c1 = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });

    await createTransaction(u1, {
      type: 'expense',
      amount: 20_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
    });
    await new Promise((r) => setTimeout(r, 15));
    await createTransaction(u1, {
      type: 'expense',
      amount: 30_000,
      walletId: w2.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-02T10:00:00Z'),
    });

    expect(await getLastUsedWalletId(u1)).toBe(w2.id);

    await archiveWallet(u1, w2.id);
    expect(await getLastUsedWalletId(u1)).toBe(w1.id);

    await archiveWallet(u1, w1.id);
    expect(await getLastUsedWalletId(u1)).toBeNull();
  });

  it('getLastUsedCategoryIds tracks expense and income independently by createdAt, isolates users, skips archived categories, and ignores transfers', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');
    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 1_000_000 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const u2Wallet = await createWallet(u2, { name: 'Ví U2', type: 'cash', openingBalance: 0 });
    const exp1 = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });
    const exp2 = await createCategory(u1, {
      name: 'Cà phê',
      kind: 'expense',
      icon: 'coffee',
      color: '#f97316',
    });
    const inc1 = await createCategory(u1, {
      name: 'Lương',
      kind: 'income',
      icon: 'briefcase',
      color: '#16a34a',
    });
    const inc2 = await createCategory(u1, {
      name: 'Freelance',
      kind: 'income',
      icon: 'laptop',
      color: '#0ea5e9',
    });
    const u2Exp = await createCategory(u2, {
      name: 'Mua sắm U2',
      kind: 'expense',
      icon: 'shopping-bag',
      color: '#8b5cf6',
    });

    expect(await getLastUsedCategoryIds(u1)).toEqual({ expense: null, income: null });

    await createTransaction(u1, {
      type: 'expense',
      amount: 50_000,
      walletId: w1.id,
      categoryId: exp1.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
    });
    await new Promise((r) => setTimeout(r, 15));
    // Backdated occurredAt proves ordering uses createdAt DESC rather than occurredAt DESC.
    await createTransaction(u1, {
      type: 'expense',
      amount: 35_000,
      walletId: w1.id,
      categoryId: exp2.id,
      occurredAt: new Date('2026-03-01T10:00:00Z'),
    });
    await new Promise((r) => setTimeout(r, 15));
    await createTransaction(u1, {
      type: 'income',
      amount: 500_000,
      walletId: w1.id,
      categoryId: inc1.id,
      occurredAt: new Date('2026-04-01T12:00:00Z'),
    });
    await new Promise((r) => setTimeout(r, 15));
    await createTransaction(u1, {
      type: 'income',
      amount: 200_000,
      walletId: w1.id,
      categoryId: inc2.id,
      occurredAt: new Date('2026-03-05T12:00:00Z'),
    });
    await new Promise((r) => setTimeout(r, 15));
    await createTransaction(u1, {
      type: 'transfer',
      amount: 100_000,
      walletId: w1.id,
      toWalletId: w2.id,
      occurredAt: new Date('2026-04-01T14:00:00Z'),
    });
    await new Promise((r) => setTimeout(r, 15));
    await createTransaction(u2, {
      type: 'expense',
      amount: 99_000,
      walletId: u2Wallet.id,
      categoryId: u2Exp.id,
      occurredAt: new Date('2026-04-02T10:00:00Z'),
    });

    expect(await getLastUsedCategoryIds(u1)).toEqual({
      expense: exp2.id,
      income: inc2.id,
    });
    expect(await getLastUsedCategoryIds(u2)).toEqual({
      expense: u2Exp.id,
      income: null,
    });

    await archiveCategory(u1, exp2.id);
    expect(await getLastUsedCategoryIds(u1)).toEqual({
      expense: exp1.id,
      income: inc2.id,
    });

    await archiveCategory(u1, exp1.id);
    await archiveCategory(u1, inc2.id);
    expect(await getLastUsedCategoryIds(u1)).toEqual({
      expense: null,
      income: inc1.id,
    });
  });

  it('filters transactions by unaccented/literal note search, amount range, and combined cursor pagination', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const c1 = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });

    const t1 = await createTransaction(u1, {
      type: 'expense',
      amount: 45_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
      note: 'Cà phê sữa đá',
    });
    const t2 = await createTransaction(u1, {
      type: 'expense',
      amount: 100_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-02T10:00:00Z'),
      note: 'Giảm 50% grab',
    });
    const t3 = await createTransaction(u1, {
      type: 'expense',
      amount: 500_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-03T10:00:00Z'),
      note: '500k tiền nhà',
    });
    const t4 = await createTransaction(u1, {
      type: 'expense',
      amount: 800_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-04T10:00:00Z'),
      note: 'Tiền điện tháng 4',
    });
    const t5 = await createTransaction(u1, {
      type: 'expense',
      amount: 200_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-05T10:00:00Z'),
      note: 'mã a_b',
    });
    const t6 = await createTransaction(u1, {
      type: 'expense',
      amount: 250_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-06T10:00:00Z'),
      note: 'axb',
    });
    const t7 = await createTransaction(u1, {
      type: 'expense',
      amount: 300_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-07T10:00:00Z'),
    });
    const t8 = await createTransaction(u1, {
      type: 'expense',
      amount: 600_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-08T10:00:00Z'),
      note: 'Cà phê đối tác',
    });
    const t9 = await createTransaction(u1, {
      type: 'expense',
      amount: 550_000,
      walletId: w1.id,
      categoryId: c1.id,
      occurredAt: new Date('2026-04-09T10:00:00Z'),
      note: 'Cà phê sáng',
    });

    // Vietnamese accented & unaccented, case-insensitive note search
    const unaccented = await listTransactions(u1, { q: 'ca phe' });
    expect(unaccented.items.map((t) => t.id)).toEqual([t9.id, t8.id, t1.id]);

    const accented = await listTransactions(u1, { q: 'cà phê' });
    expect(accented.items.map((t) => t.id)).toEqual([t9.id, t8.id, t1.id]);

    const uppercase = await listTransactions(u1, { q: 'CA PHE' });
    expect(uppercase.items.map((t) => t.id)).toEqual([t9.id, t8.id, t1.id]);

    const dien = await listTransactions(u1, { q: 'dien' });
    expect(dien.items.map((t) => t.id)).toEqual([t4.id]);

    // Transactions with note: null are excluded when q is provided
    expect(unaccented.items.some((t) => t.id === t7.id)).toBe(false);

    // Literal wildcard matching (% and _)
    const percentMatch = await listTransactions(u1, { q: '50%' });
    expect(percentMatch.items.map((t) => t.id)).toEqual([t2.id]);
    expect(percentMatch.items.some((t) => t.id === t3.id)).toBe(false);

    const underscoreMatch = await listTransactions(u1, { q: 'a_b' });
    expect(underscoreMatch.items.map((t) => t.id)).toEqual([t5.id]);
    expect(underscoreMatch.items.some((t) => t.id === t6.id)).toBe(false);

    // Amount range filters
    const minOnly = await listTransactions(u1, { minAmount: 500_000 });
    expect(minOnly.items.map((t) => t.id)).toEqual([t9.id, t8.id, t4.id, t3.id]);

    const maxOnly = await listTransactions(u1, { maxAmount: 100_000 });
    expect(maxOnly.items.map((t) => t.id)).toEqual([t2.id, t1.id]);

    const inclusiveRange = await listTransactions(u1, { minAmount: 100_000, maxAmount: 500_000 });
    expect(inclusiveRange.items.map((t) => t.id)).toEqual([t7.id, t6.id, t5.id, t3.id, t2.id]);

    const exactAmount = await listTransactions(u1, { minAmount: 500_000, maxAmount: 500_000 });
    expect(exactAmount.items.map((t) => t.id)).toEqual([t3.id]);

    const invertedRange = await listTransactions(u1, { minAmount: 600_000, maxAmount: 100_000 });
    expect(invertedRange.items).toEqual([]);

    // Combined q + minAmount + cursor pagination
    const page1 = await listTransactions(u1, { q: 'ca phe', minAmount: 500_000, limit: 1 });
    expect(page1.items.map((t) => t.id)).toEqual([t9.id]);
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await listTransactions(u1, {
      q: 'ca phe',
      minAmount: 500_000,
      limit: 1,
      cursor: page1.nextCursor!,
    });
    expect(page2.items.map((t) => t.id)).toEqual([t8.id]);
    expect(page2.nextCursor).toBeNull();
  });
});
