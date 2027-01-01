'use client';

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { loadMoreTransactionsAction } from '@/features/transactions/actions';
import { TransactionDetailDialog } from '@/features/transactions/components/transaction-detail-dialog';
import type { TransactionDto } from '@/features/transactions/schema';
import { formatYmdVi, formatTimeVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import type { CalendarProps } from './calendar-view';

export function CalendarDay({ date, data: { month, transactions, query } }: CalendarProps) {
  const day = month.days[Number(date.slice(-2)) - 1]!;
  const [viewing, setViewing] = useState<TransactionDto | null>(null);
  const [page, setPage] = useState({ source: transactions, ...transactions, loading: false });
  if (page.source !== transactions)
    setPage({ source: transactions, ...transactions, loading: false });

  async function more() {
    if (!page.nextCursor || page.loading) return;
    setPage({ ...page, loading: true });
    try {
      const result = await loadMoreTransactionsAction({ ...query, cursor: page.nextCursor });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setPage((p) =>
        p.source !== transactions
          ? p
          : { ...p, items: [...p.items, ...result.data.items], nextCursor: result.data.nextCursor },
      );
    } catch {
      toast.error('Không thể tải thêm giao dịch. Vui lòng thử lại.');
    } finally {
      setPage((p) => (p.source === transactions ? { ...p, loading: false } : p));
    }
  }
  return (
    <section aria-label="Giao dịch trong ngày" className="card-surface rounded-3xl p-4 sm:p-5">
      <h2 className="font-editorial text-xl font-medium">Ngày {formatYmdVi(date)}</h2>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold tabular-nums">
        <span className="text-[var(--expense)]">Chi {formatVnd(day.expense)}</span>
        <span className="text-[var(--income)]">Thu {formatVnd(day.income)}</span>
      </div>
      <div className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)]">
        {!page.items.length && (
          <p className="py-6 text-center text-sm text-[var(--muted)]">
            Chưa có giao dịch trong ngày
          </p>
        )}
        {page.items.map((tx) => {
          const transfer = tx.type === 'transfer';
          const income = tx.type === 'income';
          const Icon = transfer ? ArrowLeftRight : income ? ArrowDownLeft : ArrowUpRight;
          const color = transfer
            ? 'text-[var(--text-secondary)]'
            : income
              ? 'text-[var(--income)]'
              : 'text-[var(--expense)]';
          const title = transfer ? 'Chuyển ví' : tx.categoryName;
          return (
            <button
              key={tx.id}
              onClick={() => setViewing(tx)}
              className="flex w-full flex-wrap items-center gap-2 py-3 text-left text-sm hover:bg-[var(--surface-hover)]"
            >
              <Icon size={18} className={color} />
              <span className="min-w-20 flex-1 break-words">
                <b className="block">{tx.note || title}</b>
                <span className="text-xs text-[var(--muted)]">
                  {formatTimeVi(new Date(tx.occurredAt))} · {tx.note ? title + ' · ' : ''}
                  {tx.walletName}
                  {transfer ? ' → ' + tx.toWalletName : ''}
                </span>
              </span>
              <span className={'ml-auto font-semibold tabular-nums ' + color}>
                {transfer ? '' : income ? '+' : '−'}
                {formatVnd(tx.amount)}
              </span>
            </button>
          );
        })}
      </div>
      {page.nextCursor && (
        <button
          onClick={more}
          disabled={page.loading}
          className="btn-luxury-secondary w-full rounded-xl p-2 text-sm"
        >
          {page.loading ? 'Đang tải…' : 'Tải thêm'}
        </button>
      )}
      <TransactionDetailDialog transaction={viewing} onClose={() => setViewing(null)} />
    </section>
  );
}
