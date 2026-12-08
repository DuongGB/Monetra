'use client';

import { ArrowDownLeft, ArrowUpRight, PiggyBank, Scale } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { DateInputVi } from '@/components/ui/date-input-vi';
import type { ReportData } from '@/features/reports/schema';
import {
  TransactionDetailDialog,
  type TransactionDetailItem,
} from '@/features/transactions/components/transaction-detail-dialog';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { formatDateTimeVi, type PeriodPreset } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { DynamicExpenseDonut, DynamicTrendBarChart } from './dynamic-charts';

interface ReportsViewProps {
  report: ReportData;
  wallets: WalletOptionDto[];
  preset: PeriodPreset;
  from?: string;
  to?: string;
  walletId?: string;
}

const PRESETS: [PeriodPreset, string][] = [
  ['this_month', 'Tháng này'],
  ['last_month', 'Tháng trước'],
  ['last_3_months', '3 tháng'],
  ['last_6_months', '6 tháng'],
  ['this_year', 'Năm nay'],
  ['custom', 'Tùy chọn'],
];

function formatDelta(val: number | null): string {
  if (val === null) return '—';
  return `${val > 0 ? '+' : ''}${val}%`;
}

export function ReportsView({ report, wallets, preset, from, to, walletId }: ReportsViewProps) {
  const router = useRouter();
  const [prevPreset, setPrevPreset] = useState(preset);
  const [customOpen, setCustomOpen] = useState(preset === 'custom');
  const [viewingTx, setViewingTx] = useState<TransactionDetailItem | null>(null);
  if (preset !== prevPreset) {
    setPrevPreset(preset);
    setCustomOpen(preset === 'custom');
  }
  const isCustomActive = customOpen || preset === 'custom';

  function navigate(nextPreset: PeriodPreset, nextWalletId?: string, nextFrom?: string, nextTo?: string) {
    const params = new URLSearchParams();
    params.set('preset', nextPreset);
    if (nextWalletId) params.set('walletId', nextWalletId);
    if (nextPreset === 'custom' && nextFrom && nextTo) {
      params.set('from', nextFrom);
      params.set('to', nextTo);
    }
    router.push(`/reports?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
            Báo cáo & phân tích
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Cơ cấu thu chi và xu hướng dòng tiền theo thời gian
          </p>
        </div>
        <select
          aria-label="Lọc theo ví"
          value={walletId ?? ''}
          onChange={(e) => navigate(preset, e.target.value || undefined, from, to)}
          className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-base text-stone-900 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:min-h-0 sm:w-auto sm:text-sm dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:focus:border-accent-400"
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </header>

      <div className="space-y-3">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {PRESETS.map(([key, label]) => {
            const isActive = key === 'custom' ? isCustomActive : !customOpen && preset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'custom') {
                    setCustomOpen(true);
                    return;
                  }
                  setCustomOpen(false);
                  navigate(key, walletId);
                }}
                className={`min-h-9 shrink-0 touch-manipulation rounded-full px-3.5 py-1.5 text-sm font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                  isActive
                    ? 'bg-accent-900 text-white shadow-xs dark:bg-accent-600'
                    : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {isCustomActive && (
          <form
            key={`${from ?? ''}-${to ?? ''}`}
            className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:flex sm:flex-wrap sm:items-center"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const nextFrom = String(fd.get('from') ?? '');
              const nextTo = String(fd.get('to') ?? '');
              if (!nextFrom || !nextTo) {
                toast.error('Vui lòng nhập ngày hợp lệ theo định dạng dd/mm/yyyy.');
                return;
              }
              if (nextFrom > nextTo) {
                toast.error('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.');
                return;
              }
              navigate('custom', walletId, nextFrom, nextTo);
            }}
          >
            <DateInputVi name="from" ariaLabel="Từ ngày" defaultValue={from ?? ''} required />
            <span className="text-center text-stone-400">→</span>
            <DateInputVi name="to" ariaLabel="Đến ngày" defaultValue={to ?? ''} required />
            <button
              type="submit"
              className="col-span-3 min-h-11 touch-manipulation rounded-xl bg-accent-900 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-accent-950 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 sm:col-span-1 sm:min-h-0 sm:py-1.5 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
            >
              Áp dụng
            </button>
          </form>
        )}
      </div>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Tổng thu</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10 sm:h-9 sm:w-9 dark:bg-emerald-950/70 dark:text-emerald-400">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 truncate text-base font-bold tracking-tight text-emerald-700 tabular-nums sm:mt-2.5 sm:text-xl dark:text-emerald-400">
            {formatVnd(report.summary.income)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 tabular-nums sm:text-xs dark:text-stone-400">
            Kỳ trước: {formatDelta(report.summary.incomeChangePercent)}
          </p>
        </div>

        <div className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Tổng chi</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-600/10 sm:h-9 sm:w-9 dark:bg-rose-950/70 dark:text-rose-400">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 truncate text-base font-bold tracking-tight text-rose-700 tabular-nums sm:mt-2.5 sm:text-xl dark:text-rose-400">
            {formatVnd(report.summary.expense)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 tabular-nums sm:text-xs dark:text-stone-400">
            Kỳ trước: {formatDelta(report.summary.expenseChangePercent)}
          </p>
        </div>

        <div className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Chênh lệch</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-700 ring-1 ring-stone-600/10 sm:h-9 sm:w-9 dark:bg-stone-800 dark:text-stone-300">
              <Scale className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 truncate text-base font-bold tracking-tight text-stone-900 tabular-nums sm:mt-2.5 sm:text-xl dark:text-stone-50">
            {formatVnd(report.summary.net)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 tabular-nums sm:text-xs dark:text-stone-400">
            Kỳ trước: {formatDelta(report.summary.netChangePercent)}
          </p>
        </div>

        <div className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Tỉ lệ tiết kiệm</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-800 ring-1 ring-emerald-700/10 sm:h-9 sm:w-9 dark:bg-emerald-950/70 dark:text-emerald-400">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 truncate text-base font-bold tracking-tight text-emerald-800 tabular-nums sm:mt-2.5 sm:text-xl dark:text-emerald-400">
            {report.summary.savingsRate === null ? '—' : `${report.summary.savingsRate}%`}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 sm:text-xs dark:text-stone-400">Trên tổng thu kỳ này</p>
        </div>
      </section>

      <section className="card-surface rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800/90 dark:bg-stone-900">
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
          Cơ cấu chi theo danh mục
        </h2>
        {report.expenseByCategory.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="Chưa có dữ liệu chi tiêu"
              description="Ghi chép chi tiêu để xem phân tích theo danh mục."
              action={
                walletId || preset !== 'this_month' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomOpen(false);
                      navigate('this_month');
                    }}
                    className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                  >
                    Xem tháng này (tất cả ví)
                  </button>
                ) : (
                  <Link
                    href="/transactions"
                    className="inline-block rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                  >
                    Xem giao dịch
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-center">
            <DynamicExpenseDonut
              items={report.expenseChartSlices}
              centerLabel={formatVnd(report.summary.expense)}
            />
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                  <tr>
                    <th className="py-2.5 font-medium">Danh mục</th>
                    <th className="hidden py-2.5 text-right font-medium sm:table-cell">Số GD</th>
                    <th className="py-2.5 text-right font-medium">Số tiền</th>
                    <th className="py-2.5 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                  {report.expenseByCategory.map((row) => (
                    <tr
                      key={row.categoryId}
                      className="transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/50"
                    >
                      <td className="py-2.5 pr-2">
                        <Link
                          href={`/transactions?categoryId=${row.categoryId}${walletId ? `&walletId=${walletId}` : ''}`}
                          prefetch={false}
                          className="flex items-center gap-2 font-medium text-stone-900 hover:text-accent-800 dark:text-stone-100 dark:hover:text-accent-400"
                        >
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: row.color }}
                          />
                          <span className="min-w-0">
                            <span className="block truncate">{row.name}</span>
                            <span className="block text-[11px] font-normal text-stone-500 tabular-nums sm:hidden dark:text-stone-400">
                              {row.count} GD
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="hidden py-2.5 text-right text-stone-600 tabular-nums sm:table-cell dark:text-stone-400">
                        {row.count}
                      </td>
                      <td className="py-2.5 text-right font-medium text-stone-900 tabular-nums dark:text-stone-100">
                        {formatVnd(row.amount)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-semibold text-accent-800 tabular-nums dark:text-accent-400">
                        {row.percent}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="card-surface rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800/90 dark:bg-stone-900">
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
          Xu hướng thu & chi
        </h2>
        {report.trend.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
            Chưa có dữ liệu trong kỳ này.
          </p>
        ) : (
          <div className="mt-4">
            <DynamicTrendBarChart data={report.trend} />
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
            Top 5 giao dịch chi lớn nhất
          </h2>
          {report.topExpenses.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">Chưa có giao dịch chi.</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-100 text-sm dark:divide-stone-800/80">
              {report.topExpenses.map((tx) => (
                <li key={tx.id} className="py-1 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() =>
                      setViewingTx({
                        id: tx.id,
                        type: 'expense',
                        amount: tx.amount,
                        walletName: tx.walletName,
                        categoryName: tx.categoryName,
                        categoryColor: tx.categoryColor,
                        occurredAt: tx.occurredAt,
                        note: tx.note,
                      })
                    }
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:hover:bg-stone-800/50 dark:focus-visible:ring-accent-400"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-stone-900 dark:text-stone-100">
                        {tx.categoryName}
                      </p>
                      <p className="truncate text-xs text-stone-500 tabular-nums dark:text-stone-400">
                        {formatDateTimeVi(new Date(tx.occurredAt))} · {tx.walletName}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                      {formatVnd(tx.amount)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
            Nguồn thu nhập
          </h2>
          {report.incomeByCategory.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
              Chưa có khoản thu trong kỳ này.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-100 text-sm dark:divide-stone-800/80">
              {report.incomeByCategory.map((inc) => (
                <li key={inc.categoryId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-stone-900 dark:text-stone-100">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: inc.color }}
                    />
                    <span className="truncate">{inc.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {formatVnd(inc.amount)} ({inc.percent}%)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <TransactionDetailDialog transaction={viewingTx} onClose={() => setViewingTx(null)} />
    </div>
  );
}
