import { redirect } from 'next/navigation';
import { z } from 'zod';
import { listCategories } from '@/features/categories/service';
import { TransactionsView } from '@/features/transactions/components/transactions-view';
import { normalizeSearchQuery, parseAmountSearchParam } from '@/features/transactions/filters';
import { transactionTypeSchema, type TransactionType } from '@/features/transactions/schema';
import { listTransactions } from '@/features/transactions/service';
import { listWalletOptions } from '@/features/wallets/service';
import { parseMonthRange } from '@/lib/date';
import { getSessionUserId } from '@/lib/session';

interface PageProps {
  searchParams: Promise<{
    month?: string | string[];
    walletId?: string | string[];
    categoryId?: string | string[];
    type?: string | string[];
    q?: string | string[];
    minAmount?: string | string[];
    maxAmount?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const uuidSchema = z.string().uuid();

export default async function TransactionsPage({ searchParams }: PageProps) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const sp = await searchParams;
  const rawMonth = firstParam(sp.month);
  const rawWalletId = firstParam(sp.walletId);
  const rawCategoryId = firstParam(sp.categoryId);
  const rawType = firstParam(sp.type);
  const q = normalizeSearchQuery(firstParam(sp.q));
  const minAmount = parseAmountSearchParam(firstParam(sp.minAmount));
  const maxAmount = parseAmountSearchParam(firstParam(sp.maxAmount));

  const monthRange = parseMonthRange(rawMonth);
  const month = monthRange?.month;
  const start = monthRange?.start;
  const end = monthRange?.end;

  const parsedWalletId = uuidSchema.safeParse(rawWalletId);
  const parsedCategoryId = uuidSchema.safeParse(rawCategoryId);
  const parsedType = transactionTypeSchema.safeParse(rawType);

  const filters: {
    month?: string;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
    q?: string;
    minAmount?: number;
    maxAmount?: number;
  } = {
    month,
    walletId: parsedWalletId.success ? parsedWalletId.data : undefined,
    categoryId: parsedCategoryId.success ? parsedCategoryId.data : undefined,
    type: parsedType.success ? parsedType.data : undefined,
    q,
    minAmount,
    maxAmount,
  };

  const [result, wallets, categories] = await Promise.all([
    listTransactions(userId, {
      start,
      end,
      walletId: filters.walletId,
      categoryId: filters.categoryId,
      type: filters.type,
      q: filters.q,
      minAmount: filters.minAmount,
      maxAmount: filters.maxAmount,
      limit: 50,
    }),
    listWalletOptions(userId, true),
    listCategories(userId, { includeArchived: true }),
  ]);

  return (
    <TransactionsView
      initialItems={result.items}
      initialCursor={result.nextCursor}
      wallets={wallets}
      categories={categories}
      filters={filters}
    />
  );
}
