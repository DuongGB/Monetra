'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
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

  async function onDelete(id: string) {
    if (!confirm('Xóa giao dịch này?')) return;
    const res = await deleteTransactionAction(id);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((t) => t.id !== id));
    toast.success('Đã xóa giao dịch.');
  }

  // Group by formatted local date dd/MM/yyyy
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
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Giao dịch</h1>
      </header>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <input
          type="month"
          aria-label="Lọc theo tháng"
          value={filters.month ?? ''}
          onChange={(e) => updateFilter('month', e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          aria-label="Lọc theo ví"
          value={filters.walletId ?? ''}
          onChange={(e) => updateFilter('walletId', e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Xóa bộ lọc
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {[...groups.entries()].map(([dateLabel, group]) => (
            <section key={dateLabel} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600">
                <span>{dateLabel}</span>
                <span>{formatVnd(group.net)}</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {group.items.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">
                        {tx.type === 'transfer'
                          ? `${tx.walletName} → ${tx.toWalletName}`
                          : tx.categoryName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {tx.walletName}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          tx.type === 'income'
                            ? 'text-green-700'
                            : tx.type === 'expense'
                              ? 'text-red-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatVnd(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditing(tx)}
                        aria-label="Sửa giao dịch"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx.id)}
                        aria-label="Xóa giao dịch"
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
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
            <div className="text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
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
          router.refresh();
        }}
        wallets={wallets}
        categories={categories}
        defaultWalletId={wallets[0]?.id ?? null}
        editing={editing}
      />
    </div>
  );
}
