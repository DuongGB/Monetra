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
      <ul className="mt-4 divide-y divide-[var(--border)]">
        {items.map((tx) => (
          <li key={tx.id} className="py-1 first:pt-0 last:pb-0">
            <button
              type="button"
              onClick={() => setViewing(tx)}
              className="flex min-h-14 w-full cursor-pointer touch-manipulation items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-[var(--surface-hover)] active:bg-[var(--surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${
                    tx.type === 'income'
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/12 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-400/15'
                      : tx.type === 'expense'
                        ? 'bg-rose-50 text-rose-700 ring-rose-600/12 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-400/15'
                        : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] ring-[var(--border)]'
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
                  <p className="truncate font-medium text-[var(--text)]">
                    {tx.type === 'transfer'
                      ? `${tx.walletName} → ${tx.toWalletName}`
                      : tx.categoryName}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[var(--muted)] tabular-nums">
                    {formatDateTimeVi(new Date(tx.occurredAt))} · {tx.walletName}
                    {tx.note ? ` · ${tx.note}` : ''}
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 font-semibold tabular-nums ${
                  tx.type === 'income'
                    ? 'text-[var(--income)]'
                    : tx.type === 'expense'
                      ? 'text-[var(--expense)]'
                      : 'text-[var(--text-secondary)]'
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
