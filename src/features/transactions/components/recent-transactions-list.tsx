'use client';

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import type { TransactionDto } from '@/features/transactions/schema';
import { formatDateTimeVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { TransactionDetailDialog } from './transaction-detail-dialog';

interface RecentTransactionsListProps {
  items: TransactionDto[];
}

export function RecentTransactionsList({ items }: RecentTransactionsListProps) {
  const [viewing, setViewing] = useState<TransactionDto | null>(null);

  return (
    <>
      <ul className="mt-4 divide-y divide-stone-100 dark:divide-stone-800/80">
        {items.map((tx) => (
          <li key={tx.id} className="py-1 first:pt-0 last:pb-0">
            <button
              type="button"
              onClick={() => setViewing(tx)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-2 text-left text-sm transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:hover:bg-stone-800/50 dark:focus-visible:ring-accent-400"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    tx.type === 'income'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                      : tx.type === 'expense'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-400'
                        : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  {tx.type === 'income' ? (
                    <ArrowDownLeft className="h-4 w-4" />
                  ) : tx.type === 'expense' ? (
                    <ArrowUpRight className="h-4 w-4" />
                  ) : (
                    <ArrowLeftRight className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900 dark:text-stone-100">
                    {tx.type === 'transfer'
                      ? `${tx.walletName} → ${tx.toWalletName}`
                      : tx.categoryName}
                  </p>
                  <p className="truncate text-xs text-stone-500 tabular-nums dark:text-stone-400">
                    {formatDateTimeVi(new Date(tx.occurredAt))} · {tx.walletName}
                    {tx.note ? ` · ${tx.note}` : ''}
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 font-semibold tabular-nums ${
                  tx.type === 'income'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : tx.type === 'expense'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-stone-700 dark:text-stone-300'
                }`}
              >
                {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                {formatVnd(tx.amount)}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <TransactionDetailDialog transaction={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
