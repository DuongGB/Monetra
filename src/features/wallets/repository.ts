import { and, asc, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { transactions, wallets } from '@/db/schema';
import type { WalletDto, WalletType } from './schema';

export async function listWalletsWithBalance(
  userId: string,
  includeArchived = false,
): Promise<WalletDto[]> {
  const walletDeltas = db.$with('wallet_deltas').as(
    db
      .select({
        walletId: sql<string>`tx_deltas.wallet_id`.as('wallet_id'),
        delta: sql<string>`SUM(tx_deltas.delta)`.as('delta'),
      })
      .from(
        sql`(
          SELECT ${transactions.walletId} AS wallet_id,
            CASE
              WHEN ${transactions.type} = 'income' THEN ${transactions.amount}
              ELSE -${transactions.amount}
            END AS delta
          FROM ${transactions}
          WHERE ${transactions.userId} = ${userId}
          UNION ALL
          SELECT ${transactions.toWalletId} AS wallet_id,
            ${transactions.amount} AS delta
          FROM ${transactions}
          WHERE ${transactions.userId} = ${userId}
            AND ${transactions.type} = 'transfer'
            AND ${transactions.toWalletId} IS NOT NULL
        ) AS tx_deltas`,
      )
      .groupBy(sql`tx_deltas.wallet_id`),
  );

  const rows = await db
    .with(walletDeltas)
    .select({
      id: wallets.id,
      name: wallets.name,
      type: wallets.type,
      openingBalance: wallets.openingBalance,
      archivedAt: wallets.archivedAt,
      delta: sql<string>`COALESCE(${walletDeltas.delta}, 0)`,
    })
    .from(wallets)
    .leftJoin(walletDeltas, eq(walletDeltas.walletId, wallets.id))
    .where(
      includeArchived
        ? eq(wallets.userId, userId)
        : and(eq(wallets.userId, userId), isNull(wallets.archivedAt)),
    )
    .orderBy(
      desc(sql`${wallets.openingBalance} + COALESCE(${walletDeltas.delta}, 0)`),
      asc(wallets.createdAt),
    );

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    openingBalance: r.openingBalance,
    balance: r.openingBalance + Number(r.delta),
    archivedAt: r.archivedAt,
  }));
}

export async function findWalletById(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(wallets)
    .where(and(eq(wallets.userId, userId), eq(wallets.id, id)))
    .limit(1);
  return row ?? null;
}

export async function insertWallet(
  userId: string,
  data: { name: string; type: WalletType; openingBalance: number },
): Promise<WalletDto> {
  const [row] = await db
    .insert(wallets)
    .values({ userId, ...data })
    .returning();
  return {
    id: row!.id,
    name: row!.name,
    type: row!.type,
    openingBalance: row!.openingBalance,
    balance: row!.openingBalance,
    archivedAt: row!.archivedAt,
  };
}

export async function updateWalletRow(
  userId: string,
  id: string,
  data: Partial<{ name: string; type: WalletType; openingBalance: number; archivedAt: Date | null }>,
) {
  const [row] = await db
    .update(wallets)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(wallets.userId, userId), eq(wallets.id, id)))
    .returning();
  return row ?? null;
}

export async function getWalletTransactionDelta(
  userId: string,
  walletId: string,
): Promise<number> {
  const [row] = await db
    .select({
      delta: sql<string>`COALESCE(SUM(
        CASE
          WHEN ${transactions.type} = 'income' AND ${transactions.walletId} = ${walletId} THEN ${transactions.amount}
          WHEN ${transactions.type} = 'expense' AND ${transactions.walletId} = ${walletId} THEN -${transactions.amount}
          WHEN ${transactions.type} = 'transfer' AND ${transactions.walletId} = ${walletId} THEN -${transactions.amount}
          WHEN ${transactions.type} = 'transfer' AND ${transactions.toWalletId} = ${walletId} THEN ${transactions.amount}
          ELSE 0
        END
      ), 0)`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        or(eq(transactions.walletId, walletId), eq(transactions.toWalletId, walletId)),
      ),
    );
  return Number(row?.delta ?? 0);
}

export async function hasWalletTransactions(userId: string, walletId: string): Promise<boolean> {
  const [row] = await db
    .select({ one: sql<number>`1` })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        or(eq(transactions.walletId, walletId), eq(transactions.toWalletId, walletId)),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function countWalletTransactions(userId: string, walletId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<string>`COUNT(*)` })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        or(eq(transactions.walletId, walletId), eq(transactions.toWalletId, walletId)),
      ),
    );
  return Number(row?.count ?? 0);
}

export async function deleteWalletRow(userId: string, id: string): Promise<boolean> {
  const deleted = await db
    .delete(wallets)
    .where(and(eq(wallets.userId, userId), eq(wallets.id, id)))
    .returning({ id: wallets.id });
  return deleted.length > 0;
}
