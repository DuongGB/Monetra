'use client';

import { BarChart3, LayoutDashboard, ListOrdered, LogOut, Plus, Tags, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { AlertDialog } from '@/components/ui/alert-dialog';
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

const DESKTOP_NAV_ITEMS = [...NAV_ITEMS, { href: '/categories', label: 'Danh mục', icon: Tags }];

export function AppShell({ children, wallets, categories, defaultWalletId }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function confirmSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      setSignOutOpen(false);
      toast.success('Đã đăng xuất.');
      router.push('/login');
      router.refresh();
    } catch {
      toast.error('Không thể đăng xuất. Vui lòng thử lại.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7f9] pb-24 text-slate-900 md:flex md:pb-0 dark:bg-[#070b14] dark:text-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-[252px] shrink-0 border-r border-slate-200/80 bg-white md:sticky md:top-0 md:flex md:h-screen md:flex-col dark:border-slate-800/80 dark:bg-slate-900/95">
        <div className="flex items-center px-5 pt-6 pb-5">
          <Link
            href="/"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <BrandLogo />
          </Link>
        </div>

        <div className="px-4 pb-5">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-teal-900/15 transition-all hover:bg-teal-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:bg-teal-600 dark:hover:bg-teal-500 dark:focus-visible:ring-offset-slate-900"
          >
            <Plus className="h-4 w-4 stroke-[2.25]" />
            Thêm giao dịch
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 space-y-1 overflow-y-auto px-3">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  active
                    ? 'bg-teal-50/90 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-teal-700 dark:bg-teal-400"
                  />
                )}
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    active
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-200/70 p-4 dark:border-slate-800/80">
          <ThemeToggle variant="segmented" />
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md md:hidden dark:border-slate-800/80 dark:bg-slate-900/85">
        <Link
          href="/"
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <BrandLogo size="sm" />
        </Link>
        <div className="flex items-center gap-1.5">
          <Link
            href="/categories"
            aria-current={pathname === '/categories' ? 'page' : undefined}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
              pathname === '/categories'
                ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Tags className="h-4 w-4" />
            <span>Danh mục</span>
          </Link>
          <ThemeToggle variant="icon" />
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-5 sm:px-6 md:px-8 md:py-8">
        {children}
      </main>

      {/* Mobile floating add button */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        aria-label="Thêm giao dịch"
        className="fixed right-4 bottom-20 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg shadow-teal-950/25 transition-all hover:bg-teal-800 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 md:hidden dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 dark:focus-visible:ring-offset-slate-950"
      >
        <Plus className="h-6 w-6 stroke-[2.25]" />
      </button>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200/80 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-slate-800/80 dark:bg-slate-900/90"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-teal-50 dark:bg-teal-950/80' : ''
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span>{item.label}</span>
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

      <AlertDialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        onConfirm={confirmSignOut}
        title="Đăng xuất khỏi Monetra?"
        description="Phiên đăng nhập hiện tại trên thiết bị này sẽ kết thúc."
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại"
        variant="warning"
        pending={signingOut}
      />
    </div>
  );
}
