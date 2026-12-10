'use client';

import {
  Archive,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { MonthInputVi } from '@/components/ui/date-input-vi';
import type { CategoryDto } from '@/features/categories/schema';
import { deleteTransactionAction, loadMoreTransactionsAction } from '@/features/transactions/actions';
import type { TransactionDto, TransactionType } from '@/features/transactions/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { formatDateVi, formatTimeVi, parseMonthRange } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { TransactionDetailDialog } from './transaction-detail-dialog';
import { TransactionFormSheet } from './transaction-form-sheet';

interface TransactionsViewProps {
  initialItems: TransactionDto[];
  initialCursor: string | null;
  wallets: WalletOptionDto[];
  categories: CategoryDto[];
  filters: {
    month?: string;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
  };
}

const FILTER_CONTROL_CLASS =
  'input-luxury min-h-11 w-full rounded-xl px-3.5 py-2 text-base sm:min-h-10 sm:text-sm';

export function TransactionsView({
  initialItems,
  initialCursor,
  wallets,
  categories,
  filters,
}: TransactionsViewProps) {
  const router = useRouter();
  const [prevInitialItems, setPrevInitialItems] = useState(initialItems);
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [viewing, setViewing] = useState<TransactionDto | null>(null);
  const [editing, setEditing] = useState<TransactionDto | null>(null);
  const [deletingTx, setDeletingTx] = useState<TransactionDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (initialItems !== prevInitialItems) {
    setPrevInitialItems(initialItems);
    setItems(initialItems);
    setCursor(initialCursor);
  }

  const hasFilters = Boolean(filters.month || filters.walletId || filters.categoryId || filters.type);
  const { activeWallets, archivedWallets } = useMemo(
    () => ({
      activeWallets: wallets.filter((w) => !w.archivedAt),
      archivedWallets: wallets.filter((w) => Boolean(w.archivedAt)),
    }),
    [wallets],
  );
  const { activeCategories, archivedCategories } = useMemo(
    () => ({
      activeCategories: categories.filter((c) => !c.archivedAt),
      archivedCategories: categories.filter((c) => Boolean(c.archivedAt)),
    }),
    [categories],
  );
  const selectedArchivedWallet = filters.walletId
    ? archivedWallets.find((w) => w.id === filters.walletId) ?? null
    : null;
  const selectedArchivedCategory = filters.categoryId
    ? archivedCategories.find((c) => c.id === filters.categoryId) ?? null
    : null;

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
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const monthRange = parseMonthRange(filters.month);
      const start = monthRange?.start.toISOString();
      const end = monthRange?.end.toISOString();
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
    } catch {
      toast.error('Không thể tải thêm giao dịch. Vui lòng thử lại.');
    } finally {
      setLoadingMore(false);
    }
  }

  async function confirmDelete() {
    if (!deletingTx || deleting) return;
    setDeleting(true);
    try {
      const res = await deleteTransactionAction(deletingTx.id, deletingTx.revision);
      if (!res.ok) {
        toast.error(res.error.message);
        if (res.error.code === 'CONFLICT' || res.error.code === 'NOT_FOUND') {
          setDeletingTx(null);
          router.refresh();
        }
        return;
      }
      setItems((prev) => prev.filter((t) => t.id !== deletingTx.id));
      toast.success('Đã xóa giao dịch.');
      setDeletingTx(null);
    } catch {
      toast.error('Không thể xóa giao dịch. Vui lòng thử lại.');
    } finally {
      setDeleting(false);
    }
  }

  const groups = useMemo(() => {
    const map = new Map<string, { items: TransactionDto[]; net: number }>();
    for (const tx of items) {
      const key = formatDateVi(new Date(tx.occurredAt));
      const entry = map.get(key) ?? { items: [], net: 0 };
      entry.items.push(tx);
      if (tx.type === 'income') entry.net += tx.amount;
      if (tx.type === 'expense') entry.net -= tx.amount;
      map.set(key, entry);
    }
    return map;
  }, [items]);

  return (
    <div className="space-y-6 lg:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
            Giao dịch
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Lịch sử thu chi và chuyển ví của bạn
          </p>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => router.push('/transactions')}
            className="btn-luxury-secondary inline-flex min-h-10 touch-manipulation items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Xóa bộ lọc
          </button>
        )}
      </header>

      <section className="card-surface grid grid-cols-1 gap-2.5 rounded-2xl border border-[var(--border)] p-3.5 sm:grid-cols-2 sm:gap-3 sm:p-4 lg:grid-cols-4">
        <MonthInputVi
          ariaLabel="Lọc theo tháng"
          value={filters.month ?? ''}
          onChange={(nextYm) => updateFilter('month', nextYm)}
        />
        <select
          aria-label="Lọc theo ví"
          value={filters.walletId ?? ''}
          onChange={(e) => updateFilter('walletId', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả ví</option>
          {archivedWallets.length > 0 ? (
            <>
              <optgroup label="Đang dùng">
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Đã lưu trữ">
                {archivedWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} (Đã lưu trữ)
                  </option>
                ))}
              </optgroup>
            </>
          ) : (
            activeWallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))
          )}
        </select>
        <select
          aria-label="Lọc theo danh mục"
          value={filters.categoryId ?? ''}
          onChange={(e) => updateFilter('categoryId', e.target.value)}
          className={FILTER_CONTROL_CLASS}
        >
          <option value="">Tất cả danh mục</option>
          {archivedCategories.length > 0 ? (
            <>
              <optgroup label="Đang dùng">
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Đã lưu trữ">
                {archivedCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Đã lưu trữ)
                  </option>
                ))}
              </optgroup>
            </>
          ) : (
            activeCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))
          )}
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

      {(selectedArchivedWallet || selectedArchivedCategory) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/90 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <Archive className="h-4 w-4 shrink-0" />
            <span>
              {selectedArchivedWallet && selectedArchivedCategory
                ? `Đang xem giao dịch của ví "${selectedArchivedWallet.name}" và danh mục "${selectedArchivedCategory.name}" (đã lưu trữ).`
                : selectedArchivedWallet
                  ? `Đang xem giao dịch của ví đã lưu trữ "${selectedArchivedWallet.name}"${selectedArchivedWallet.archivedAt ? ` (lưu trữ ngày ${formatDateVi(new Date(selectedArchivedWallet.archivedAt))})` : ''}.`
                  : `Đang xem giao dịch của danh mục đã lưu trữ "${selectedArchivedCategory!.name}"${selectedArchivedCategory!.archivedAt ? ` (lưu trữ ngày ${formatDateVi(new Date(selectedArchivedCategory!.archivedAt))})` : ''}.`}
            </span>
          </div>
          <Link
            href={selectedArchivedWallet ? '/wallets' : '/categories'}
            className="text-xs font-semibold underline-offset-4 hover:underline"
          >
            {selectedArchivedWallet ? 'Quay lại Ví' : 'Quay lại Danh mục'}
          </Link>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="Không có giao dịch nào"
          description="Thử thay đổi bộ lọc hoặc bấm + để thêm giao dịch mới."
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={() => router.push('/transactions')}
                className="btn-luxury-secondary rounded-xl px-4 py-2 text-sm font-medium"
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
              className="card-surface overflow-hidden rounded-2xl border border-[var(--border)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-subtle)]/75 px-4 py-2.5 text-xs font-semibold sm:px-5">
                <span className="text-[var(--muted)] tabular-nums">{dateLabel}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 tabular-nums ${
                    group.net > 0
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : group.net < 0
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                        : 'text-[var(--muted)]'
                  }`}
                >
                  {group.net > 0 ? '+' : ''}
                  {formatVnd(group.net)}
                </span>
              </div>
              <ul className="divide-y divide-[var(--border)]">
                {group.items.map((tx) => {
                  const amountToneClass =
                    tx.type === 'income'
                      ? 'text-[var(--income)]'
                      : tx.type === 'expense'
                        ? 'text-[var(--expense)]'
                        : 'text-[var(--text-secondary)]';
                  const formattedAmount = `${tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}${formatVnd(tx.amount)}`;

                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm transition-colors hover:bg-[var(--surface-hover)] sm:gap-3 sm:px-5 sm:py-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => setViewing(tx)}
                        className="flex min-h-12 min-w-0 flex-1 cursor-pointer touch-manipulation items-center justify-between gap-3 rounded-xl px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${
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
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-[var(--text)]">
                              {tx.type === 'transfer'
                                ? `${tx.walletName} → ${tx.toWalletName}`
                                : tx.categoryName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[var(--muted)] tabular-nums">
                              {formatTimeVi(new Date(tx.occurredAt))} · {tx.walletName}
                              {tx.note ? ` · ${tx.note}` : ''}
                            </p>
                          </div>
                        </div>

                        <span className={`shrink-0 font-semibold tabular-nums sm:hidden ${amountToneClass}`}>
                          {formattedAmount}
                        </span>
                      </button>

                      <div className="hidden shrink-0 items-center justify-end gap-1.5 sm:flex sm:gap-2">
                        <span className={`shrink-0 pr-1 font-semibold tabular-nums ${amountToneClass}`}>
                          {formattedAmount}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditing(tx)}
                          aria-label="Sửa giao dịch"
                          className="inline-flex h-8 w-8 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTx(tx)}
                          aria-label="Xóa giao dịch"
                          className="inline-flex h-8 w-8 touch-manipulation items-center justify-center rounded-xl text-rose-600/80 transition-colors hover:bg-rose-50 hover:text-rose-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-rose-400/85 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {cursor && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="btn-luxury-secondary min-h-11 rounded-xl px-6 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-60 sm:min-h-10 dark:focus-visible:ring-accent-400"
              >
                {loadingMore ? 'Đang tải...' : 'Tải thêm'}
              </button>
            </div>
          )}
        </div>
      )}

      <TransactionDetailDialog
        transaction={viewing}
        onClose={() => setViewing(null)}
        onEdit={
          viewing
            ? () => {
                const target = viewing;
                setViewing(null);
                setEditing(target);
              }
            : undefined
        }
        onDelete={
          viewing
            ? () => {
                const target = viewing;
                setViewing(null);
                setDeletingTx(target);
              }
            : undefined
        }
      />

      <TransactionFormSheet
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        onUpdated={(updated) => {
          setItems((prev) =>
            prev
              .map((t) => (t.id === updated.id ? updated : t))
              .sort((a, b) => {
                const timeDiff =
                  new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime();
                return timeDiff !== 0 ? timeDiff : b.id.localeCompare(a.id);
              }),
          );
        }}
        wallets={activeWallets}
        categories={activeCategories}
        defaultWalletId={activeWallets[0]?.id ?? null}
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
