'use client';

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { TransactionFormSheet } from '@/features/transactions/components/transaction-form-sheet';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  deleteTransactionAction,
  loadMoreTransactionsAction,
} from '@/features/transactions/actions';
import { TransactionDetailDialog } from '@/features/transactions/components/transaction-detail-dialog';
import type { TransactionDto } from '@/features/transactions/schema';
import { formatYmdVi, formatTimeVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import type { CalendarProps } from './calendar-view';

export function CalendarDay({
  date,
  wallets,
  categories,
  data: { month, transactions, query },
}: CalendarProps) {
  const router = useRouter();
  const [form, setForm] = useState<TransactionDto | 'new' | null>(null);
  const [removing, setRemoving] = useState<TransactionDto | null>(null);
  const [pending, setPending] = useState(false);
  const activeCategories = categories.filter((c) => !c.archivedAt);
  const category = activeCategories.find((c) => c.id === query.categoryId);
  const day = month.days[Number(date.slice(-2)) - 1]!;
  const [viewing, setViewing] = useState<TransactionDto | null>(null);
  const [page, setPage] = useState({ source: transactions, ...transactions, loading: false });
  if (page.source !== transactions)
    setPage({ source: transactions, ...transactions, loading: false });

  async function confirmDelete() {
    if (!removing || pending) return;
    setPending(true);
    try {
      const res = await deleteTransactionAction(removing.id, removing.revision);
      if (!res.ok) {
        toast.error(res.error.message);
        if (res.error.code === 'CONFLICT' || res.error.code === 'NOT_FOUND') {
          setRemoving(null);
          router.refresh();
        }
        return;
      }
      setRemoving(null);
      toast.success('Đã xóa giao dịch.');
    } catch {
      toast.error('Không thể xóa giao dịch. Vui lòng thử lại.');
    } finally {
      setPending(false);
    }
  }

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
      <header className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="font-editorial text-xl font-medium">Ngày {formatYmdVi(date)}</h2>
        <button
          className="btn-luxury-primary inline-flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm"
          onClick={() => setForm('new')}
        >
          <Plus size={16} aria-hidden />
          Thêm
        </button>
      </header>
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
      <TransactionDetailDialog
        transaction={viewing}
        onClose={() => setViewing(null)}
        onEdit={() => {
          setForm(viewing);
          setViewing(null);
        }}
        onDelete={() => {
          setRemoving(viewing);
          setViewing(null);
        }}
      />
      <TransactionFormSheet
        open={!!form}
        onClose={() => setForm(null)}
        wallets={wallets.filter((w) => !w.archivedAt)}
        categories={activeCategories}
        initialDate={date}
        editing={form === 'new' ? null : form}
        defaultWalletId={query.walletId ?? null}
        defaultTransactionType={category?.kind}
        defaultCategoryIds={{
          income: category?.kind === 'income' ? category.id : null,
          expense: category?.kind === 'expense' ? category.id : null,
        }}
      />
      <AlertDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={confirmDelete}
        title="Xóa giao dịch này?"
        description={
          removing
            ? 'Giao dịch ' +
              formatVnd(removing.amount) +
              ' sẽ bị xóa vĩnh viễn và số dư ví sẽ được tính lại.'
            : ''
        }
        confirmLabel="Xóa giao dịch"
        cancelLabel="Hủy"
        variant="danger"
        pending={pending}
      />
    </section>
  );
}
