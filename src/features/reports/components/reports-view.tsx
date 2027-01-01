'use client';

import { ArrowDownLeft, ArrowUpRight, PiggyBank, Scale } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ReportTabs } from './report-tabs';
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
  calendarDate: string;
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

export function ReportsView({ report, wallets, preset, from, to, walletId, calendarDate }: ReportsViewProps) {
  const router = useRouter();
  const search = useSearchParams();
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
    for (const key of ['date','categoryId']) {
      const value = search.get(key);
      if (value) params.set(key,value);
    }
    params.set('preset', nextPreset);
    if (nextWalletId) params.set('walletId', nextWalletId);
    if (nextPreset === 'custom' && nextFrom && nextTo) {
      params.set('from', nextFrom);
      params.set('to', nextTo);
    }
    router.push(`/reports?${params.toString()}`);
  }

  return (
    <div className="space-y-6 lg:space-y-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
            Báo cáo & phân tích
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Cơ cấu thu chi và xu hướng dòng tiền theo thời gian
          </p>
        </div>
        <select
          aria-label="Lọc theo ví"
          value={walletId ?? ''}
          onChange={(e) => navigate(preset, e.target.value || undefined, from, to)}
          className="input-luxury min-h-11 w-full rounded-xl px-3.5 py-2 text-base sm:min-h-10 sm:w-auto sm:min-w-44 sm:text-sm"
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </header>
      <ReportTabs date={calendarDate} />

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
                className={`min-h-10 shrink-0 touch-manipulation rounded-full px-4 py-1.5 text-sm font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:min-h-9 dark:focus-visible:ring-accent-400 ${
                  isActive
                    ? 'btn-luxury-primary'
                    : 'btn-luxury-secondary text-[var(--text-secondary)] hover:text-[var(--text)]'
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
            className="card-surface grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-2xl border border-[var(--border)] p-3.5 sm:flex sm:flex-wrap sm:items-center sm:p-4"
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
            <span className="text-center text-[var(--muted)]">→</span>
            <DateInputVi name="to" ariaLabel="Đến ngày" defaultValue={to ?? ''} required />
            <button
              type="submit"
              className="btn-luxury-primary col-span-3 min-h-11 touch-manipulation rounded-xl px-5 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 sm:col-span-1 sm:min-h-10 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
            >
              Áp dụng
            </button>
          </form>
        )}
      </div>

      {/* 4 KPI Cards — preserve div.rounded-2xl structure for E2E locators */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--muted)]">Tổng thu</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/12 sm:h-9 sm:w-9 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-400/15">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 truncate text-base font-semibold tracking-tight text-[var(--income)] tabular-nums sm:text-[1.35rem]">
            {formatVnd(report.summary.income)}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--muted)] tabular-nums sm:text-xs">
            Kỳ trước: <span className="font-medium text-[var(--text-secondary)]">{formatDelta(report.summary.incomeChangePercent)}</span>
          </p>
        </div>

        <div className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--muted)]">Tổng chi</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-600/12 sm:h-9 sm:w-9 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-400/15">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 truncate text-base font-semibold tracking-tight text-[var(--expense)] tabular-nums sm:text-[1.35rem]">
            {formatVnd(report.summary.expense)}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--muted)] tabular-nums sm:text-xs">
            Kỳ trước: <span className="font-medium text-[var(--text-secondary)]">{formatDelta(report.summary.expenseChangePercent)}</span>
          </p>
        </div>

        <div className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--muted)]">Chênh lệch</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--text-secondary)] ring-1 ring-[var(--border)] sm:h-9 sm:w-9">
              <Scale className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 truncate text-base font-semibold tracking-tight text-[var(--text)] tabular-nums sm:text-[1.35rem]">
            {formatVnd(report.summary.net)}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--muted)] tabular-nums sm:text-xs">
            Kỳ trước: <span className="font-medium text-[var(--text-secondary)]">{formatDelta(report.summary.netChangePercent)}</span>
          </p>
        </div>

        <div className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--muted)]">Tỉ lệ tiết kiệm</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-600/12 sm:h-9 sm:w-9 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-400/15">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 truncate text-base font-semibold tracking-tight text-accent-900 tabular-nums sm:text-[1.35rem] dark:text-accent-300">
            {report.summary.savingsRate === null ? '—' : `${report.summary.savingsRate}%`}
          </p>
          <p className="mt-1.5 text-[11px] text-[var(--muted)] sm:text-xs">Trên tổng thu kỳ này</p>
        </div>
      </section>

      <section className="card-surface rounded-2xl border border-[var(--border)] p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
            Cơ cấu chi theo danh mục
          </h2>
          <span className="text-xs text-[var(--muted)]">Chạm vào danh mục để lọc giao dịch</span>
        </div>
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
                    className="btn-luxury-secondary rounded-xl px-4 py-2 text-sm font-medium"
                  >
                    Xem tháng này (tất cả ví)
                  </button>
                ) : (
                  <Link
                    href="/transactions"
                    className="btn-luxury-secondary inline-block rounded-xl px-4 py-2 text-sm font-medium"
                  >
                    Xem giao dịch
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <DynamicExpenseDonut
                items={report.expenseChartSlices}
                centerLabel={formatVnd(report.summary.expense)}
              />
            </div>
            <div className="min-w-0 overflow-x-auto lg:col-span-7">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs text-[var(--muted)]">
                  <tr>
                    <th className="py-2.5 font-medium">Danh mục</th>
                    <th className="hidden py-2.5 text-right font-medium sm:table-cell">Số GD</th>
                    <th className="py-2.5 text-right font-medium">Số tiền</th>
                    <th className="py-2.5 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {report.expenseByCategory.map((row) => (
                    <tr
                      key={row.categoryId}
                      className="transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <td className="py-3 pr-2">
                        <Link
                          href={`/transactions?categoryId=${row.categoryId}${walletId ? `&walletId=${walletId}` : ''}`}
                          prefetch={false}
                          className="flex items-center gap-2.5 font-medium text-[var(--text)] hover:text-accent-800 dark:hover:text-accent-400"
                        >
                          <span
                            className="h-3 w-3 shrink-0 rounded-full ring-2 ring-[var(--surface)]"
                            style={{ backgroundColor: row.color }}
                          />
                          <span className="min-w-0">
                            <span className="block truncate">{row.name}</span>
                            <span className="block text-[11px] font-normal text-[var(--muted)] tabular-nums sm:hidden">
                              {row.count} GD
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="hidden py-3 text-right text-[var(--muted)] tabular-nums sm:table-cell">
                        {row.count}
                      </td>
                      <td className="py-3 text-right font-medium text-[var(--text)] tabular-nums">
                        {formatVnd(row.amount)}
                      </td>
                      <td className="py-3 pl-2 text-right font-semibold text-accent-800 tabular-nums dark:text-accent-400">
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

      <section className="card-surface rounded-2xl border border-[var(--border)] p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
          Xu hướng thu & chi
        </h2>
        {report.trend.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            Chưa có dữ liệu trong kỳ này.
          </p>
        ) : (
          <div className="mt-4">
            <DynamicTrendBarChart data={report.trend} />
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
            Top 5 giao dịch chi lớn nhất
          </h2>
          {report.topExpenses.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--muted)]">Chưa có giao dịch chi.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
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
                    className="flex min-h-13 w-full cursor-pointer touch-manipulation items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--text)]">
                        {tx.categoryName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--muted)] tabular-nums">
                        {formatDateTimeVi(new Date(tx.occurredAt))} · {tx.walletName}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-[var(--expense)] tabular-nums">
                      {formatVnd(tx.amount)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
            Nguồn thu nhập
          </h2>
          {report.incomeByCategory.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--muted)]">
              Chưa có khoản thu trong kỳ này.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
              {report.incomeByCategory.map((inc) => (
                <li key={inc.categoryId} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex min-w-0 items-center gap-2.5 font-medium text-[var(--text)]">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full ring-2 ring-[var(--surface)]"
                      style={{ backgroundColor: inc.color }}
                    />
                    <span className="truncate">{inc.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-[var(--income)] tabular-nums">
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
