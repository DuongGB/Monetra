import { and, desc, eq, gte, isNull, lt, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/db';
import { categories, transactions, wallets } from '@/db/schema';
import type { ListTransactionsResult, TransactionDto, TransactionType } from './schema';

const toWallets = alias(wallets, 'to_wallets');
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function encodeCursor(occurredAt: Date, id: string): string {
  return `${occurredAt.toISOString()}|${id}`;
}

function decodeCursor(cursor: string): { occurredAt: Date; id: string } | null {
  const [iso, id] = cursor.split('|');
  if (!iso || !id || !UUID_RE.test(id)) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return { occurredAt: date, id };
}

export async function listTransactionRows(
  userId: string,
  filters: {
    start?: Date;
    end?: Date;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
    cursor?: string;
    limit: number;
  },
): Promise<ListTransactionsResult> {
  const conditions = [eq(transactions.userId, userId)];
  if (filters.start) conditions.push(gte(transactions.occurredAt, filters.start));
  if (filters.end) conditions.push(lt(transactions.occurredAt, filters.end));
  if (filters.walletId) {
    conditions.push(
      or(eq(transactions.walletId, filters.walletId), eq(transactions.toWalletId, filters.walletId))!,
    );
  }
  if (filters.categoryId) conditions.push(eq(transactions.categoryId, filters.categoryId));
  if (filters.type) conditions.push(eq(transactions.type, filters.type));

  if (filters.cursor) {
    const parsed = decodeCursor(filters.cursor);
    if (parsed) {
      conditions.push(
        or(
          lt(transactions.occurredAt, parsed.occurredAt),
          and(eq(transactions.occurredAt, parsed.occurredAt), lt(transactions.id, parsed.id)),
        )!,
      );
    }
  }

  const rows = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      walletId: transactions.walletId,
      walletName: wallets.name,
      toWalletId: transactions.toWalletId,
      toWalletName: toWallets.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
      occurredAt: transactions.occurredAt,
      note: transactions.note,
    })
    .from(transactions)
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .leftJoin(toWallets, eq(transactions.toWalletId, toWallets.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .limit(filters.limit + 1);

  const hasMore = rows.length > filters.limit;
  const sliced = hasMore ? rows.slice(0, filters.limit) : rows;
  const last = sliced[sliced.length - 1];

  return {
    items: sliced,
    nextCursor: hasMore && last ? encodeCursor(last.occurredAt, last.id) : null,
  };
}

export async function findTransactionRefs(
  userId: string,
  id: string,
): Promise<{ walletId: string; toWalletId: string | null; categoryId: string | null } | null> {
  const [row] = await db
    .select({
      walletId: transactions.walletId,
      toWalletId: transactions.toWalletId,
      categoryId: transactions.categoryId,
    })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .limit(1);
  return row ?? null;
}

export async function findTransactionDtoById(
  userId: string,
  id: string,
): Promise<TransactionDto | null> {
  const [row] = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      walletId: transactions.walletId,
      walletName: wallets.name,
      toWalletId: transactions.toWalletId,
      toWalletName: toWallets.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
      occurredAt: transactions.occurredAt,
      note: transactions.note,
    })
    .from(transactions)
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .leftJoin(toWallets, eq(transactions.toWalletId, toWallets.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .limit(1);
  return row ?? null;
}

export async function findLastUsedWalletId(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ walletId: transactions.walletId })
    .from(transactions)
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .where(and(eq(transactions.userId, userId), isNull(wallets.archivedAt)))
    .orderBy(desc(transactions.createdAt))
    .limit(1);
  return row?.walletId ?? null;
}

export async function insertTransaction(
  userId: string,
  values: {
    type: TransactionType;
    amount: number;
    walletId: string;
    toWalletId: string | null;
    categoryId: string | null;
    occurredAt: Date;
    note: string | null;
  },
): Promise<string> {
  const [row] = await db
    .insert(transactions)
    .values({ userId, ...values })
    .returning({ id: transactions.id });
  return row!.id;
}

export async function updateTransactionRow(
  userId: string,
  id: string,
  values: {
    type: TransactionType;
    amount: number;
    walletId: string;
    toWalletId: string | null;
    categoryId: string | null;
    occurredAt: Date;
    note: string | null;
  },
): Promise<boolean> {
  const rows = await db
    .update(transactions)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .returning({ id: transactions.id });
  return rows.length > 0;
}

export async function deleteTransactionRow(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .returning({ id: transactions.id });
  return rows.length > 0;
}
