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
import { BalanceAmount, PrivacyToggleButton } from '@/components/balance-amount';
import { EmptyState } from '@/components/empty-state';
import { ExpenseDonut } from '@/features/reports/components/expense-donut';
import { getDashboardSummary } from '@/features/reports/service';
import { listTransactions } from '@/features/transactions/service';
import type { WalletType } from '@/features/wallets/schema';
import { listWallets } from '@/features/wallets/service';
import { formatDateVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { calcSavingsRate } from '@/lib/percent';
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
  const savingsRate = calcSavingsRate(report.summary.income, report.summary.expense);
  const savingsBarWidth = savingsRate === null ? 0 : Math.max(0, Math.min(100, savingsRate));

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-[1.75rem] dark:text-stone-50">
            Tổng quan
          </h1>
          <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
            Tình hình số dư và dòng tiền tháng này
          </p>
        </div>
        <Link
          href="/reports"
          className="card-surface inline-flex shrink-0 touch-manipulation items-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-all hover:bg-stone-50 hover:text-stone-900 active:scale-[0.98] sm:px-4 sm:text-sm dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
        >
          <span>Báo cáo</span>
          <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </Link>
      </header>

      {/* Top Bento Row: Hero Wealth Card + Wallets Quick List */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <section
          style={{
            backgroundImage:
              'linear-gradient(to bottom right, var(--hero-from), var(--hero-via), var(--hero-to))',
          }}
          className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-accent-900/15 p-5 text-white shadow-lg shadow-accent-950/10 sm:p-6 lg:col-span-7 dark:border-accent-500/20"
        >
          <div aria-hidden="true" className="hero-grid-overlay pointer-events-none absolute inset-0" />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/95 ring-1 ring-white/15">
                <Wallet className="h-3.5 w-3.5" />
                <span>Tổng số dư · {wallets.length} ví đang dùng</span>
              </div>
              <PrivacyToggleButton variant="hero" />
            </div>

            <p className="mt-3.5 text-[1.875rem] leading-tight font-bold tracking-tight tabular-nums sm:mt-4 sm:text-[2.5rem]">
              <BalanceAmount amount={totalBalance} />
            </p>
          </div>

          <div className="relative z-10 mt-5 space-y-2.5 sm:mt-6">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${savingsBarWidth}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-white/80">
              <span className="tabular-nums">
                Tỉ lệ tiết kiệm: {savingsRate === null ? '—' : `${savingsRate}%`}
              </span>
              <Link
                href="/wallets"
                className="inline-flex touch-manipulation items-center gap-1 py-1 text-white underline-offset-4 hover:underline"
              >
                <span>Quản lý ví</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        <section className="card-surface flex min-w-0 flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 lg:col-span-5 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
              Ví của bạn
            </h2>
            <Link
              href="/wallets"
              className="text-xs font-medium text-accent-800 hover:underline dark:text-accent-400"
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
                    className="flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 dark:bg-accent-950/70 dark:text-accent-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="truncate text-sm font-medium text-stone-800 dark:text-stone-200">
                        {w.name}
                      </span>
                    </div>
                    <BalanceAmount
                      amount={w.balance}
                      className="shrink-0 text-sm font-semibold text-stone-900 tabular-nums dark:text-stone-100"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Middle KPI Row: 2-col compact bento on mobile, 3-col on tablet+ */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="card-surface flex min-w-0 flex-col gap-2.5 rounded-2xl border border-stone-200/80 bg-white p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10 sm:h-11 sm:w-11 dark:bg-emerald-950/70 dark:text-emerald-400 dark:ring-emerald-400/15">
            <ArrowDownLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Thu tháng này</p>
            <p className="mt-0.5 truncate text-base font-bold tracking-tight text-stone-900 tabular-nums sm:text-xl dark:text-stone-50">
              {formatVnd(report.summary.income)}
            </p>
          </div>
        </div>

        <div className="card-surface flex min-w-0 flex-col gap-2.5 rounded-2xl border border-stone-200/80 bg-white p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-600/10 sm:h-11 sm:w-11 dark:bg-rose-950/70 dark:text-rose-400 dark:ring-rose-400/15">
            <ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Chi tháng này</p>
            <p className="mt-0.5 truncate text-base font-bold tracking-tight text-stone-900 tabular-nums sm:text-xl dark:text-stone-50">
              {formatVnd(report.summary.expense)}
            </p>
          </div>
        </div>

        <div className="card-surface col-span-2 flex min-w-0 items-center gap-3.5 rounded-2xl border border-stone-200/80 bg-white p-4 sm:col-span-1 sm:gap-4 sm:p-5 dark:border-stone-800/90 dark:bg-stone-900">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-700 ring-1 ring-stone-600/10 sm:h-11 sm:w-11 dark:bg-stone-800 dark:text-stone-300 dark:ring-stone-400/15">
            <Scale className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Chênh lệch</p>
            <p className="mt-0.5 truncate text-lg font-bold tracking-tight text-stone-900 tabular-nums sm:text-xl dark:text-stone-50">
              {formatVnd(report.summary.net)}
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Bento Row: Expense Donut Breakdown + Recent Transactions */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <section className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 lg:col-span-7 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
              Chi theo danh mục tháng này
            </h2>
            <Link
              href="/reports"
              className="text-xs font-medium text-accent-800 hover:underline dark:text-accent-400"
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
            <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center">
              <ExpenseDonut
                items={report.expenseChartSlices}
                centerLabel={formatVnd(report.summary.expense)}
                compact
              />
              <ul className="space-y-3.5 text-sm">
                {report.expenseByCategory.slice(0, 5).map((item) => (
                  <li key={item.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-stone-700 dark:text-stone-200">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate font-medium">{item.name}</span>
                      </span>
                      <span className="shrink-0 font-semibold text-stone-900 tabular-nums dark:text-stone-100">
                        {item.percent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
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

        <section className="card-surface min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 lg:col-span-5 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
              Giao dịch gần nhất
            </h2>
            <Link
              href="/transactions"
              className="text-xs font-medium text-accent-800 hover:underline dark:text-accent-400"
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
            <ul className="mt-4 divide-y divide-stone-100 dark:divide-stone-800/80">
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
                            : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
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
                      <p className="truncate font-medium text-stone-900 dark:text-stone-100">
                        {tx.type === 'transfer'
                          ? `${tx.walletName} → ${tx.toWalletName}`
                          : tx.categoryName}
                      </p>
                      <p className="truncate text-xs text-stone-500 dark:text-stone-400">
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
                          : 'text-stone-700 dark:text-stone-300'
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
