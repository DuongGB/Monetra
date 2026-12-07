import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { closeDb } from '@/db';
import { createCategory } from '@/features/categories/service';
import { getDashboardSummary, getReportData } from '@/features/reports/service';
import { createTransaction } from '@/features/transactions/service';
import { createWallet } from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('reports service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('excludes transfers, respects Asia/Ho_Chi_Minh month boundary, groups <3% into Khác, and sums to 100%', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const wU2 = await createWallet(u2, { name: 'Other', type: 'cash', openingBalance: 0 });

    const catSalary = await createCategory(u1, { name: 'Lương', kind: 'income', icon: 'briefcase', color: '#16a34a' });
    const catFood = await createCategory(u1, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });
    const catShop = await createCategory(u1, { name: 'Mua sắm', kind: 'expense', icon: 'shopping-bag', color: '#f97316' });
    const catTiny = await createCategory(u1, { name: 'Lặt vặt', kind: 'expense', icon: 'tag', color: '#64748b' });
    const catU2 = await createCategory(u2, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });

    // March 2026 transactions (+07:00)
    await createTransaction(u1, {
      type: 'income',
      amount: 10_000_000,
      walletId: w1.id,
      categoryId: catSalary.id,
      occurredAt: new Date('2026-03-05T03:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 6_000_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-03-10T05:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 3_800_000,
      walletId: w1.id,
      categoryId: catShop.id,
      occurredAt: new Date('2026-03-31T16:30:00Z'), // 23:30 +07:00 Mar 31 -> IN March
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 200_000, // 2% -> grouped into Khác on chart
      walletId: w2.id,
      categoryId: catTiny.id,
      occurredAt: new Date('2026-03-15T05:00:00Z'),
    });
    // Transfer should NOT be counted in income or expense
    await createTransaction(u1, {
      type: 'transfer',
      amount: 2_000_000,
      walletId: w1.id,
      toWalletId: w2.id,
      occurredAt: new Date('2026-03-12T05:00:00Z'),
    });
    // Apr 1 00:30 +07:00 -> NOT in March
    await createTransaction(u1, {
      type: 'expense',
      amount: 999_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-03-31T17:30:00Z'),
    });
    // User 2 transaction -> isolated
    await createTransaction(u2, {
      type: 'expense',
      amount: 5_000_000,
      walletId: wU2.id,
      categoryId: catU2.id,
      occurredAt: new Date('2026-03-10T05:00:00Z'),
    });

    const report = await getReportData(u1, { preset: 'this_month' }, new Date('2026-03-20T05:00:00Z'));

    expect(report.summary.income).toBe(10_000_000);
    expect(report.summary.expense).toBe(10_000_000);
    expect(report.summary.net).toBe(0);
    expect(report.summary.savingsRate).toBe(0);
    expect(report.summary.expenseChangePercent).toBeNull(); // prev month was 0

    expect(report.expenseByCategory).toHaveLength(3);
    const totalPct = report.expenseByCategory.reduce((s, c) => s + c.percent, 0);
    expect(Math.round(totalPct * 10) / 10).toBe(100.0);

    // Chart slices group <3% item into 'Khác'
    const otherSlice = report.expenseChartSlices.find((s) => s.categoryId === '__other__');
    expect(otherSlice?.amount).toBe(200_000);
    expect(otherSlice?.percent).toBe(2.0);

    // Top expenses ordered descending by amount
    expect(report.topExpenses.map((e) => e.amount)).toEqual([6_000_000, 3_800_000, 200_000]);

    // Trend buckets respect Asia/Ho_Chi_Minh date (Mar 31 23:30 +07:00 -> 2026-03-31)
    expect(report.granularity).toBe('day');
    expect(report.trend).toEqual([
      { bucket: '2026-03-05', income: 10_000_000, expense: 0 },
      { bucket: '2026-03-10', income: 0, expense: 6_000_000 },
      { bucket: '2026-03-15', income: 0, expense: 200_000 },
      { bucket: '2026-03-31', income: 0, expense: 3_800_000 },
    ]);
  });

  it('filters by walletId and computes period-over-period change percents', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const catSalary = await createCategory(u1, { name: 'Lương', kind: 'income', icon: 'briefcase', color: '#16a34a' });
    const catFood = await createCategory(u1, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });

    // Previous month (Feb 2026): w1 income 8M, expense 2M
    await createTransaction(u1, {
      type: 'income',
      amount: 8_000_000,
      walletId: w1.id,
      categoryId: catSalary.id,
      occurredAt: new Date('2026-02-10T05:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 2_000_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-02-15T05:00:00Z'),
    });
    // w2 expense in Feb should be excluded when filtering by w1
    await createTransaction(u1, {
      type: 'expense',
      amount: 5_000_000,
      walletId: w2.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-02-16T05:00:00Z'),
    });

    // Current month (Mar 2026): w1 income 10M, expense 3M; w2 expense 1M
    await createTransaction(u1, {
      type: 'income',
      amount: 10_000_000,
      walletId: w1.id,
      categoryId: catSalary.id,
      occurredAt: new Date('2026-03-10T05:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 3_000_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-03-12T05:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 1_000_000,
      walletId: w2.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-03-14T05:00:00Z'),
    });

    const w1Report = await getReportData(
      u1,
      { preset: 'this_month', walletId: w1.id },
      new Date('2026-03-20T05:00:00Z'),
    );

    expect(w1Report.summary.income).toBe(10_000_000);
    expect(w1Report.summary.expense).toBe(3_000_000);
    expect(w1Report.summary.net).toBe(7_000_000);
    expect(w1Report.summary.savingsRate).toBe(70);
    expect(w1Report.summary.incomeChangePercent).toBe(25);
    expect(w1Report.summary.expenseChangePercent).toBe(50);
    expect(w1Report.summary.netChangePercent).toBe(16.7);
    expect(w1Report.topExpenses).toHaveLength(1);
    expect(w1Report.topExpenses[0]?.walletName).toBe('VCB');
    expect(w1Report.incomeByCategory).toHaveLength(1);
    expect(w1Report.incomeByCategory[0]?.percent).toBe(100);
  });

  it('rejects inverted custom date ranges (from > to)', async () => {
    const u1 = await createTestUser('u1');
    await expect(
      getReportData(
        u1,
        { preset: 'custom', from: '2026-03-20', to: '2026-03-10' },
        new Date('2026-03-25T05:00:00Z'),
      ),
    ).rejects.toBeInstanceOf(ZodError);
  });

  it('returns null savingsRate when income is 0', async () => {
    const u1 = await createTestUser('u1');
    const report = await getReportData(u1, { preset: 'this_month' }, new Date('2026-03-20T05:00:00Z'));
    expect(report.summary.savingsRate).toBeNull();
    expect(report.summary.incomeChangePercent).toBeNull();
  });

  it('getDashboardSummary matches this_month totals and excludes transfers', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const catSalary = await createCategory(u1, { name: 'Lương', kind: 'income', icon: 'briefcase', color: '#16a34a' });
    const catFood = await createCategory(u1, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });
    const catTiny = await createCategory(u1, { name: 'Lặt vặt', kind: 'expense', icon: 'tag', color: '#64748b' });

    await createTransaction(u1, {
      type: 'income',
      amount: 12_000_000,
      walletId: w1.id,
      categoryId: catSalary.id,
      occurredAt: new Date('2026-03-05T03:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 4_900_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-03-10T05:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 100_000, // 2% -> grouped into Khác
      walletId: w2.id,
      categoryId: catTiny.id,
      occurredAt: new Date('2026-03-12T05:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'transfer',
      amount: 3_000_000,
      walletId: w1.id,
      toWalletId: w2.id,
      occurredAt: new Date('2026-03-15T05:00:00Z'),
    });
    // Previous month should be excluded
    await createTransaction(u1, {
      type: 'expense',
      amount: 2_000_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-02-15T05:00:00Z'),
    });

    const now = new Date('2026-03-20T05:00:00Z');
    const [dashboard, fullReport] = await Promise.all([
      getDashboardSummary(u1, now),
      getReportData(u1, { preset: 'this_month' }, now),
    ]);

    expect(dashboard.summary).toEqual({
      income: 12_000_000,
      expense: 5_000_000,
      net: 7_000_000,
    });
    expect(dashboard.summary.income).toBe(fullReport.summary.income);
    expect(dashboard.summary.expense).toBe(fullReport.summary.expense);
    expect(dashboard.summary.net).toBe(fullReport.summary.net);
    expect(dashboard.expenseByCategory).toEqual(fullReport.expenseByCategory);
    expect(dashboard.expenseChartSlices).toEqual(fullReport.expenseChartSlices);
  });
});
