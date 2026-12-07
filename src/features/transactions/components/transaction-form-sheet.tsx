'use client';

import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { CategoryDto } from '@/features/categories/schema';
import { createTransactionAction, updateTransactionAction } from '@/features/transactions/actions';
import type { TransactionDto, TransactionType } from '@/features/transactions/schema';
import type { WalletDto } from '@/features/wallets/schema';
import { formatVnd, parseVndInput } from '@/lib/money';

interface TransactionFormSheetProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (tx: TransactionDto) => void;
  wallets: WalletDto[];
  categories: CategoryDto[];
  defaultWalletId: string | null;
  editing?: TransactionDto | null;
}

function toLocalDateTimeInput(date: Date): string {
  const offsetMs = 7 * 60 * 60 * 1000;
  return new Date(date.getTime() + offsetMs).toISOString().slice(0, 16);
}

export function TransactionFormSheet(props: TransactionFormSheetProps) {
  if (!props.open) return null;

  return <TransactionFormBody key={props.editing?.id ?? 'new'} {...props} />;
}

function TransactionFormBody({
  onClose,
  onSaved,
  wallets,
  categories,
  defaultWalletId,
  editing,
}: TransactionFormSheetProps) {
  const validDefaultWalletId =
    defaultWalletId && wallets.some((w) => w.id === defaultWalletId) ? defaultWalletId : null;
  const initialWalletId = editing?.walletId ?? validDefaultWalletId ?? wallets[0]?.id ?? '';
  const initialToWalletId =
    editing?.toWalletId ?? wallets.find((w) => w.id !== initialWalletId)?.id ?? '';
  const initialType: TransactionType = editing?.type ?? 'expense';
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

  const parsedAmount = parseVndInput(amountRaw);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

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
    setErrorMsg(null);
    setFieldErrors({});
    if (!parsedAmount) {
      setErrorMsg('Số tiền không hợp lệ (ví dụ: 50k, 1.2tr, 150000).');
      return;
    }

    setPending(true);
    try {
      const occurredIso = new Date(`${occurredAt}:00+07:00`).toISOString();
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
          }
        } else {
          setErrorMsg(res.error.message);
        }
        return;
      }
      toast.success(editing ? 'Đã cập nhật giao dịch.' : 'Đã lưu giao dịch.');
      onSaved?.(res.data);
      onClose();
    } catch {
      setErrorMsg('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editing ? 'Sửa giao dịch' : 'Thêm giao dịch'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {editing ? 'Sửa giao dịch' : 'Thêm giao dịch'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div role="tablist" className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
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
              className={`rounded-lg py-2 text-sm font-medium transition ${
                type === key ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="tx-amount" className="block text-sm font-medium text-slate-700">
              Số tiền (hỗ trợ 50k, 1.2tr)
            </label>
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="Ví dụ: 50k"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-semibold focus:border-teal-600 focus:outline-none"
            />
            {parsedAmount && (
              <p className="mt-1 text-xs text-teal-700">= {formatVnd(parsedAmount)}</p>
            )}
            {fieldErrors.amount?.[0] && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {fieldErrors.amount[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-wallet" className="block text-sm font-medium text-slate-700">
                {type === 'transfer' ? 'Từ ví' : 'Ví'}
              </label>
              <select
                id="tx-wallet"
                required
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {fieldErrors.walletId[0]}
                </p>
              )}
            </div>

            {type === 'transfer' ? (
              <div>
                <label htmlFor="tx-to-wallet" className="block text-sm font-medium text-slate-700">
                  Đến ví
                </label>
                <select
                  id="tx-to-wallet"
                  required
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {fieldErrors.toWalletId[0]}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="tx-category" className="block text-sm font-medium text-slate-700">
                  {type === 'income' ? 'Nguồn thu' : 'Danh mục'}
                </label>
                <select
                  id="tx-category"
                  required
                  value={effectiveCategoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {fieldErrors.categoryId[0]}
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-sm font-medium text-slate-700">
              Thời gian
            </label>
            <input
              id="tx-date"
              type="datetime-local"
              required
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {fieldErrors.occurredAt?.[0] && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {fieldErrors.occurredAt[0]}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="tx-note" className="block text-sm font-medium text-slate-700">
              Ghi chú
            </label>
            <input
              id="tx-note"
              type="text"
              maxLength={255}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tùy chọn..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {fieldErrors.note?.[0] && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {fieldErrors.note[0]}
              </p>
            )}
          </div>

          {errorMsg && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {pending ? 'Đang lưu...' : editing ? 'Cập nhật' : 'Lưu giao dịch'}
          </button>
        </form>
      </div>
    </div>
  );
}
