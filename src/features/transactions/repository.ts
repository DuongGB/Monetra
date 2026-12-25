import { randomUUID } from 'node:crypto';
import { and, desc, eq, gte, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db, type Db } from '@/db';
import { categories, mobileTransactionCreates, transactions, wallets } from '@/db/schema';
import { AppError } from '@/lib/result';
import { escapeLikePattern } from './filters';
import type { LastUsedCategoryIds, ListTransactionsResult, TransactionType } from './schema';

const toWallets = alias(wallets, 'to_wallets');
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type TransactionValues = Pick<
  typeof transactions.$inferInsert,
  'type' | 'amount' | 'walletId' | 'toWalletId' | 'categoryId' | 'occurredAt' | 'note'
>;

const transactionFields = {
  id: transactions.id,
  revision: transactions.revision,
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
};

function ownedTransaction(userId: string, id: string, revision?: number) {
  return and(
    eq(transactions.userId, userId),
    eq(transactions.id, id),
    revision === undefined ? undefined : eq(transactions.revision, revision),
  );
}

function encodeCursor(occurredAt: Date, id: string): string {
  return `${occurredAt.toISOString()}|${id}`;
}

function decodeCursor(cursor: string): { occurredAt: Date; id: string } | null {
  const parts = cursor.split('|');
  if (parts.length !== 2) return null;
  const [iso, id] = parts;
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
    q?: string;
    minAmount?: number;
    maxAmount?: number;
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
  if (filters.q) {
    const pattern = `%${escapeLikePattern(filters.q)}%`;
    conditions.push(sql`unaccent(${transactions.note}) ILIKE unaccent(${pattern}) ESCAPE '\\'`);
  }
  if (filters.minAmount !== undefined) conditions.push(gte(transactions.amount, filters.minAmount));
  if (filters.maxAmount !== undefined) conditions.push(lte(transactions.amount, filters.maxAmount));

  if (filters.cursor) {
    const parsed = decodeCursor(filters.cursor);
    if (!parsed) {
      throw new AppError('VALIDATION', 'Con trỏ phân trang không hợp lệ.');
    }
    conditions.push(
      or(
        lt(transactions.occurredAt, parsed.occurredAt),
        and(eq(transactions.occurredAt, parsed.occurredAt), lt(transactions.id, parsed.id)),
      )!,
    );
  }

  const rows = await db.select(transactionFields)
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

export async function findTransaction(userId: string, id: string) {
  const [row] = await db.select(transactionFields)
    .from(transactions)
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .leftJoin(toWallets, eq(transactions.toWalletId, toWallets.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(ownedTransaction(userId, id))
    .limit(1);
  return row ?? null;
}

export async function findTransactionRefs(userId: string, id: string) {
  const [row] = await db
    .select({
      walletId: transactions.walletId,
      toWalletId: transactions.toWalletId,
      categoryId: transactions.categoryId,
      revision: transactions.revision,
    })
    .from(transactions)
    .where(ownedTransaction(userId, id))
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

async function findLastUsedCategoryIdForKind(
  userId: string,
  kind: 'expense' | 'income',
): Promise<string | null> {
  const [row] = await db
    .select({ categoryId: transactions.categoryId })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, kind),
        eq(categories.userId, userId),
        eq(categories.kind, kind),
        isNull(categories.archivedAt),
      ),
    )
    .orderBy(desc(transactions.createdAt), desc(transactions.id))
    .limit(1);
  return row?.categoryId ?? null;
}

export async function findLastUsedCategoryIds(userId: string): Promise<LastUsedCategoryIds> {
  const [expense, income] = await Promise.all([
    findLastUsedCategoryIdForKind(userId, 'expense'),
    findLastUsedCategoryIdForKind(userId, 'income'),
  ]);
  return { expense, income };
}

export async function insertTransaction(
  userId: string,
  values: TransactionValues,
): Promise<{ id: string; revision: number }> {
  const [row] = await db
    .insert(transactions)
    .values({ userId, ...values })
    .returning({ id: transactions.id, revision: transactions.revision });
  return row!;
}

export async function insertTransactionOnce(
  userId: string,
  key: string,
  fingerprint: string,
  getValues: (reader: Pick<Db, 'select'>) => Promise<TransactionValues>,
): Promise<{ id: string; created: boolean }> {
  return db.transaction(async (tx) => {
    const id = randomUUID();
    const [claim] = await tx.insert(mobileTransactionCreates)
      .values({ userId, key, fingerprint, transactionId: id })
      .onConflictDoNothing()
      .returning({ id: mobileTransactionCreates.transactionId });

    if (claim) {
      const values = await getValues(tx);
      await tx.insert(transactions).values({ userId, id, ...values });
      return { id, created: true };
    }

    const [saved] = await tx.select().from(mobileTransactionCreates).where(and(
      eq(mobileTransactionCreates.userId, userId),
      eq(mobileTransactionCreates.key, key),
    ));
    if (!saved || saved.fingerprint !== fingerprint) {
      throw new AppError('CONFLICT', 'Yêu cầu lưu này đã được dùng cho một giao dịch khác.');
    }
    return { id: saved.transactionId, created: false };
  });
}

export async function updateTransactionRow(
  userId: string,
  id: string,
  values: TransactionValues,
  revision?: number,
): Promise<number | undefined> {
  const [row] = await db
    .update(transactions)
    .set({ ...values, updatedAt: new Date(), revision: sql`${transactions.revision} + 1` })
    .where(ownedTransaction(userId, id, revision))
    .returning({ revision: transactions.revision });
  return row?.revision;
}

export async function deleteTransactionRow(userId: string, id: string, revision?: number): Promise<boolean> {
  const rows = await db
    .delete(transactions)
    .where(ownedTransaction(userId, id, revision))
    .returning({ id: transactions.id });
  return rows.length > 0;
}
