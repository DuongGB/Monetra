import { formatDateYmd, getPeriodRange, isValidYmd } from '@/lib/date';
import { listTransactions } from '@/features/transactions/service';
import { buildCalendar } from './calendar';
import { allocatePercentages, calcChangePercent, calcSavingsRate } from '@/lib/percent';
import * as repo from './repository';
import {
  type ActivityFilters,
  type CategoryBreakdownItem,
  type DashboardSummary,
  type ReportData,
  type ReportFilter,
  reportFilterSchema,
} from './schema';

export async function getCalendarData(userId: string, date: string, filters: ActivityFilters = {}) {
  if (!isValidYmd(date)) throw new Error('Ngày không hợp lệ');
  const { start, end } = getPeriodRange('custom', undefined, { from: date, to: date });
  const range = getPeriodRange('this_month', start);
  const query = { start, end, walletId: filters.walletId, categoryId: filters.categoryId, limit: 50 };
  const [points, transactions] = await Promise.all([
    repo.getTrendSeries(userId, range.start, range.end, 'day', filters),
    listTransactions(userId, query),
  ]);
  const today = formatDateYmd(new Date());
  return { month: buildCalendar(date, today, points), today, transactions, query };
}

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

  const [prev, breakdowns, topExpenses, trend] = await Promise.all([
    repo.getPeriodTotals(userId, range.prevStart, range.prevEnd, filter.walletId),
    repo.getCategoryBreakdowns(userId, range.start, range.end, filter.walletId),
    repo.getTopExpenses(userId, range.start, range.end, filter.walletId, 5),
    repo.getTrendSeries(userId, range.start, range.end, range.granularity, { walletId: filter.walletId }),
  ]);

  const currIncome = breakdowns.income.reduce((sum, r) => sum + r.amount, 0);
  const currExpense = breakdowns.expense.reduce((sum, r) => sum + r.amount, 0);
  const net = currIncome - currExpense;
  const prevNet = prev.income - prev.expense;
  const expenseByCategory = attachPercents(breakdowns.expense);
  const incomeByCategory = attachPercents(breakdowns.income);

  return {
    granularity: range.granularity,
    start: range.start,
    end: range.end,
    summary: {
      income: currIncome,
      expense: currExpense,
      net,
      savingsRate: calcSavingsRate(currIncome, currExpense),
      incomeChangePercent: calcChangePercent(currIncome, prev.income),
      expenseChangePercent: calcChangePercent(currExpense, prev.expense),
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

export async function getDashboardSummary(
  userId: string,
  now: Date = new Date(),
): Promise<DashboardSummary> {
  const range = getPeriodRange('this_month', now);
  const breakdowns = await repo.getCategoryBreakdowns(userId, range.start, range.end);
  const income = breakdowns.income.reduce((sum, r) => sum + r.amount, 0);
  const expense = breakdowns.expense.reduce((sum, r) => sum + r.amount, 0);
  const expenseByCategory = attachPercents(breakdowns.expense);

  return {
    summary: {
      income,
      expense,
      net: income - expense,
    },
    expenseByCategory,
    expenseChartSlices: groupSmallSlices(expenseByCategory, 3),
  };
}
