import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState } from '@/components/empty-state';
import { ExpenseDonut } from '@/features/reports/components/expense-donut';
import { getReportData } from '@/features/reports/service';
import { listTransactions } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { formatDateVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { getSessionUserId } from '@/lib/session';

export default async function DashboardPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [wallets, report, recent] = await Promise.all([
    listWallets(userId),
    getReportData(userId, { preset: 'this_month' }),
    listTransactions(userId, { limit: 5 }),
  ]);

  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Tổng quan</h1>
      </header>

      <section className="rounded-2xl bg-teal-700 p-5 text-white shadow-sm">
        <p className="text-sm text-teal-100">Tổng số dư ({wallets.length} ví đang dùng)</p>
        <p className="mt-1 text-3xl font-bold">{formatVnd(totalBalance)}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Thu tháng này</p>
          <p className="mt-1 text-xl font-bold text-green-700">{formatVnd(report.summary.income)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Chi tháng này</p>
          <p className="mt-1 text-xl font-bold text-red-700">{formatVnd(report.summary.expense)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Chênh lệch</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{formatVnd(report.summary.net)}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Chi theo danh mục tháng này</h2>
            <Link href="/reports" className="text-sm font-medium text-teal-700 hover:underline">
              Xem báo cáo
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
            <>
              <ExpenseDonut items={report.expenseChartSlices} />
              <ul className="mt-2 space-y-2 text-sm">
                {report.expenseByCategory.slice(0, 5).map((item) => (
                  <li key={item.categoryId} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatVnd(item.amount)} ({item.percent}%)
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Giao dịch gần nhất</h2>
            <Link href="/transactions" className="text-sm font-medium text-teal-700 hover:underline">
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
            <ul className="mt-4 divide-y divide-slate-100">
              {recent.items.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {tx.type === 'transfer'
                        ? `${tx.walletName} → ${tx.toWalletName}`
                        : tx.categoryName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateVi(tx.occurredAt)} · {tx.walletName}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      tx.type === 'income'
                        ? 'text-green-700'
                        : tx.type === 'expense'
                          ? 'text-red-700'
                          : 'text-slate-700'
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
