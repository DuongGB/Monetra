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
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { BalanceAmount, PrivacyToggleButton } from '@/components/balance-amount';
import { EmptyState } from '@/components/empty-state';
import { HeroDecoration } from '@/components/hero-decoration';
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
import type { HolidaySeason } from '@/lib/holiday-season';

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

const WALLET_TYPE_ACCENT: Record<
  WalletType,
  { bar: string; iconBox: string }
> = {
  cash: {
    bar: 'bg-emerald-700/70 dark:bg-emerald-400/65',
    iconBox:
      'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/20',
  },
  bank: {
    bar: 'bg-accent-800/80 dark:bg-accent-400/75',
    iconBox:
      'bg-accent-50 text-accent-800 ring-1 ring-accent-600/15 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-400/20',
  },
  ewallet: {
    bar: 'bg-amber-600/75 dark:bg-amber-400/70',
    iconBox:
      'bg-amber-50 text-amber-800 ring-1 ring-amber-600/15 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-400/20',
  },
  credit_card: {
    bar: 'bg-stone-700/75 dark:bg-stone-400/70',
    iconBox:
      'bg-[var(--surface-subtle)] text-[var(--text)] ring-1 ring-[var(--border-strong)]',
  },
};

const INPUT_CLASS =
  'input-luxury mt-1.5 min-h-11 w-full rounded-xl px-3.5 py-2.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm';

type ConfirmState = { mode: 'archive' | 'delete'; wallet: WalletDto } | null;

export function WalletsView({
  wallets,
  holidaySeason = null,
}: {
  wallets: WalletDto[];
  holidaySeason?: HolidaySeason | null;
}) {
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
  const positiveTotal = activeWallets.reduce((sum, w) => sum + Math.max(0, w.balance), 0);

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
    <div className="space-y-6 lg:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
            Ví & tài khoản
          </h1>
          <p className="mt-1 hidden text-sm text-[var(--muted)] md:block">
            Theo dõi số dư tiền mặt, ngân hàng và ví điện tử
          </p>
          <Link
            href="/categories"
            className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-accent-800 underline-offset-4 hover:underline md:hidden dark:text-accent-400"
          >
            Quản lý danh mục & nguồn thu →
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <PrivacyToggleButton variant="icon" />
          <button
            type="button"
            onClick={openCreate}
            className="btn-luxury-primary inline-flex min-h-10 touch-manipulation items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
          >
            <Plus className="h-4 w-4 stroke-[2.3]" />
            Thêm ví
          </button>
        </div>
      </header>

      {activeWallets.length > 0 && (
        <section
          data-holiday={holidaySeason ?? undefined}
          className="hero-wealth-surface relative overflow-hidden rounded-2xl border border-white/15 px-5 py-5 text-white sm:px-7 sm:py-6"
        >
          <HeroDecoration season={holidaySeason} variant="banner" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/15">
                <Wallet className="h-3.5 w-3.5" />
                <span>Tổng số dư · {activeWallets.length} ví đang dùng</span>
              </div>
              <p className="mt-3 text-[1.875rem] leading-tight font-semibold tracking-tight tabular-nums sm:text-[2.25rem]">
                <BalanceAmount amount={totalBalance} />
              </p>
            </div>
            <PrivacyToggleButton variant="hero" />
          </div>
        </section>
      )}

      {activeWallets.length === 0 ? (
        <EmptyState
          title="Chưa có ví nào"
          description="Tạo ví tiền mặt, ngân hàng hoặc ví điện tử để theo dõi số dư."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {activeWallets.map((w) => {
            const Icon = WALLET_TYPE_ICONS[w.type];
            const tone = WALLET_TYPE_ACCENT[w.type];
            const sharePercent =
              positiveTotal > 0 && w.balance > 0
                ? Math.round((w.balance / positiveTotal) * 100)
                : 0;
            return (
              <div
                key={w.id}
                className="card-surface card-interactive relative min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] p-5 hover:border-[var(--border-strong)]"
              >
                <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-[3px] ${tone.bar}`} />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.iconBox}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <span className="inline-block rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                        {WALLET_TYPE_LABELS[w.type]}
                      </span>
                      <h2 className="mt-1.5 truncate text-[1.0625rem] font-semibold tracking-tight text-[var(--text)]">
                        {w.name}
                      </h2>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEdit(w)}
                      aria-label={`Sửa ${w.name}`}
                      className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:focus-visible:ring-accent-400"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmState({ mode: 'archive', wallet: w })}
                      aria-label={`Lưu trữ ${w.name}`}
                      className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:focus-visible:ring-accent-400"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmState({ mode: 'delete', wallet: w })}
                      aria-label={`Xóa ${w.name}`}
                      className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="mt-5 text-[1.5rem] leading-tight font-semibold tracking-tight text-[var(--text)] tabular-nums">
                  <BalanceAmount amount={w.balance} />
                </p>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)] tabular-nums">
                  <span>
                    Số dư đầu: <BalanceAmount amount={w.openingBalance} />
                  </span>
                  {sharePercent > 0 && (
                    <span className="font-medium text-[var(--text-secondary)]">{sharePercent}%</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {archivedWallets.length > 0 && (
        <section className="space-y-3 border-t border-[var(--border)] pt-6">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            aria-expanded={showArchived}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
          >
            <Archive className="h-4 w-4" />
            <span>Đã lưu trữ ({archivedWallets.length})</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${showArchived ? 'rotate-180' : ''}`}
            />
          </button>

          {showArchived && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {archivedWallets.map((w) => {
                const Icon = WALLET_TYPE_ICONS[w.type];
                const isRestoring = restoringId === w.id;
                return (
                  <div
                    key={w.id}
                    className="min-w-0 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/60 p-5 opacity-85 transition-opacity hover:opacity-100"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--muted)] ring-1 ring-[var(--border)]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-block rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)] ring-1 ring-[var(--border)]">
                              {WALLET_TYPE_LABELS[w.type]}
                            </span>
                            <span className="inline-block rounded-full bg-amber-100/80 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              Đã lưu trữ
                            </span>
                          </div>
                          <h2 className="mt-1.5 truncate text-base font-semibold text-[var(--text-secondary)]">
                            {w.name}
                          </h2>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleRestore(w)}
                          disabled={isRestoring}
                          aria-label={`Khôi phục ${w.name}`}
                          title="Khôi phục ví"
                          className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-accent-700 transition-colors hover:bg-accent-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-8 sm:w-8 dark:text-accent-400 dark:hover:bg-accent-950/60 dark:focus-visible:ring-accent-400"
                        >
                          <ArchiveRestore className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmState({ mode: 'delete', wallet: w })}
                          disabled={isRestoring}
                          aria-label={`Xóa ${w.name}`}
                          title="Xóa vĩnh viễn"
                          className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-4 text-xl font-semibold tracking-tight text-[var(--text-secondary)] tabular-nums">
                      <BalanceAmount amount={w.balance} />
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)] tabular-nums">
                      Số dư đầu: <BalanceAmount amount={w.openingBalance} />
                      {w.archivedAt ? ` · Lưu trữ ngày ${formatDateVi(new Date(w.archivedAt))}` : ''}
                    </p>
                    <div className="mt-3 border-t border-[var(--border)] pt-3">
                      <Link
                        href={`/transactions?walletId=${w.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent-800 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:text-accent-400 dark:focus-visible:ring-accent-400"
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
            <label htmlFor="w-name" className="block text-sm font-medium text-[var(--text-secondary)]">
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
            <label htmlFor="w-type" className="block text-sm font-medium text-[var(--text-secondary)]">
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
            <label htmlFor="w-opening" className="block text-sm font-medium text-[var(--text-secondary)]">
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
              className="btn-luxury-secondary min-h-11 touch-manipulation rounded-xl px-4 py-2.5 text-sm font-medium sm:min-h-10 sm:py-2"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={pending}
              className="btn-luxury-primary min-h-11 touch-manipulation rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 sm:min-h-10 sm:py-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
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
