'use client';

import { BarChart3, LayoutDashboard, ListOrdered, LogOut, Plus, Tags, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { CategoryDto } from '@/features/categories/schema';
import { TransactionFormSheet } from '@/features/transactions/components/transaction-form-sheet';
import type { WalletDto } from '@/features/wallets/schema';
import { authClient } from '@/lib/auth-client';

interface AppShellProps {
  children: React.ReactNode;
  wallets: WalletDto[];
  categories: CategoryDto[];
  defaultWalletId: string | null;
}

const NAV_ITEMS = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/transactions', label: 'Giao dịch', icon: ListOrdered },
  { href: '/reports', label: 'Báo cáo', icon: BarChart3 },
  { href: '/wallets', label: 'Ví', icon: Wallet },
];

export function AppShell({ children, wallets, categories, defaultWalletId }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);

  async function onSignOut() {
    await authClient.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:flex md:pb-0">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:flex md:flex-col">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="text-xl font-bold text-teal-700">Monetra</span>
        </div>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Thêm giao dịch
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 space-y-1 px-3">
          {[...NAV_ITEMS, { href: '/categories', label: 'Danh mục', icon: Tags }].map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  active ? 'bg-teal-50 text-teal-800' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <Link href="/" className="text-lg font-bold text-teal-700">
          Monetra
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/categories"
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              pathname === '/categories'
                ? 'bg-teal-50 text-teal-800'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Tags className="h-4 w-4" />
            Danh mục
          </Link>
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 md:px-8 md:py-7">{children}</main>

      {/* Mobile floating add button */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        aria-label="Thêm giao dịch"
        className="fixed right-4 bottom-20 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg hover:bg-teal-800 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${
                active ? 'text-teal-700' : 'text-slate-600'
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <TransactionFormSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        wallets={wallets}
        categories={categories}
        defaultWalletId={defaultWalletId}
      />
    </div>
  );
}
