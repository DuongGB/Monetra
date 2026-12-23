'use client';

import {
  Archive,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { MonthInputVi } from '@/components/ui/date-input-vi';
import type { CategoryDto } from '@/features/categories/schema';
import { deleteTransactionAction, loadMoreTransactionsAction } from '@/features/transactions/actions';
import { normalizeSearchQuery } from '@/features/transactions/filters';
import type { TransactionDto, TransactionType } from '@/features/transactions/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { formatDateVi, formatTimeVi, parseMonthRange } from '@/lib/date';
import { formatVnd, parseVndInput } from '@/lib/money';
import { TransactionDetailDialog } from './transaction-detail-dialog';
import { TransactionFormSheet } from './transaction-form-sheet';

interface TransactionsFilters {
  month?: string;
  walletId?: string;
  categoryId?: string;
  type?: TransactionType;
  q?: string;
  minAmount?: number;
  maxAmount?: number;
}

interface TransactionsViewProps {
  initialItems: TransactionDto[];
  initialCursor: string | null;
  wallets: WalletOptionDto[];
  categories: CategoryDto[];
  filters: TransactionsFilters;
}

const FILTER_CONTROL_CLASS =
  'input-luxury min-h-11 w-full rounded-xl px-3.5 py-2 text-base sm:min-h-10 sm:text-sm';

const SEARCH_DEBOUNCE_MS = 300;
const AMOUNT_DEBOUNCE_MS = 400;

function formatAmountInput(amount: number | undefined): string {
  if (amount === undefined) return '';
  return Math.trunc(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parseOptionalAmount(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;
  return parseVndInput(trimmed);
}

type AmountRangeResult =
  | { ok: true; minAmount: number | undefined; maxAmount: number | undefined }
  | { ok: false; error: string };

function validateAndParseAmountRange(rawMin: string, rawMax: string): AmountRangeResult {
  const minAmount = parseOptionalAmount(rawMin);
  if (minAmount === null) {
    return { ok: false, error: 'Số tiền không hợp lệ (vd: 500k, 1.5tr, 500.000)' };
  }

  const maxAmount = parseOptionalAmount(rawMax);
  if (maxAmount === null) {
    return { ok: false, error: 'Số tiền không hợp lệ (vd: 500k, 1.5tr, 500.000)' };
  }

  if (minAmount !== undefined && maxAmount !== undefined && minAmount > maxAmount) {
    return { ok: false, error: "Số tiền 'Từ' không được lớn hơn 'Đến'" };
  }

  return { ok: true, minAmount, maxAmount };
}

function serializeFilters(f: TransactionsFilters): string {
  const params = new URLSearchParams();
  if (f.month) params.set('month', f.month);
  if (f.walletId) params.set('walletId', f.walletId);
  if (f.categoryId) params.set('categoryId', f.categoryId);
  if (f.type) params.set('type', f.type);
  if (f.q) params.set('q', f.q);
  if (f.minAmount !== undefined) params.set('minAmount', String(f.minAmount));
  if (f.maxAmount !== undefined) params.set('maxAmount', String(f.maxAmount));
  return params.toString();
}

export function TransactionsView({
  initialItems,
  initialCursor,
  wallets,
  categories,
  filters,
}: TransactionsViewProps) {
  const router = useRouter();
  const [prevInitialItems, setPrevInitialItems] = useState(initialItems);
  const [prevFilters, setPrevFilters] = useState(filters);
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [searchInput, setSearchInput] = useState(filters.q ?? '');
  const [minInput, setMinInput] = useState(() => formatAmountInput(filters.minAmount));
  const [maxInput, setMaxInput] = useState(() => formatAmountInput(filters.maxAmount));
  const [amountError, setAmountError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<'search' | 'min' | 'max' | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [viewing, setViewing] = useState<TransactionDto | null>(null);
  const [editing, setEditing] = useState<TransactionDto | null>(null);
  const [deletingTx, setDeletingTx] = useState<TransactionDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtersRef = useRef(filters);
  const pendingQsRef = useRef<string | null>(null);
  const supersededQsRef = useRef<Set<string>>(new Set());
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const amountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const incomingQs = serializeFilters(filters);
    if (incomingQs === pendingQsRef.current) {
      pendingQsRef.current = null;
      supersededQsRef.current.clear();
      filtersRef.current = filters;
      return;
    }
    if (pendingQsRef.current !== null && supersededQsRef.current.has(incomingQs)) {
      supersededQsRef.current.delete(incomingQs);
      return;
    }
    pendingQsRef.current = null;
    supersededQsRef.current.clear();
    filtersRef.current = filters;
  }, [filters]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (amountTimerRef.current) clearTimeout(amountTimerRef.current);
    };
  }, []);

  if (initialItems !== prevInitialItems) {
    setPrevInitialItems(initialItems);
    setItems(initialItems);
    setCursor(initialCursor);
  }

  if (filters !== prevFilters) {
    setPrevFilters(filters);
    if (
      focusedField !== 'search' &&
      filters.q !== prevFilters.q &&
      normalizeSearchQuery(searchInput) !== filters.q
    ) {
      setSearchInput(filters.q ?? '');
    }
    if (
      focusedField !== 'min' &&
      filters.minAmount !== prevFilters.minAmount &&
      parseOptionalAmount(minInput) !== filters.minAmount
    ) {
      setMinInput(formatAmountInput(filters.minAmount));
      setAmountError(null);
    }
    if (
      focusedField !== 'max' &&
      filters.maxAmount !== prevFilters.maxAmount &&
      parseOptionalAmount(maxInput) !== filters.maxAmount
    ) {
      setMaxInput(formatAmountInput(filters.maxAmount));
      setAmountError(null);
    }
  }

  const hasFilters = Boolean(
    filters.month ||
      filters.walletId ||
      filters.categoryId ||
      filters.type ||
      filters.q ||
      filters.minAmount !== undefined ||
      filters.maxAmount !== undefined,
  );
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

  function navigateWithFilters(nextFilters: TransactionsFilters, mode: 'push' | 'replace') {
    const currentQs = serializeFilters(filtersRef.current);
    const nextQs = serializeFilters(nextFilters);
    if (nextQs === currentQs) return;
    if (pendingQsRef.current !== null && pendingQsRef.current !== nextQs) {
      supersededQsRef.current.add(pendingQsRef.current);
    }
    pendingQsRef.current = nextQs;
    filtersRef.current = nextFilters;
    const href = nextQs ? `/transactions?${nextQs}` : '/transactions';
    if (mode === 'replace') {
      router.replace(href, { scroll: false });
    } else {
      router.push(href);
    }
  }

  function updateFilter(
    key: 'month' | 'walletId' | 'categoryId' | 'type',
    value: string,
  ) {
    navigateWithFilters({ ...filtersRef.current, [key]: value || undefined }, 'push');
  }

  function clearSearchTimer() {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
  }

  function clearAmountTimer() {
    if (amountTimerRef.current) {
      clearTimeout(amountTimerRef.current);
      amountTimerRef.current = null;
    }
  }

  function commitSearch(rawValue: string) {
    clearSearchTimer();
    navigateWithFilters(
      { ...filtersRef.current, q: normalizeSearchQuery(rawValue) },
      'replace',
    );
  }

  function handleSearchChange(nextValue: string) {
    setSearchInput(nextValue);
    clearSearchTimer();
    searchTimerRef.current = setTimeout(() => {
      searchTimerRef.current = null;
      navigateWithFilters(
        { ...filtersRef.current, q: normalizeSearchQuery(nextValue) },
        'replace',
      );
    }, SEARCH_DEBOUNCE_MS);
  }

  function clearSearch() {
    setSearchInput('');
    commitSearch('');
  }

  function commitAmountRange(rawMin: string, rawMax: string) {
    clearAmountTimer();
    const parsed = validateAndParseAmountRange(rawMin, rawMax);
    if (!parsed.ok) {
      setAmountError(parsed.error);
      return;
    }
    setAmountError(null);
    navigateWithFilters(
      {
        ...filtersRef.current,
        minAmount: parsed.minAmount,
        maxAmount: parsed.maxAmount,
      },
      'replace',
    );
  }

  function scheduleAmountCommit(nextMin: string, nextMax: string) {
    clearAmountTimer();
    const preview = validateAndParseAmountRange(nextMin, nextMax);
    if (preview.ok) {
      setAmountError(null);
    }
    amountTimerRef.current = setTimeout(() => {
      amountTimerRef.current = null;
      commitAmountRange(nextMin, nextMax);
    }, AMOUNT_DEBOUNCE_MS);
  }

  function handleMinChange(nextValue: string) {
    setMinInput(nextValue);
    scheduleAmountCommit(nextValue, maxInput);
  }

  function handleMaxChange(nextValue: string) {
    setMaxInput(nextValue);
    scheduleAmountCommit(minInput, nextValue);
  }

  function clearAllFilters() {
    clearSearchTimer();
    clearAmountTimer();
    setSearchInput('');
    setMinInput('');
    setMaxInput('');
    setAmountError(null);
    if (pendingQsRef.current !== null && pendingQsRef.current !== '') {
      supersededQsRef.current.add(pendingQsRef.current);
    }
    pendingQsRef.current = '';
    filtersRef.current = {};
    router.push('/transactions');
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
        q: filters.q,
        minAmount: filters.minAmount,
        maxAmount: filters.maxAmount,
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
            onClick={clearAllFilters}
            className="btn-luxury-secondary inline-flex min-h-10 touch-manipulation items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Xóa bộ lọc
          </button>
        )}
      </header>

      <section className="card-surface space-y-2.5 rounded-2xl border border-[var(--border)] p-3.5 sm:space-y-3 sm:p-4">
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <div className="relative col-span-2">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="search"
                aria-label="Tìm theo ghi chú"
                placeholder="Tìm theo ghi chú..."
                value={searchInput}
                maxLength={255}
                onFocus={() => setFocusedField('search')}
                onBlur={() => setFocusedField((prev) => (prev === 'search' ? null : prev))}
                onChange={(e) => handleSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitSearch(searchInput);
                  }
                }}
                className={`${FILTER_CONTROL_CLASS} pl-10 ${searchInput ? 'pr-9' : ''} [&::-webkit-search-cancel-button]:hidden`}
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <input
              type="text"
              inputMode="text"
              aria-label="Số tiền từ"
              aria-invalid={Boolean(amountError)}
              placeholder="Từ (vd: 500k)"
              value={minInput}
              onFocus={() => setFocusedField('min')}
              onChange={(e) => handleMinChange(e.target.value)}
              onBlur={() => {
                setFocusedField((prev) => (prev === 'min' ? null : prev));
                commitAmountRange(minInput, maxInput);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitAmountRange(minInput, maxInput);
                }
              }}
              className={`${FILTER_CONTROL_CLASS} tabular-nums`}
            />
            <input
              type="text"
              inputMode="text"
              aria-label="Số tiền đến"
              aria-invalid={Boolean(amountError)}
              placeholder="Đến (vd: 2tr)"
              value={maxInput}
              onFocus={() => setFocusedField('max')}
              onChange={(e) => handleMaxChange(e.target.value)}
              onBlur={() => {
                setFocusedField((prev) => (prev === 'max' ? null : prev));
                commitAmountRange(minInput, maxInput);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitAmountRange(minInput, maxInput);
                }
              }}
              className={`${FILTER_CONTROL_CLASS} tabular-nums`}
            />
          </div>
          {amountError && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {amountError}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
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
        </div>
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
                onClick={clearAllFilters}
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
