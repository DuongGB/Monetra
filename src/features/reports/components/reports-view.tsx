'use client';

import { ArrowDownLeft, ArrowUpRight, PiggyBank, Scale } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import type { ReportData } from '@/features/reports/schema';
import type { WalletDto } from '@/features/wallets/schema';
import { formatDateVi, type PeriodPreset } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { ExpenseDonut } from './expense-donut';
import { TrendBarChart } from './trend-bar-chart';

interface ReportsViewProps {
  report: ReportData;
  wallets: WalletDto[];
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
  const [customOpen, setCustomOpen] = useState(preset === 'custom');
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
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Báo cáo & phân tích
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Cơ cấu thu chi và xu hướng dòng tiền theo thời gian
          </p>
        </div>
        <select
          aria-label="Lọc theo ví"
          value={walletId ?? ''}
          onChange={(e) => navigate(preset, e.target.value || undefined, from, to)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 transition-colors focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-teal-400"
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </header>

      <div className="flex flex-wrap items-center gap-2">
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
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                isActive
                  ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          );
        })}
        {isCustomActive && (
          <form
            key={`${from ?? ''}-${to ?? ''}`}
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const nextFrom = String(fd.get('from') ?? '');
              const nextTo = String(fd.get('to') ?? '');
              if (nextFrom && nextTo && nextFrom > nextTo) {
                toast.error('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.');
                return;
              }
              navigate('custom', walletId, nextFrom, nextTo);
            }}
          >
            <input
              type="date"
              name="from"
              aria-label="Từ ngày"
              defaultValue={from ?? ''}
              required
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <span className="text-slate-400">→</span>
            <input
              type="date"
              name="to"
              aria-label="Đến ngày"
              defaultValue={to ?? ''}
              required
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Áp dụng
            </button>
          </form>
        )}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng thu</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10 dark:bg-emerald-950/70 dark:text-emerald-400">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatVnd(report.summary.income)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            So với kỳ trước: {formatDelta(report.summary.incomeChangePercent)}
          </p>
        </div>

        <div className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng chi</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-600/10 dark:bg-rose-950/70 dark:text-rose-400">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-rose-700 tabular-nums dark:text-rose-400">
            {formatVnd(report.summary.expense)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            So với kỳ trước: {formatDelta(report.summary.expenseChangePercent)}
          </p>
        </div>

        <div className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Chênh lệch</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 ring-1 ring-slate-600/10 dark:bg-slate-800 dark:text-slate-300">
              <Scale className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
            {formatVnd(report.summary.net)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            So với kỳ trước: {formatDelta(report.summary.netChangePercent)}
          </p>
        </div>

        <div className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tỉ lệ tiết kiệm</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-600/10 dark:bg-teal-950/70 dark:text-teal-400">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-teal-700 tabular-nums dark:text-teal-400">
            {report.summary.savingsRate === null ? '—' : `${report.summary.savingsRate}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Trên tổng thu nhập kỳ này</p>
        </div>
      </section>

      <section className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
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
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Xem tháng này (tất cả ví)
                  </button>
                ) : (
                  <Link
                    href="/transactions"
                    className="inline-block rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Xem giao dịch
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-6 lg:grid-cols-2 lg:items-center">
            <ExpenseDonut
              items={report.expenseChartSlices}
              centerLabel={formatVnd(report.summary.expense)}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 font-medium">Danh mục</th>
                    <th className="py-2.5 text-right font-medium">Số GD</th>
                    <th className="py-2.5 text-right font-medium">Số tiền</th>
                    <th className="py-2.5 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {report.expenseByCategory.map((row) => (
                    <tr
                      key={row.categoryId}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="py-2.5 pr-2">
                        <Link
                          href={`/transactions?categoryId=${row.categoryId}${walletId ? `&walletId=${walletId}` : ''}`}
                          prefetch={false}
                          className="flex items-center gap-2 font-medium text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
                        >
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: row.color }}
                          />
                          <span>{row.name}</span>
                        </Link>
                      </td>
                      <td className="py-2.5 text-right text-slate-600 tabular-nums dark:text-slate-400">
                        {row.count}
                      </td>
                      <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums dark:text-slate-100">
                        {formatVnd(row.amount)}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-teal-700 tabular-nums dark:text-teal-400">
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

      <section className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
          Xu hướng thu & chi
        </h2>
        {report.trend.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Chưa có dữ liệu trong kỳ này.
          </p>
        ) : (
          <div className="mt-4">
            <TrendBarChart data={report.trend} />
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Top 5 giao dịch chi lớn nhất
          </h2>
          {report.topExpenses.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Chưa có giao dịch chi.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
              {report.topExpenses.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {tx.categoryName}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {formatDateVi(new Date(tx.occurredAt))} · {tx.walletName}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                    {formatVnd(tx.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Nguồn thu nhập
          </h2>
          {report.incomeByCategory.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Chưa có khoản thu trong kỳ này.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
              {report.incomeByCategory.map((inc) => (
                <li key={inc.categoryId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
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
    </div>
  );
}
