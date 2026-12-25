import {
  ArrowDownLeft,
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
import { HeroDecoration } from '@/components/hero-decoration';
import { SeasonalBadge } from '@/components/seasonal-accent';
import { DynamicExpenseDonut } from '@/features/reports/components/dynamic-charts';
import { getDashboardSummary } from '@/features/reports/service';
import { RecentTransactionsList } from '@/features/transactions/components/recent-transactions-list';
import { listTransactions } from '@/features/transactions/service';
import type { WalletType } from '@/features/wallets/schema';
import { listWallets } from '@/features/wallets/service';
import { getHolidaySeason } from '@/lib/holiday-season';
import { formatVnd } from '@/lib/money';
import { calcSavingsRate } from '@/lib/percent';
import { getSessionUserId } from '@/lib/session';

const WALLET_ICON_MAP: Record<WalletType, typeof Banknote> = {
  cash: Banknote,
  bank: Landmark,
  ewallet: Smartphone,
  credit_card: CreditCard,
};

const WALLET_TYPE_SHORT: Record<WalletType, string> = {
  cash: 'Tiền mặt',
  bank: 'Ngân hàng',
  ewallet: 'Ví điện tử',
  credit_card: 'Thẻ tín dụng',
};

export default async function DashboardPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [wallets, report, recent] = await Promise.all([
    listWallets(userId),
    getDashboardSummary(userId),
    listTransactions(userId, { limit: 5 }),
  ]);

  const holidaySeason = getHolidaySeason();
  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);
  const positiveWalletTotal = wallets.reduce((sum, w) => sum + Math.max(0, w.balance), 0);
  const savingsRate = calcSavingsRate(report.summary.income, report.summary.expense);
  const savingsBarWidth = savingsRate === null ? 0 : Math.max(0, Math.min(100, savingsRate));
  const netPositive = report.summary.net >= 0;

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Editorial Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-editorial text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
              Tổng quan
            </h1>
            <SeasonalBadge season={holidaySeason} />
          </div>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Tình hình số dư và dòng tiền tháng này
          </p>
        </div>
        <Link
          href="/reports"
          className="btn-luxury-secondary inline-flex min-h-10 shrink-0 touch-manipulation items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[var(--text)] sm:text-sm"
        >
          <span>Báo cáo</span>
          <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </Link>
      </header>

      {/* Top Bento Row: Sculpted Hero Wealth Card + Wallets Quick Ledger */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <section
          data-holiday={holidaySeason ?? undefined}
          className="hero-wealth-surface relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-5 text-white sm:p-7 lg:col-span-7"
        >
          <HeroDecoration season={holidaySeason} variant="hero" />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white/95 ring-1 ring-white/15 backdrop-blur-md">
                <Wallet className="h-3.5 w-3.5 text-white/85" />
                <span>Tổng số dư · {wallets.length} ví đang dùng</span>
              </div>
              <PrivacyToggleButton variant="hero" />
            </div>

            <div className="mt-5 sm:mt-6">
              <p className="text-[2rem] leading-[1.08] font-semibold tracking-tight tabular-nums sm:text-[2.75rem]">
                <BalanceAmount amount={totalBalance} />
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-white/75">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-medium text-white/90 ring-1 ring-white/12 tabular-nums">
                  {netPositive ? 'Ròng tháng này +' : 'Ròng tháng này '}
                  {formatVnd(report.summary.net)}
                </span>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-6 border-t border-white/12 pt-4 sm:mt-8">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#e5cf9f] to-white transition-all duration-500"
                style={{ width: `${savingsBarWidth}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs font-medium text-white/80">
              <span className="tabular-nums">
                Tỉ lệ tiết kiệm: {savingsRate === null ? '—' : `${savingsRate}%`}
              </span>
              <Link
                href="/wallets"
                className="group inline-flex min-h-9 touch-manipulation items-center gap-1.5 py-1 text-white underline-offset-4 hover:underline"
              >
                <span>Quản lý ví</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </section>

        <section className="card-surface flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--border)] p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
                Ví của bạn
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Phân bổ số dư theo từng tài khoản
              </p>
            </div>
            <Link
              href="/wallets"
              className="inline-flex min-h-9 items-center text-xs font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400"
            >
              Xem tất cả
            </Link>
          </div>

          {wallets.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Chưa có ví nào"
                description="Tạo ví đầu tiên để bắt đầu theo dõi số dư."
              />
            </div>
          ) : (
            <ul className="mt-4 space-y-2">
              {wallets.slice(0, 4).map((w) => {
                const Icon = WALLET_ICON_MAP[w.type];
                const sharePercent =
                  positiveWalletTotal > 0 && w.balance > 0
                    ? Math.max(4, Math.min(100, Math.round((w.balance / positiveWalletTotal) * 100)))
                    : 0;
                return (
                  <li
                    key={w.id}
                    className="rounded-xl px-2.5 py-2 transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/60 dark:bg-accent-950/70 dark:text-accent-300 dark:ring-accent-800/50">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-medium text-[var(--text)]">
                            {w.name}
                          </span>
                          <span className="block text-[11px] text-[var(--muted)]">
                            {WALLET_TYPE_SHORT[w.type]}
                          </span>
                        </div>
                      </div>
                      <BalanceAmount
                        amount={w.balance}
                        className="shrink-0 text-sm font-semibold text-[var(--text)] tabular-nums"
                      />
                    </div>
                    {sharePercent > 0 && (
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                        <div
                          className="h-full rounded-full bg-accent-700/75 dark:bg-accent-400/75"
                          style={{ width: `${sharePercent}%` }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Middle KPI Strip: 2-col on phone, 3-col on tablet & desktop */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="card-surface flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/12 sm:h-11 sm:w-11 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-400/15">
            <ArrowDownLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--muted)]">Thu tháng này</p>
            <p className="mt-1 truncate text-base font-semibold tracking-tight text-[var(--text)] tabular-nums sm:text-[1.35rem]">
              {formatVnd(report.summary.income)}
            </p>
          </div>
        </div>

        <div className="card-surface flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-600/12 sm:h-11 sm:w-11 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-400/15">
            <ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--muted)]">Chi tháng này</p>
            <p className="mt-1 truncate text-base font-semibold tracking-tight text-[var(--text)] tabular-nums sm:text-[1.35rem]">
              {formatVnd(report.summary.expense)}
            </p>
          </div>
        </div>

        <div className="card-surface col-span-2 flex min-w-0 items-center gap-3.5 rounded-2xl border border-[var(--border)] p-4 sm:col-span-1 sm:gap-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--text-secondary)] ring-1 ring-[var(--border)] sm:h-11 sm:w-11">
            <Scale className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--muted)]">Chênh lệch</p>
            <p
              className={`mt-1 truncate text-lg font-semibold tracking-tight tabular-nums sm:text-[1.35rem] ${
                report.summary.net > 0
                  ? 'text-[var(--income)]'
                  : report.summary.net < 0
                    ? 'text-[var(--expense)]'
                    : 'text-[var(--text)]'
              }`}
            >
              {report.summary.net > 0 ? '+' : ''}
              {formatVnd(report.summary.net)}
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Bento Row: Expense Donut Breakdown + Recent Transactions */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <section className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
                Chi theo danh mục tháng này
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">Top danh mục chi lớn nhất kỳ này</p>
            </div>
            <Link
              href="/reports"
              className="inline-flex min-h-9 items-center text-xs font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400"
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
            <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-[208px_minmax(0,1fr)] sm:items-center">
              <DynamicExpenseDonut
                items={report.expenseChartSlices}
                centerLabel={formatVnd(report.summary.expense)}
                compact
              />
              <ul className="space-y-3.5 text-sm">
                {report.expenseByCategory.slice(0, 5).map((item) => (
                  <li key={item.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2.5 text-[var(--text)]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-[var(--surface)]"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate font-medium">{item.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="hidden text-xs text-[var(--muted)] sm:inline">
                          {formatVnd(item.amount)}
                        </span>
                        <span className="min-w-[3rem] text-right font-semibold text-[var(--text)]">
                          {item.percent}%
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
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

        <section className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
                Giao dịch gần nhất
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">Chạm vào từng dòng để xem chi tiết</p>
            </div>
            <Link
              href="/transactions"
              className="inline-flex min-h-9 items-center text-xs font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400"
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
            <RecentTransactionsList items={recent.items} />
          )}
        </section>
      </div>
    </div>
  );
}
