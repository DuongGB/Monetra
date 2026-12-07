'use client';

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { AlertDialog } from '@/components/ui/alert-dialog';
import type { CategoryDto } from '@/features/categories/schema';
import { deleteTransactionAction, loadMoreTransactionsAction } from '@/features/transactions/actions';
import type { TransactionDto, TransactionType } from '@/features/transactions/schema';
import type { WalletDto } from '@/features/wallets/schema';
import { formatDateVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { TransactionFormSheet } from './transaction-form-sheet';

interface TransactionsViewProps {
  initialItems: TransactionDto[];
  initialCursor: string | null;
  wallets: WalletDto[];
  categories: CategoryDto[];
  filters: {
    month?: string;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
  };
}

const FILTER_CONTROL_CLASS =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 transition-colors focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:focus:border-emerald-400';

export function TransactionsView({
  initialItems,
  initialCursor,
  wallets,
  categories,
  filters,
}: TransactionsViewProps) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [editing, setEditing] = useState<TransactionDto | null>(null);
  const [deletingTx, setDeletingTx] = useState<TransactionDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const hasFilters = Boolean(filters.month || filters.walletId || filters.categoryId || filters.type);

  function updateFilter(key: string, value: string) {
    const params = new URLSearchParams();
    const next = { ...filters, [key]: value || undefined };
    if (next.month) params.set('month', next.month);
    if (next.walletId) params.set('walletId', next.walletId);
    if (next.categoryId) params.set('categoryId', next.categoryId);
    if (next.type) params.set('type', next.type);
    const qs = params.toString();
    router.push(qs ? `/transactions?${qs}` : '/transactions');
  }

  async function onLoadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      let start: string | undefined;
      let end: string | undefined;
      if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
        const [y, m] = filters.month.split('-').map(Number);
        if (m! >= 1 && m! <= 12) {
          const startDate = new Date(Date.UTC(y!, m! - 1, 1) - 7 * 3600_000);
          const endDate = new Date(Date.UTC(y!, m!, 1) - 7 * 3600_000);
          start = startDate.toISOString();
          end = endDate.toISOString();
        }
      }
      const res = await loadMoreTransactionsAction({
        start,
        end,
        walletId: filters.walletId,
        categoryId: filters.categoryId,
        type: filters.type,
        cursor,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setItems((prev) => [...prev, ...res.data.items]);
      setCursor(res.data.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  async function confirmDelete() {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      const res = await deleteTransactionAction(deletingTx.id);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setItems((prev) => prev.filter((t) => t.id !== deletingTx.id));
      toast.success('Đã xóa giao dịch.');
      setDeletingTx(null);
    } finally {
      setDeleting(false);
    }
  }

  const groups = new Map<string, { items: TransactionDto[]; net: number }>();
  for (const tx of items) {
    const key = formatDateVi(new Date(tx.occurredAt));
    const entry = groups.get(key) ?? { items: [], net: 0 };
    entry.items.push(tx);
    if (tx.type === 'income') entry.net += tx.amount;
    if (tx.type === 'expense') entry.net -= tx.amount;
    groups.set(key, entry);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
            Giao dịch
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Lịch sử thu chi và chuyển ví của bạn
          </p>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => router.push('/transactions')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Xóa bộ lọc
          </button>
        )}
      </header>

      <section className="card-surface grid gap-3 rounded-2xl border border-stone-200/80 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-stone-800/90 dark:bg-stone-900">
        <input
          type="month"
          aria-label="Lọc theo tháng"
          value={filters.month ?? ''}
          onChange={(e) => updateFilter('month', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        />
        <select
          aria-label="Lọc theo ví"
          value={filters.walletId ?? ''}
          onChange={(e) => updateFilter('walletId', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc theo danh mục"
          value={filters.categoryId ?? ''}
          onChange={(e) => updateFilter('categoryId', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc theo loại"
          value={filters.type ?? ''}
          onChange={(e) => updateFilter('type', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả loại</option>
          <option value="expense">Chi tiêu</option>
          <option value="income">Thu nhập</option>
          <option value="transfer">Chuyển ví</option>
        </select>
      </section>

      {items.length === 0 ? (
        <EmptyState
          title="Không có giao dịch nào"
          description="Thử thay đổi bộ lọc hoặc bấm + để thêm giao dịch mới."
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={() => router.push('/transactions')}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
              >
                Xóa bộ lọc
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {[...groups.entries()].map(([dateLabel, group]) => (
            <section
              key={dateLabel}
              className="card-surface overflow-hidden rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800/90 dark:bg-stone-900"
            >
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/80 px-4 py-2.5 text-xs font-semibold text-stone-600 dark:border-stone-800 dark:bg-stone-800/50 dark:text-stone-400">
                <span className="tabular-nums">{dateLabel}</span>
                <span
                  className={`tabular-nums ${
                    group.net > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : group.net < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {group.net > 0 ? '+' : ''}
                  {formatVnd(group.net)}
                </span>
              </div>
              <ul className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {group.items.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-800/40"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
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
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-stone-900 dark:text-stone-100">
                          {tx.type === 'transfer'
                            ? `${tx.walletName} → ${tx.toWalletName}`
                            : tx.categoryName}
                        </p>
                        <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                          {tx.walletName}
                          {tx.note ? ` · ${tx.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                      <span
                        className={`font-semibold tabular-nums ${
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
                      <button
                        type="button"
                        onClick={() => setEditing(tx)}
                        aria-label="Sửa giao dịch"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTx(tx)}
                        aria-label="Xóa giao dịch"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-rose-400 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {cursor && (
            <div className="pt-1 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                {loadingMore ? 'Đang tải...' : 'Tải thêm'}
              </button>
            </div>
          )}
        </div>
      )}

      <TransactionFormSheet
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        onSaved={(updated) => {
          setItems((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        }}
        wallets={wallets}
        categories={categories}
        defaultWalletId={wallets[0]?.id ?? null}
        editing={editing}
      />

      <AlertDialog
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={confirmDelete}
        title="Xóa giao dịch này?"
        description={
          deletingTx
            ? `Giao dịch ${formatVnd(deletingTx.amount)} sẽ bị xóa vĩnh viễn và số dư ví sẽ được tính lại.`
            : ''
        }
        confirmLabel="Xóa giao dịch"
        cancelLabel="Hủy"
        variant="danger"
        pending={deleting}
      />
    </div>
  );
}
