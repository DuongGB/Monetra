import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  Scale,
  Smartphone,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState } from '@/components/empty-state';
import { ExpenseDonut } from '@/features/reports/components/expense-donut';
import { getDashboardSummary } from '@/features/reports/service';
import { listTransactions } from '@/features/transactions/service';
import type { WalletType } from '@/features/wallets/schema';
import { listWallets } from '@/features/wallets/service';
import { formatDateVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { getSessionUserId } from '@/lib/session';

const WALLET_ICON_MAP: Record<WalletType, typeof Banknote> = {
  cash: Banknote,
  bank: Landmark,
  ewallet: Smartphone,
  credit_card: CreditCard,
};

export default async function DashboardPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [wallets, report, recent] = await Promise.all([
    listWallets(userId),
    getDashboardSummary(userId),
    listTransactions(userId, { limit: 5 }),
  ]);

  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);
  const savingsRate =
    report.summary.income > 0 ? Math.round((report.summary.net / report.summary.income) * 100) : null;
  const savingsBarWidth = savingsRate === null ? 0 : Math.max(0, Math.min(100, savingsRate));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem] dark:text-slate-50">
            Tổng quan
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Tình hình số dư và dòng tiền trong tháng này
          </p>
        </div>
        <Link
          href="/reports"
          className="card-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <span>Xem báo cáo</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </header>

      {/* Top Bento Row: Hero Wealth Card + Wallets Quick List */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-teal-800/15 bg-gradient-to-br from-[#0b4f4a] via-[#0e665f] to-[#0f766e] p-6 text-white shadow-lg shadow-teal-950/10 lg:col-span-7 dark:border-teal-500/20 dark:from-[#083532] dark:via-[#0b4a45] dark:to-[#0d5b54]">
          <div aria-hidden="true" className="hero-grid-overlay pointer-events-none absolute inset-0" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50 ring-1 ring-white/15">
              <Wallet className="h-3.5 w-3.5" />
              <span>Tổng số dư · {wallets.length} ví đang dùng</span>
            </div>

            <p className="mt-4 text-3xl font-bold tracking-tight tabular-nums sm:text-[2.5rem] sm:leading-tight">
              {formatVnd(totalBalance)}
            </p>
          </div>

          <div className="relative z-10 mt-6 space-y-2.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${savingsBarWidth}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-teal-100">
              <span className="tabular-nums">
                Tỉ lệ tiết kiệm: {savingsRate === null ? '—' : `${savingsRate}%`}
              </span>
              <Link
                href="/wallets"
                className="inline-flex items-center gap-1 text-white underline-offset-4 hover:underline"
              >
                <span>Quản lý ví</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        <section className="card-surface flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-5 dark:border-slate-800/90 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Ví của bạn
            </h2>
            <Link
              href="/wallets"
              className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              Xem tất cả
            </Link>
          </div>

          {wallets.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                title="Chưa có ví nào"
                description="Tạo ví đầu tiên để bắt đầu theo dõi số dư."
              />
            </div>
          ) : (
            <ul className="mt-3.5 space-y-2.5">
              {wallets.slice(0, 4).map((w) => {
                const Icon = WALLET_ICON_MAP[w.type];
                return (
                  <li
                    key={w.id}
                    className="flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                        {w.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {formatVnd(w.balance)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Middle KPI Row: Horizontal Icon Medallions */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card-surface flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10 dark:bg-emerald-950/70 dark:text-emerald-400 dark:ring-emerald-400/15">
            <ArrowDownLeft className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Thu tháng này</p>
            <p className="mt-0.5 truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
              {formatVnd(report.summary.income)}
            </p>
          </div>
        </div>

        <div className="card-surface flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-600/10 dark:bg-rose-950/70 dark:text-rose-400 dark:ring-rose-400/15">
            <ArrowUpRight className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Chi tháng này</p>
            <p className="mt-0.5 truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
              {formatVnd(report.summary.expense)}
            </p>
          </div>
        </div>

        <div className="card-surface flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/90 dark:bg-slate-900">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 ring-1 ring-slate-600/10 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/15">
            <Scale className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Chênh lệch</p>
            <p className="mt-0.5 truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
              {formatVnd(report.summary.net)}
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Bento Row: Expense Donut Breakdown + Recent Transactions */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-7 dark:border-slate-800/90 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Chi theo danh mục tháng này
            </h2>
            <Link
              href="/reports"
              className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              Chi tiết →
            </Link>
          </div>

          {report.expenseChartSlices.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Chưa có khoản chi nào tháng này"
                description="Bấm nút + để ghi lại khoản chi đầu tiên của bạn."
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-5 sm:grid-cols-[200px_1fr] sm:items-center">
              <ExpenseDonut
                items={report.expenseChartSlices}
                centerLabel={formatVnd(report.summary.expense)}
                compact
              />
              <ul className="space-y-3.5 text-sm">
                {report.expenseByCategory.slice(0, 5).map((item) => (
                  <li key={item.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate font-medium">{item.name}</span>
                      </span>
                      <span className="shrink-0 font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {item.percent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(3, item.percent))}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card-surface rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-5 dark:border-slate-800/90 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Giao dịch gần nhất
            </h2>
            <Link
              href="/transactions"
              className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              Xem tất cả
            </Link>
          </div>
          {recent.items.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Chưa có giao dịch"
                description="Các giao dịch gần nhất sẽ hiển thị tại đây."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
              {recent.items.map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                          : tx.type === 'expense'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : tx.type === 'expense' ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowLeftRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {tx.type === 'transfer'
                          ? `${tx.walletName} → ${tx.toWalletName}`
                          : tx.categoryName}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {formatDateVi(tx.occurredAt)} · {tx.walletName}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-semibold tabular-nums ${
                      tx.type === 'income'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : tx.type === 'expense'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatVnd(tx.amount)}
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
