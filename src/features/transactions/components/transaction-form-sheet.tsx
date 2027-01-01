'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { DateTimeInputVi } from '@/components/ui/date-input-vi';
import { Dialog } from '@/components/ui/dialog';
import type { CategoryDto } from '@/features/categories/schema';
import type { DefaultTransactionType } from '@/features/settings/schema';
import { createTransactionAction, updateTransactionAction } from '@/features/transactions/actions';
import { TransactionQuickNotes } from '@/features/transactions/components/transaction-quick-notes';
import { resolveDefaultCategoryId } from '@/features/transactions/defaults';
import type {
  LastUsedCategoryIds,
  TransactionDto,
  TransactionType,
} from '@/features/transactions/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { formatVnd, parseVndInput } from '@/lib/money';

interface TransactionFormSheetProps {
  open: boolean;
  onClose: () => void;
  onUpdated?: (tx: TransactionDto) => void;
  wallets: WalletOptionDto[];
  categories: CategoryDto[];
  defaultWalletId: string | null;
  defaultCategoryIds?: LastUsedCategoryIds;
  defaultTransactionType?: DefaultTransactionType;
  initialDate?: string;
  editing?: TransactionDto | null;
}

function toLocalDateTimeInput(date: Date): string {
  const offsetMs = 7 * 60 * 60 * 1000;
  return new Date(date.getTime() + offsetMs).toISOString().slice(0, 16);
}

function createRequestKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

const INPUT_CLASS =
  'input-luxury mt-1.5 min-h-11 w-full rounded-xl px-3.5 py-2.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm';

export function TransactionFormSheet(props: TransactionFormSheetProps) {
  if (!props.open) return null;

  return <TransactionFormBody key={props.editing?.id ?? 'new'} {...props} />;
}

function TransactionFormBody({
  open,
  onClose,
  onUpdated,
  wallets,
  categories,
  defaultWalletId,
  defaultCategoryIds,
  defaultTransactionType,
  initialDate,
  editing,
}: TransactionFormSheetProps) {
  const router = useRouter();
  const requestKey = useRef<string | null>(null);
  const validDefaultWalletId =
    defaultWalletId && wallets.some((w) => w.id === defaultWalletId) ? defaultWalletId : null;
  const initialWalletId = editing?.walletId ?? validDefaultWalletId ?? wallets[0]?.id ?? '';
  const initialToWalletId =
    editing?.toWalletId ?? wallets.find((w) => w.id !== initialWalletId)?.id ?? '';
  const initialType: TransactionType = editing?.type ?? defaultTransactionType ?? 'expense';
  const initialCategoryId = resolveDefaultCategoryId({
    categories,
    type: initialType,
    defaultCategoryIds,
    editing,
  });

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountRaw, setAmountRaw] = useState(() => (editing ? String(editing.amount) : ''));
  const [walletId, setWalletId] = useState(initialWalletId);
  const [toWalletId, setToWalletId] = useState(initialToWalletId);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [occurredAt, setOccurredAt] = useState(() => {
    if (editing) return toLocalDateTimeInput(new Date(editing.occurredAt));
    const now = toLocalDateTimeInput(new Date());
    return initialDate ? initialDate + now.slice(10) : now;
  });
  const [note, setNote] = useState(editing?.note ?? '');
  const [quickNotesOverrides, setQuickNotesOverrides] = useState<Record<string, string[]>>({});
  const [pending, setPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const filteredCategories = categories.filter((c) => c.kind === type && !c.archivedAt);

  const archivedWalletOption =
    editing && !wallets.some((w) => w.id === editing.walletId)
      ? { id: editing.walletId, name: `${editing.walletName} (Đã lưu trữ)` }
      : null;

  const archivedToWalletOption =
    editing?.toWalletId && !wallets.some((w) => w.id === editing.toWalletId)
      ? { id: editing.toWalletId, name: `${editing.toWalletName ?? 'Ví đích'} (Đã lưu trữ)` }
      : null;

  const archivedCategoryOption =
    editing?.categoryId &&
      type === editing.type &&
      !filteredCategories.some((c) => c.id === editing.categoryId)
      ? { id: editing.categoryId, name: `${editing.categoryName ?? 'Danh mục'} (Đã lưu trữ)` }
      : null;

  const isValidCategory =
    filteredCategories.some((c) => c.id === categoryId) ||
    (archivedCategoryOption !== null && categoryId === archivedCategoryOption.id);

  const effectiveCategoryId =
    type !== 'transfer' && !isValidCategory
      ? resolveDefaultCategoryId({
          categories,
          type,
          defaultCategoryIds,
          editing,
        })
      : categoryId;

  const selectedActiveCategory =
    type !== 'transfer'
      ? (filteredCategories.find((c) => c.id === effectiveCategoryId) ?? null)
      : null;

  const activeQuickNotes = selectedActiveCategory
    ? (quickNotesOverrides[selectedActiveCategory.id] ?? selectedActiveCategory.quickNotes)
    : [];

  const parsedAmount = parseVndInput(amountRaw);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    if (nextType !== 'transfer') {
      const nextCategories = categories.filter((c) => c.kind === nextType && !c.archivedAt);
      const isArchivedOriginal =
        Boolean(editing?.categoryId) &&
        nextType === editing?.type &&
        categoryId === editing?.categoryId;
      if (!nextCategories.some((c) => c.id === categoryId) && !isArchivedOriginal) {
        setCategoryId(
          resolveDefaultCategoryId({
            categories,
            type: nextType,
            defaultCategoryIds,
            editing,
          }),
        );
      }
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setErrorMsg(null);
    setFieldErrors({});
    if (!parsedAmount) {
      const msg = 'Số tiền không hợp lệ (ví dụ: 50k, 1.2tr, 150000).';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    if (!occurredAt) {
      const msg = 'Thời gian không hợp lệ (định dạng dd/mm/yyyy HH:mm).';
      setFieldErrors({ occurredAt: [msg] });
      toast.error(msg);
      return;
    }

    const parsedDate = new Date(`${occurredAt}:00+07:00`);
    if (Number.isNaN(parsedDate.getTime())) {
      const msg = 'Thời gian không hợp lệ (định dạng dd/mm/yyyy HH:mm).';
      setFieldErrors({ occurredAt: [msg] });
      toast.error(msg);
      return;
    }

    setPending(true);
    try {
      const occurredIso = parsedDate.toISOString();
      const payload =
        type === 'transfer'
          ? { type, amount: parsedAmount, walletId, toWalletId, occurredAt: occurredIso, note }
          : {
              type,
              amount: parsedAmount,
              walletId,
              categoryId: effectiveCategoryId,
              occurredAt: occurredIso,
              note,
            };

      const res = editing
        ? await updateTransactionAction(editing.id, payload, editing.revision)
        : await createTransactionAction(payload, (requestKey.current ??= createRequestKey()));

      if (!res.ok) {
        if (editing && (res.error.code === 'CONFLICT' || res.error.code === 'NOT_FOUND')) {
          router.refresh();
        }
        if (res.error.fieldErrors && Object.keys(res.error.fieldErrors).length > 0) {
          setFieldErrors(res.error.fieldErrors);
          if (res.error.fieldErrors._form?.[0]) {
            setErrorMsg(res.error.fieldErrors._form[0]);
            toast.error(res.error.fieldErrors._form[0]);
          }
        } else {
          setErrorMsg(res.error.message);
          toast.error(res.error.message);
        }
        return;
      }
      toast.success(editing ? 'Đã cập nhật giao dịch.' : 'Đã lưu giao dịch.');
      if (res.data) onUpdated?.(res.data);
      onClose();
    } catch {
      const msg = 'Không thể kết nối máy chủ. Vui lòng thử lại.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? 'Sửa giao dịch' : 'Thêm giao dịch'}
      size="md"
      mobileSheet
      disableClose={pending}
    >
      <div
        role="tablist"
        className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-subtle)] p-1 ring-1 ring-[var(--border)]"
      >
        {([
          ['expense', 'Chi tiêu'],
          ['income', 'Thu nhập'],
          ['transfer', 'Chuyển ví'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={type === key}
            onClick={() => handleTypeChange(key)}
            className={`min-h-10 touch-manipulation rounded-[9px] py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:min-h-9 dark:focus-visible:ring-accent-400 ${
              type === key
                ? 'bg-[var(--surface-elevated)] text-accent-900 shadow-xs ring-1 ring-[var(--border)] dark:text-accent-300'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="tx-amount" className="block text-sm font-medium text-[var(--text-secondary)]">
            Số tiền (hỗ trợ 50k, 1.2tr)
          </label>
          <div className="relative mt-1.5">
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="Ví dụ: 50k"
              className="input-luxury min-h-12 w-full rounded-xl py-2.5 pr-24 pl-4 text-lg font-semibold tabular-nums placeholder:font-normal placeholder:text-[var(--muted)]/60 sm:text-base"
            />
            <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
              {(['k', 'tr'] as const).map((suffix) => (
                <button
                  key={suffix}
                  type="button"
                  onClick={() => {
                    const cleaned = amountRaw.trim().replace(/(tr|k)$/i, '');
                    if (!cleaned) return;
                    setAmountRaw(`${cleaned}${suffix}`);
                  }}
                  aria-label={`Thêm hậu tố ${suffix}`}
                  className="inline-flex h-8 min-w-9 touch-manipulation items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] active:scale-95"
                >
                  {suffix}
                </button>
              ))}
            </div>
          </div>
          {parsedAmount && (
            <p className="mt-1.5 inline-flex items-center rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-semibold text-accent-900 tabular-nums dark:bg-accent-950/60 dark:text-accent-300">
              = {formatVnd(parsedAmount)}
            </p>
          )}
          {fieldErrors.amount?.[0] && (
            <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.amount[0]}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="tx-wallet" className="block text-sm font-medium text-[var(--text-secondary)]">
              {type === 'transfer' ? 'Từ ví' : 'Ví'}
            </label>
            <select
              id="tx-wallet"
              required
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className={INPUT_CLASS}
            >
              {walletId === '' && (
                <option value="" disabled>
                  Chưa có ví nào
                </option>
              )}
              {archivedWalletOption && (
                <option value={archivedWalletOption.id}>{archivedWalletOption.name}</option>
              )}
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            {fieldErrors.walletId?.[0] && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.walletId[0]}
              </p>
            )}
          </div>

          {type === 'transfer' ? (
            <div>
              <label htmlFor="tx-to-wallet" className="block text-sm font-medium text-[var(--text-secondary)]">
                Đến ví
              </label>
              <select
                id="tx-to-wallet"
                required
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                className={INPUT_CLASS}
              >
                {toWalletId === '' && (
                  <option value="" disabled>
                    Chọn ví đích (cần ít nhất 2 ví)
                  </option>
                )}
                {archivedToWalletOption && (
                  <option value={archivedToWalletOption.id}>{archivedToWalletOption.name}</option>
                )}
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              {fieldErrors.toWalletId?.[0] && (
                <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.toWalletId[0]}
                </p>
              )}
            </div>
          ) : (
            <div>
              <label htmlFor="tx-category" className="block text-sm font-medium text-[var(--text-secondary)]">
                {type === 'income' ? 'Nguồn thu' : 'Danh mục'}
              </label>
              <select
                id="tx-category"
                required
                value={effectiveCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={INPUT_CLASS}
              >
                {effectiveCategoryId === '' && (
                  <option value="" disabled>
                    {type === 'income' ? 'Chưa có nguồn thu' : 'Chưa có danh mục'}
                  </option>
                )}
                {archivedCategoryOption && (
                  <option value={archivedCategoryOption.id}>{archivedCategoryOption.name}</option>
                )}
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId?.[0] && (
                <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.categoryId[0]}
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="tx-date" className="block text-sm font-medium text-[var(--text-secondary)]">
            Thời gian
          </label>
          <DateTimeInputVi
            id="tx-date"
            required
            value={occurredAt}
            onChange={setOccurredAt}
            className="mt-1.5"
          />
          {fieldErrors.occurredAt?.[0] && (
            <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.occurredAt[0]}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="tx-note" className="block text-sm font-medium text-[var(--text-secondary)]">
            Ghi chú
          </label>
          <input
            id="tx-note"
            type="text"
            maxLength={255}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tùy chọn..."
            className={INPUT_CLASS}
          />
          {selectedActiveCategory && (
            <TransactionQuickNotes
              key={selectedActiveCategory.id}
              categoryId={selectedActiveCategory.id}
              quickNotes={activeQuickNotes}
              currentNote={note}
              disabled={pending}
              onApplyNote={setNote}
              onQuickNotesChange={(catId, next) =>
                setQuickNotesOverrides((prev) => ({ ...prev, [catId]: next }))
              }
            />
          )}
          {fieldErrors.note?.[0] && (
            <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.note[0]}
            </p>
          )}
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="btn-luxury-primary min-h-12 w-full touch-manipulation rounded-xl px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 sm:min-h-11 sm:py-2.5 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
        >
          {pending ? 'Đang lưu...' : editing ? 'Cập nhật' : 'Lưu giao dịch'}
        </button>
      </form>
    </Dialog>
  );
}
