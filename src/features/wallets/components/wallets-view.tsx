'use client';

import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Banknote,
  ChevronDown,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { BalanceAmount, PrivacyToggleButton } from '@/components/balance-amount';
import { EmptyState } from '@/components/empty-state';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { Dialog } from '@/components/ui/dialog';
import {
  archiveWalletAction,
  createWalletAction,
  deleteWalletAction,
  unarchiveWalletAction,
  updateWalletAction,
} from '@/features/wallets/actions';
import type { WalletDto, WalletType } from '@/features/wallets/schema';
import { formatDateVi } from '@/lib/date';

const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Tiền mặt',
  bank: 'Ngân hàng',
  ewallet: 'Ví điện tử',
  credit_card: 'Thẻ tín dụng',
};

const WALLET_TYPE_ICONS: Record<WalletType, typeof Banknote> = {
  cash: Banknote,
  bank: Landmark,
  ewallet: Smartphone,
  credit_card: CreditCard,
};

const INPUT_CLASS =
  'mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:min-h-0 sm:py-2 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-accent-400';

type ConfirmState = { mode: 'archive' | 'delete'; wallet: WalletDto } | null;

export function WalletsView({ wallets }: { wallets: WalletDto[] }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WalletDto | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [confirmPending, setConfirmPending] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const activeWallets = wallets.filter((w) => !w.archivedAt);
  const archivedWallets = wallets.filter((w) => Boolean(w.archivedAt));
  const totalBalance = activeWallets.reduce((sum, w) => sum + w.balance, 0);

  function openCreate() {
    setEditing(null);
    setName('');
    setType('bank');
    setOpeningBalance('0');
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(w: WalletDto) {
    setEditing(w);
    setName(w.name);
    setType(w.type);
    setOpeningBalance(String(w.openingBalance));
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setFieldErrors({});
    setFormError(null);

    const parsed = Number(openingBalance.trim());
    if (!Number.isInteger(parsed)) {
      const msg = 'Số dư ban đầu phải là số nguyên (VND).';
      setFieldErrors({ openingBalance: [msg] });
      toast.error(msg);
      return;
    }

    setPending(true);
    try {
      const payload = {
        name,
        type,
        openingBalance: parsed,
      };
      const res = editing
        ? await updateWalletAction(editing.id, payload)
        : await createWalletAction(payload);
      if (!res.ok) {
        if (res.error.fieldErrors && Object.keys(res.error.fieldErrors).length > 0) {
          setFieldErrors(res.error.fieldErrors);
          if (res.error.fieldErrors._form?.[0]) {
            setFormError(res.error.fieldErrors._form[0]);
            toast.error(res.error.fieldErrors._form[0]);
          }
        } else {
          setFormError(res.error.message);
          toast.error(res.error.message);
        }
        return;
      }
      toast.success(editing ? 'Đã cập nhật ví.' : 'Đã thêm ví mới.');
      setModalOpen(false);
    } catch {
      const msg = 'Không thể kết nối máy chủ. Vui lòng thử lại.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  }

  async function handleConfirmAction() {
    if (!confirmState || confirmPending) return;
    setConfirmPending(true);
    try {
      if (confirmState.mode === 'archive') {
        const res = await archiveWalletAction(confirmState.wallet.id);
        if (!res.ok) toast.error(res.error.message);
        else {
          toast.success('Đã lưu trữ ví.');
          setConfirmState(null);
        }
      } else {
        const res = await deleteWalletAction(confirmState.wallet.id);
        if (!res.ok) toast.error(res.error.message);
        else {
          toast.success('Đã xóa ví.');
          setConfirmState(null);
        }
      }
    } catch {
      toast.error('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setConfirmPending(false);
    }
  }

  async function handleRestore(wallet: WalletDto) {
    if (restoringId) return;
    setRestoringId(wallet.id);
    try {
      const res = await unarchiveWalletAction(wallet.id);
      if (!res.ok) toast.error(res.error.message);
      else toast.success('Đã khôi phục ví.');
    } catch {
      toast.error('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
            Ví & tài khoản
          </h1>
          <p className="mt-1 hidden text-sm text-stone-500 md:block dark:text-stone-400">
            Theo dõi số dư tiền mặt, ngân hàng và ví điện tử
          </p>
          <Link
            href="/categories"
            className="mt-1 inline-block text-sm font-medium text-accent-800 hover:underline md:hidden dark:text-accent-400"
          >
            Quản lý danh mục & nguồn thu →
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <PrivacyToggleButton variant="icon" />
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-accent-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-accent-950 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
          >
            <Plus className="h-4 w-4" />
            Thêm ví
          </button>
        </div>
      </header>

      {activeWallets.length > 0 && (
        <section className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white px-5 py-4 dark:border-stone-800/90 dark:bg-stone-900">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Tổng số dư · {activeWallets.length} ví đang dùng
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums dark:text-stone-50">
              <BalanceAmount amount={totalBalance} />
            </p>
          </div>
        </section>
      )}

      {activeWallets.length === 0 ? (
        <EmptyState
          title="Chưa có ví nào"
          description="Tạo ví tiền mặt, ngân hàng hoặc ví điện tử để theo dõi số dư."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {activeWallets.map((w) => {
            const Icon = WALLET_TYPE_ICONS[w.type];
            return (
              <div
                key={w.id}
                className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-5 transition-all hover:border-accent-800/30 dark:border-stone-800/90 dark:bg-stone-900 dark:hover:border-accent-500/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 dark:bg-accent-950/70 dark:text-accent-400">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <span className="inline-block rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                        {WALLET_TYPE_LABELS[w.type]}
                      </span>
                      <h2 className="mt-1.5 text-lg font-semibold text-stone-900 dark:text-stone-50">
                        {w.name}
                      </h2>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(w)}
                      aria-label={`Sửa ${w.name}`}
                      className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmState({ mode: 'archive', wallet: w })}
                      aria-label={`Lưu trữ ${w.name}`}
                      className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmState({ mode: 'delete', wallet: w })}
                      aria-label={`Xóa ${w.name}`}
                      className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-4 text-2xl font-bold tracking-tight text-stone-900 tabular-nums dark:text-stone-50">
                  <BalanceAmount amount={w.balance} />
                </p>
                <p className="mt-1 text-xs text-stone-500 tabular-nums dark:text-stone-400">
                  Số dư đầu: <BalanceAmount amount={w.openingBalance} />
                </p>
              </div>
            );
          })}
        </div>
      )}

      {archivedWallets.length > 0 && (
        <section className="space-y-3 border-t border-stone-200/80 pt-5 dark:border-stone-800/80">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            aria-expanded={showArchived}
            className="inline-flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
          >
            <Archive className="h-4 w-4" />
            <span>Đã lưu trữ ({archivedWallets.length})</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${showArchived ? 'rotate-180' : ''}`}
            />
          </button>

          {showArchived && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {archivedWallets.map((w) => {
                const Icon = WALLET_TYPE_ICONS[w.type];
                const isRestoring = restoringId === w.id;
                return (
                  <div
                    key={w.id}
                    className="min-w-0 rounded-2xl border border-dashed border-stone-300/90 bg-stone-50/80 p-5 opacity-85 transition-opacity hover:opacity-100 dark:border-stone-700/80 dark:bg-stone-900/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-200/70 text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-block rounded-full bg-stone-200/80 px-2.5 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                              {WALLET_TYPE_LABELS[w.type]}
                            </span>
                            <span className="inline-block rounded-full bg-amber-100/80 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              Đã lưu trữ
                            </span>
                          </div>
                          <h2 className="mt-1.5 text-lg font-semibold text-stone-700 dark:text-stone-200">
                            {w.name}
                          </h2>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleRestore(w)}
                          disabled={isRestoring}
                          aria-label={`Khôi phục ${w.name}`}
                          title="Khôi phục ví"
                          className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-accent-700 transition-colors hover:bg-accent-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-accent-400 dark:hover:bg-accent-950/60 dark:focus-visible:ring-accent-400"
                        >
                          <ArchiveRestore className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmState({ mode: 'delete', wallet: w })}
                          disabled={isRestoring}
                          aria-label={`Xóa ${w.name}`}
                          title="Xóa vĩnh viễn"
                          className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-4 text-2xl font-bold tracking-tight text-stone-700 tabular-nums dark:text-stone-200">
                      <BalanceAmount amount={w.balance} />
                    </p>
                    <p className="mt-1 text-xs text-stone-500 tabular-nums dark:text-stone-400">
                      Số dư đầu: <BalanceAmount amount={w.openingBalance} />
                      {w.archivedAt ? ` · Lưu trữ ngày ${formatDateVi(new Date(w.archivedAt))}` : ''}
                    </p>
                    <div className="mt-3 border-t border-stone-200/70 pt-3 dark:border-stone-800/80">
                      <Link
                        href={`/transactions?walletId=${w.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-accent-800 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:text-accent-400 dark:focus-visible:ring-accent-400"
                      >
                        <span>Xem lịch sử giao dịch</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Sửa ví' : 'Thêm ví mới'}
        mobileSheet
        disableClose={pending}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="w-name"
              className="block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Tên ví
            </label>
            <input
              id="w-name"
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Vietcombank"
            />
            {fieldErrors.name?.[0] && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.name[0]}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="w-type"
              className="block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Loại ví
            </label>
            <select
              id="w-type"
              value={type}
              onChange={(e) => setType(e.target.value as WalletType)}
              className={INPUT_CLASS}
            >
              {Object.entries(WALLET_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            {fieldErrors.type?.[0] && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.type[0]}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="w-opening"
              className="block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Số dư ban đầu (VND)
            </label>
            <input
              id="w-opening"
              type="number"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
            {fieldErrors.openingBalance?.[0] && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.openingBalance[0]}
              </p>
            )}
          </div>
          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
            >
              {formError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2.5 pt-2 sm:flex sm:justify-end sm:gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={pending}
              className="min-h-11 touch-manipulation rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-all hover:bg-stone-50 active:scale-[0.98] sm:min-h-0 sm:py-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 touch-manipulation rounded-xl bg-accent-900 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-accent-950 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 sm:min-h-0 sm:py-2 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
            >
              {pending ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        </form>
      </Dialog>

      <AlertDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirmAction}
        title={
          confirmState?.mode === 'archive'
            ? `Lưu trữ ví "${confirmState.wallet.name}"?`
            : `Xóa vĩnh viễn ví "${confirmState?.wallet.name ?? ''}"?`
        }
        description={
          confirmState?.mode === 'archive'
            ? 'Ví sẽ được ẩn khỏi danh sách chính nhưng toàn bộ lịch sử giao dịch vẫn được giữ nguyên.'
            : 'Hành động này không thể hoàn tác. Chỉ có thể xóa ví chưa phát sinh giao dịch.'
        }
        confirmLabel={confirmState?.mode === 'archive' ? 'Lưu trữ' : 'Xóa ví'}
        cancelLabel="Hủy"
        variant={confirmState?.mode === 'archive' ? 'warning' : 'danger'}
        pending={confirmPending}
      />
    </div>
  );
}
