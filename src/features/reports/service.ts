import { getPeriodRange } from '@/lib/date';
import { allocatePercentages, calcChangePercent, calcSavingsRate } from '@/lib/percent';
import * as repo from './repository';
import {
  type CategoryBreakdownItem,
  type ReportData,
  type ReportFilter,
  reportFilterSchema,
} from './schema';

function attachPercents(
  rows: { categoryId: string; name: string; icon: string; color: string; amount: number; count: number }[],
): CategoryBreakdownItem[] {
  const pctMap = allocatePercentages(rows.map((r) => ({ id: r.categoryId, amount: r.amount })));
  return rows.map((r) => ({
    ...r,
    percent: pctMap.get(r.categoryId) ?? 0,
  }));
}

function groupSmallSlices(items: CategoryBreakdownItem[], threshold = 3): CategoryBreakdownItem[] {
  const major: CategoryBreakdownItem[] = [];
  let otherAmount = 0;
  let otherCount = 0;
  let otherPercentTenths = 0;

  for (const item of items) {
    if (item.percent < threshold) {
      otherAmount += item.amount;
      otherCount += item.count;
      otherPercentTenths += Math.round(item.percent * 10);
    } else {
      major.push(item);
    }
  }

  if (otherAmount > 0) {
    major.push({
      categoryId: '__other__',
      name: 'Khác',
      icon: 'more-horizontal',
      color: '#94a3b8',
      amount: otherAmount,
      count: otherCount,
      percent: otherPercentTenths / 10,
    });
  }
  return major;
}

export async function getReportData(
  userId: string,
  rawFilter?: ReportFilter,
  now: Date = new Date(),
): Promise<ReportData> {
  const filter = reportFilterSchema.parse(rawFilter ?? {});
  const range = getPeriodRange(
    filter.preset,
    now,
    filter.from && filter.to ? { from: filter.from, to: filter.to } : undefined,
  );

  const [curr, prev, expRows, incRows, topExpenses, trend] = await Promise.all([
    repo.getPeriodTotals(userId, range.start, range.end, filter.walletId),
    repo.getPeriodTotals(userId, range.prevStart, range.prevEnd, filter.walletId),
    repo.getBreakdownByCategory(userId, 'expense', range.start, range.end, filter.walletId),
    repo.getBreakdownByCategory(userId, 'income', range.start, range.end, filter.walletId),
    repo.getTopExpenses(userId, range.start, range.end, filter.walletId, 5),
    repo.getTrendSeries(userId, range.start, range.end, range.granularity, filter.walletId),
  ]);

  const net = curr.income - curr.expense;
  const prevNet = prev.income - prev.expense;
  const expenseByCategory = attachPercents(expRows);
  const incomeByCategory = attachPercents(incRows);

  return {
    granularity: range.granularity,
    start: range.start,
    end: range.end,
    summary: {
      income: curr.income,
      expense: curr.expense,
      net,
      savingsRate: calcSavingsRate(curr.income, curr.expense),
      incomeChangePercent: calcChangePercent(curr.income, prev.income),
      expenseChangePercent: calcChangePercent(curr.expense, prev.expense),
      netChangePercent: calcChangePercent(net, prevNet),
    },
    expenseByCategory,
    expenseChartSlices: groupSmallSlices(expenseByCategory, 3),
    topCategories: expenseByCategory.slice(0, 5),
    topExpenses,
    incomeByCategory,
    trend,
  };
}
