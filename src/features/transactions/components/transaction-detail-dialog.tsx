'use client';

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  FileText,
  Pencil,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import type { TransactionType } from '@/features/transactions/schema';
import { formatDateTimeVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';

export interface TransactionDetailItem {
  id: string;
  type: TransactionType;
  amount: number;
  walletName: string;
  toWalletName?: string | null;
  categoryName?: string | null;
  categoryColor?: string | null;
  occurredAt: Date | string;
  note: string | null;
}

interface TransactionDetailDialogProps {
  transaction: TransactionDetailItem | null;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

const TYPE_META: Record<
  TransactionType,
  {
    label: string;
    badgeClass: string;
    iconBoxClass: string;
    amountClass: string;
    prefix: string;
  }
> = {
  income: {
    label: 'Thu nhập',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/12 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-400/15',
    iconBoxClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/12 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-400/15',
    amountClass: 'text-[var(--income)]',
    prefix: '+',
  },
  expense: {
    label: 'Chi tiêu',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/12 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-400/15',
    iconBoxClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/12 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-400/15',
    amountClass: 'text-[var(--expense)]',
    prefix: '-',
  },
  transfer: {
    label: 'Chuyển ví',
    badgeClass: 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] ring-1 ring-[var(--border)]',
    iconBoxClass: 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] ring-1 ring-[var(--border)]',
    amountClass: 'text-[var(--text)]',
    prefix: '',
  },
};

export function TransactionDetailDialog({
  transaction,
  onClose,
  onEdit,
  onDelete,
}: TransactionDetailDialogProps) {
  const meta = transaction ? TYPE_META[transaction.type] : null;

  return (
    <Dialog
      open={Boolean(transaction)}
      onClose={onClose}
      title="Chi tiết giao dịch"
      size="md"
      mobileSheet
    >
      {transaction && meta && (
        <div className="space-y-4 sm:space-y-5">
          {/* Amount & Type Header */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 p-4">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${meta.iconBoxClass}`}
            >
              {transaction.type === 'income' ? (
                <ArrowDownLeft className="h-5 w-5" />
              ) : transaction.type === 'expense' ? (
                <ArrowUpRight className="h-5 w-5" />
              ) : (
                <ArrowLeftRight className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              <p
                className={`mt-1 truncate text-xl font-semibold tracking-tight tabular-nums sm:text-2xl ${meta.amountClass}`}
              >
                {meta.prefix}
                {formatVnd(transaction.amount)}
              </p>
            </div>
          </div>

          {/* Detail Fields (iOS inset-grouped list) */}
          <dl className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-sm">
            {transaction.type !== 'transfer' && (
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <dt className="flex shrink-0 items-center gap-2 text-[var(--muted)]">
                  <Tag className="h-4 w-4" />
                  <span>{transaction.type === 'income' ? 'Nguồn thu' : 'Danh mục'}</span>
                </dt>
                <dd className="flex min-w-0 items-center justify-end gap-2 text-right font-medium text-[var(--text)]">
                  {transaction.categoryColor && (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: transaction.categoryColor }}
                    />
                  )}
                  <span className="truncate">{transaction.categoryName ?? '—'}</span>
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <dt className="flex shrink-0 items-center gap-2 text-[var(--muted)]">
                <Wallet className="h-4 w-4" />
                <span>{transaction.type === 'transfer' ? 'Từ ví' : 'Ví'}</span>
              </dt>
              <dd className="min-w-0 truncate text-right font-medium text-[var(--text)]">
                {transaction.walletName}
              </dd>
            </div>

            {transaction.type === 'transfer' && (
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <dt className="flex shrink-0 items-center gap-2 text-[var(--muted)]">
                  <ArrowLeftRight className="h-4 w-4" />
                  <span>Đến ví</span>
                </dt>
                <dd className="min-w-0 truncate text-right font-medium text-[var(--text)]">
                  {transaction.toWalletName ?? '—'}
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <dt className="flex shrink-0 items-center gap-2 text-[var(--muted)]">
                <CalendarClock className="h-4 w-4" />
                <span>Thời gian</span>
              </dt>
              <dd className="text-right font-medium text-[var(--text)] tabular-nums">
                {formatDateTimeVi(new Date(transaction.occurredAt))}
              </dd>
            </div>

            <div className="space-y-1.5 px-4 py-3.5">
              <dt className="flex items-center gap-2 text-[var(--muted)]">
                <FileText className="h-4 w-4" />
                <span>Ghi chú</span>
              </dt>
              <dd
                className={`text-sm break-words whitespace-pre-wrap ${
                  transaction.note ? 'text-[var(--text)]' : 'italic text-[var(--muted)]'
                }`}
              >
                {transaction.note || 'Không có ghi chú'}
              </dd>
            </div>
          </dl>

          {/* Footer Actions */}
          {onEdit || onDelete ? (
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:justify-end sm:gap-2">
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-rose-200/90 bg-rose-50/75 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-all hover:bg-rose-100 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:min-h-10 sm:py-2 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-400 dark:hover:bg-rose-950"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Xóa</span>
                </button>
              )}
              {onEdit && (
                <button
                  type="button"
                  onClick={onEdit}
                  className="btn-luxury-primary inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 sm:min-h-10 sm:py-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
                >
                  <Pencil className="h-4 w-4" />
                  <span>Sửa</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="btn-luxury-secondary min-h-11 w-full touch-manipulation rounded-xl px-5 py-2.5 text-sm font-medium sm:min-h-10 sm:w-auto sm:py-2"
              >
                Đóng
              </button>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
