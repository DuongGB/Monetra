import { TZDate } from '@date-fns/tz';
import { addMonths } from 'date-fns';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { listCategories } from '@/features/categories/service';
import { TransactionsView } from '@/features/transactions/components/transactions-view';
import { transactionTypeSchema, type TransactionType } from '@/features/transactions/schema';
import { listTransactions } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { APP_TIMEZONE } from '@/lib/date';
import { getSessionUserId } from '@/lib/session';

interface PageProps {
  searchParams: Promise<{
    month?: string | string[];
    walletId?: string | string[];
    categoryId?: string | string[];
    type?: string | string[];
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

  let month: string | undefined;
  let start: Date | undefined;
  let end: Date | undefined;
  if (rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)) {
    const [y, m] = rawMonth.split('-').map(Number);
    if (m! >= 1 && m! <= 12) {
      month = rawMonth;
      const startTz = new TZDate(y!, m! - 1, 1, 0, 0, 0, 0, APP_TIMEZONE);
      start = new Date(startTz.getTime());
      end = new Date(addMonths(startTz, 1).getTime());
    }
  }

  const parsedWalletId = uuidSchema.safeParse(rawWalletId);
  const parsedCategoryId = uuidSchema.safeParse(rawCategoryId);
  const parsedType = transactionTypeSchema.safeParse(rawType);

  const filters: {
    month?: string;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
  } = {
    month,
    walletId: parsedWalletId.success ? parsedWalletId.data : undefined,
    categoryId: parsedCategoryId.success ? parsedCategoryId.data : undefined,
    type: parsedType.success ? parsedType.data : undefined,
  };

  const [result, wallets, categories] = await Promise.all([
    listTransactions(userId, {
      start,
      end,
      walletId: filters.walletId,
      categoryId: filters.categoryId,
      type: filters.type,
      limit: 50,
    }),
    listWallets(userId, true),
    listCategories(userId, { includeArchived: true }),
  ]);

  const itemsSignature = result.items
    .map(
      (t) =>
        `${t.id}:${t.type}:${t.amount}:${t.walletId}:${t.toWalletId ?? ''}:${t.categoryId ?? ''}:${t.occurredAt.toISOString()}:${t.note ?? ''}`,
    )
    .join('|');

  return (
    <TransactionsView
      key={`${JSON.stringify(filters)}::${itemsSignature}::${result.nextCursor ?? ''}`}
      initialItems={result.items}
      initialCursor={result.nextCursor}
      wallets={wallets}
      categories={categories}
      filters={filters}
    />
  );
}
