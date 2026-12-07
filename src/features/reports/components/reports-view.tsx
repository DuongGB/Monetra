'use client';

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
        <h1 className="text-2xl font-bold text-slate-900">Báo cáo & phân tích</h1>
        <select
          aria-label="Lọc theo ví"
          value={walletId ?? ''}
          onChange={(e) => navigate(preset, e.target.value || undefined, from, to)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
                isActive
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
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
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm"
            />
            <span className="text-slate-500">→</span>
            <input
              type="date"
              name="to"
              aria-label="Đến ngày"
              defaultValue={to ?? ''}
              required
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm"
            />
            <button type="submit" className="rounded-lg bg-teal-700 px-3 py-1 text-sm font-medium text-white">
              Áp dụng
            </button>
          </form>
        )}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tổng thu</p>
          <p className="mt-1 text-xl font-bold text-green-700">{formatVnd(report.summary.income)}</p>
          <p className="mt-1 text-xs text-slate-500">So với kỳ trước: {formatDelta(report.summary.incomeChangePercent)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tổng chi</p>
          <p className="mt-1 text-xl font-bold text-red-700">{formatVnd(report.summary.expense)}</p>
          <p className="mt-1 text-xs text-slate-500">So với kỳ trước: {formatDelta(report.summary.expenseChangePercent)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Chênh lệch</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{formatVnd(report.summary.net)}</p>
          <p className="mt-1 text-xs text-slate-500">So với kỳ trước: {formatDelta(report.summary.netChangePercent)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tỉ lệ tiết kiệm</p>
          <p className="mt-1 text-xl font-bold text-teal-700">
            {report.summary.savingsRate === null ? '—' : `${report.summary.savingsRate}%`}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Cơ cấu chi theo danh mục</h2>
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
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Xem tháng này (tất cả ví)
                  </button>
                ) : (
                  <Link
                    href="/transactions"
                    className="inline-block rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Xem giao dịch
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <ExpenseDonut items={report.expenseChartSlices} />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2">Danh mục</th>
                    <th className="py-2 text-right">Số GD</th>
                    <th className="py-2 text-right">Số tiền</th>
                    <th className="py-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.expenseByCategory.map((row) => (
                    <tr key={row.categoryId} className="hover:bg-slate-50">
                      <td className="py-2.5">
                        <Link
                          href={`/transactions?categoryId=${row.categoryId}${walletId ? `&walletId=${walletId}` : ''}`}
                          prefetch={false}
                          className="flex items-center gap-2 font-medium text-slate-900 hover:text-teal-700"
                        >
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: row.color }} />
                          {row.name}
                        </Link>
                      </td>
                      <td className="py-2.5 text-right text-slate-600">{row.count}</td>
                      <td className="py-2.5 text-right font-medium text-slate-900">{formatVnd(row.amount)}</td>
                      <td className="py-2.5 text-right font-semibold text-teal-700">{row.percent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Xu hướng thu & chi</h2>
        {report.trend.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Chưa có dữ liệu trong kỳ này.</p>
        ) : (
          <div className="mt-4">
            <TrendBarChart data={report.trend} />
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Top 5 giao dịch chi lớn nhất</h2>
          {report.topExpenses.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Chưa có giao dịch chi.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {report.topExpenses.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{tx.categoryName}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateVi(new Date(tx.occurredAt))} · {tx.walletName}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-red-700">{formatVnd(tx.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Nguồn thu nhập</h2>
          {report.incomeByCategory.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Chưa có khoản thu trong kỳ này.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {report.incomeByCategory.map((inc) => (
                <li key={inc.categoryId} className="flex items-center justify-between py-2.5">
                  <span className="flex items-center gap-2 font-medium text-slate-900">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: inc.color }} />
                    {inc.name}
                  </span>
                  <span className="font-semibold text-green-700">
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
