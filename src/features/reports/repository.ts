import { and, desc, eq, gte, lt, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import { categories, transactions, wallets } from '@/db/schema';
import { APP_TIMEZONE } from '@/lib/date';
import type { TopExpenseItem, TrendPoint } from './schema';

function baseScope(userId: string, start: Date, end: Date, walletId?: string) {
  const conds = [
    eq(transactions.userId, userId),
    ne(transactions.type, 'transfer'),
    gte(transactions.occurredAt, start),
    lt(transactions.occurredAt, end),
  ];
  if (walletId) conds.push(eq(transactions.walletId, walletId));
  return and(...conds);
}

export async function getPeriodTotals(
  userId: string,
  start: Date,
  end: Date,
  walletId?: string,
): Promise<{ income: number; expense: number }> {
  const rows = await db
    .select({
      type: transactions.type,
      total: sql<string>`COALESCE(SUM(${transactions.amount}), 0)`,
    })
    .from(transactions)
    .where(baseScope(userId, start, end, walletId))
    .groupBy(transactions.type);

  let income = 0;
  let expense = 0;
  for (const r of rows) {
    if (r.type === 'income') income = Number(r.total);
    if (r.type === 'expense') expense = Number(r.total);
  }
  return { income, expense };
}

export interface CategoryBreakdownRow {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  count: number;
}

export async function getCategoryBreakdowns(
  userId: string,
  start: Date,
  end: Date,
  walletId?: string,
): Promise<{ expense: CategoryBreakdownRow[]; income: CategoryBreakdownRow[] }> {
  const rows = await db
    .select({
      type: transactions.type,
      categoryId: categories.id,
      name: categories.name,
      icon: categories.icon,
      color: categories.color,
      amount: sql<string>`SUM(${transactions.amount})`,
      count: sql<string>`COUNT(*)`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(baseScope(userId, start, end, walletId))
    .groupBy(transactions.type, categories.id)
    .orderBy(desc(sql`SUM(${transactions.amount})`));

  const expense: CategoryBreakdownRow[] = [];
  const income: CategoryBreakdownRow[] = [];

  for (const r of rows) {
    const item: CategoryBreakdownRow = {
      categoryId: r.categoryId,
      name: r.name,
      icon: r.icon,
      color: r.color,
      amount: Number(r.amount),
      count: Number(r.count),
    };
    if (r.type === 'expense') {
      expense.push(item);
    } else if (r.type === 'income') {
      income.push(item);
    }
  }

  return { expense, income };
}

export async function getBreakdownByCategory(
  userId: string,
  kind: 'expense' | 'income',
  start: Date,
  end: Date,
  walletId?: string,
) {
  const rows = await db
    .select({
      categoryId: categories.id,
      name: categories.name,
      icon: categories.icon,
      color: categories.color,
      amount: sql<string>`SUM(${transactions.amount})`,
      count: sql<string>`COUNT(*)`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(baseScope(userId, start, end, walletId), eq(transactions.type, kind)))
    .groupBy(categories.id)
    .orderBy(desc(sql`SUM(${transactions.amount})`));

  return rows.map((r) => ({
    categoryId: r.categoryId,
    name: r.name,
    icon: r.icon,
    color: r.color,
    amount: Number(r.amount),
    count: Number(r.count),
  }));
}

export async function getTopExpenses(
  userId: string,
  start: Date,
  end: Date,
  walletId?: string,
  limit = 5,
): Promise<TopExpenseItem[]> {
  const rows = await db
    .select({
      id: transactions.id,
      amount: transactions.amount,
      occurredAt: transactions.occurredAt,
      note: transactions.note,
      categoryName: categories.name,
      categoryColor: categories.color,
      walletName: wallets.name,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .where(and(baseScope(userId, start, end, walletId), eq(transactions.type, 'expense')))
    .orderBy(desc(transactions.amount), desc(transactions.occurredAt))
    .limit(limit);

  return rows;
}

export async function getTrendSeries(
  userId: string,
  start: Date,
  end: Date,
  granularity: 'day' | 'month',
  walletId?: string,
): Promise<TrendPoint[]> {
  const fmt = granularity === 'day' ? 'YYYY-MM-DD' : 'YYYY-MM';
  const bucketExpr = sql<string>`to_char(date_trunc(${sql.raw(`'${granularity}'`)}, ${transactions.occurredAt} AT TIME ZONE ${sql.raw(`'${APP_TIMEZONE}'`)}), ${sql.raw(`'${fmt}'`)})`;

  const rows = await db
    .select({
      bucket: bucketExpr,
      income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)`,
      expense: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)`,
    })
    .from(transactions)
    .where(baseScope(userId, start, end, walletId))
    .groupBy(bucketExpr)
    .orderBy(bucketExpr);

  return rows.map((r) => ({
    bucket: r.bucket,
    income: Number(r.income),
    expense: Number(r.expense),
  }));
}
