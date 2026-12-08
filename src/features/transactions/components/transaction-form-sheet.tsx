'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { DateTimeInputVi } from '@/components/ui/date-input-vi';
import { Dialog } from '@/components/ui/dialog';
import type { CategoryDto } from '@/features/categories/schema';
import type { DefaultTransactionType } from '@/features/settings/schema';
import { createTransactionAction, updateTransactionAction } from '@/features/transactions/actions';
import { TransactionQuickNotes } from '@/features/transactions/components/transaction-quick-notes';
import type { TransactionDto, TransactionType } from '@/features/transactions/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { formatVnd, parseVndInput } from '@/lib/money';

interface TransactionFormSheetProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (tx: TransactionDto) => void;
  wallets: WalletOptionDto[];
  categories: CategoryDto[];
  defaultWalletId: string | null;
  defaultTransactionType?: DefaultTransactionType;
  editing?: TransactionDto | null;
}

function toLocalDateTimeInput(date: Date): string {
  const offsetMs = 7 * 60 * 60 * 1000;
  return new Date(date.getTime() + offsetMs).toISOString().slice(0, 16);
}

const INPUT_CLASS =
  'mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:min-h-0 sm:py-2 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-accent-400';

export function TransactionFormSheet(props: TransactionFormSheetProps) {
  if (!props.open) return null;

  return <TransactionFormBody key={props.editing?.id ?? 'new'} {...props} />;
}

function TransactionFormBody({
  open,
  onClose,
  onSaved,
  wallets,
  categories,
  defaultWalletId,
  defaultTransactionType,
  editing,
}: TransactionFormSheetProps) {
  const validDefaultWalletId =
    defaultWalletId && wallets.some((w) => w.id === defaultWalletId) ? defaultWalletId : null;
  const initialWalletId = editing?.walletId ?? validDefaultWalletId ?? wallets[0]?.id ?? '';
  const initialToWalletId =
    editing?.toWalletId ?? wallets.find((w) => w.id !== initialWalletId)?.id ?? '';
  const initialType: TransactionType = editing?.type ?? defaultTransactionType ?? 'expense';
  const initialCategoryId =
    editing?.categoryId ?? categories.find((c) => c.kind === initialType)?.id ?? '';

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountRaw, setAmountRaw] = useState(() => (editing ? String(editing.amount) : ''));
  const [walletId, setWalletId] = useState(initialWalletId);
  const [toWalletId, setToWalletId] = useState(initialToWalletId);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [occurredAt, setOccurredAt] = useState(() =>
    toLocalDateTimeInput(editing ? new Date(editing.occurredAt) : new Date()),
  );
  const [note, setNote] = useState(editing?.note ?? '');
  const [quickNotesOverrides, setQuickNotesOverrides] = useState<Record<string, string[]>>({});
  const [pending, setPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const filteredCategories = categories.filter((c) => c.kind === type);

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
      ? (archivedCategoryOption?.id ?? filteredCategories[0]?.id ?? '')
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
      const nextCategories = categories.filter((c) => c.kind === nextType);
      const isArchivedOriginal =
        Boolean(editing?.categoryId) &&
        nextType === editing?.type &&
        categoryId === editing?.categoryId;
      if (!nextCategories.some((c) => c.id === categoryId) && !isArchivedOriginal) {
        if (editing?.categoryId && nextType === editing.type) {
          setCategoryId(editing.categoryId);
        } else {
          setCategoryId(nextCategories[0]?.id ?? '');
        }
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
        ? await updateTransactionAction(editing.id, payload)
        : await createTransactionAction(payload);

      if (!res.ok) {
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
      onSaved?.(res.data);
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
        className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800/80"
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
            className={`touch-manipulation rounded-lg py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:py-2 dark:focus-visible:ring-accent-400 ${type === key
                ? 'bg-white text-accent-800 shadow-xs dark:bg-stone-900 dark:text-accent-400'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="tx-amount"
            className="block text-sm font-medium text-stone-700 dark:text-stone-300"
          >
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
              className={`${INPUT_CLASS} mt-0 pr-24 text-base font-semibold tabular-nums`}
            />
            <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-1">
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
                  className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 active:scale-95 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                >
                  {suffix}
                </button>
              ))}
            </div>
          </div>
          {parsedAmount && (
            <p className="mt-1.5 text-xs font-medium text-accent-800 tabular-nums dark:text-accent-400">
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
            <label
              htmlFor="tx-wallet"
              className="block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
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
              <label
                htmlFor="tx-to-wallet"
                className="block text-sm font-medium text-stone-700 dark:text-stone-300"
              >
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
              <label
                htmlFor="tx-category"
                className="block text-sm font-medium text-stone-700 dark:text-stone-300"
              >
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
          <label
            htmlFor="tx-date"
            className="block text-sm font-medium text-stone-700 dark:text-stone-300"
          >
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
          <label
            htmlFor="tx-note"
            className="block text-sm font-medium text-stone-700 dark:text-stone-300"
          >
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
          className="min-h-11 w-full touch-manipulation rounded-xl bg-accent-900 px-4 py-3 text-sm font-semibold text-white shadow-xs transition-all hover:bg-accent-950 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 sm:min-h-0 sm:py-2.5 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
        >
          {pending ? 'Đang lưu...' : editing ? 'Cập nhật' : 'Lưu giao dịch'}
        </button>
      </form>
    </Dialog>
  );
}
