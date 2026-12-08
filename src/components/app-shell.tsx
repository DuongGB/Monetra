'use client';

import {
  BarChart3,
  BookOpen,
  CircleHelp,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Tags,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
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

const SIDEBAR_STORAGE_KEY = 'monetra-sidebar-hidden';
const SIDEBAR_EVENT = 'monetra-sidebar-change';

function readSidebarHidden(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function subscribeSidebarHidden(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === SIDEBAR_STORAGE_KEY || e.key === null) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

const NAV_ITEMS = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/transactions', label: 'Giao dịch', icon: ListOrdered },
  { href: '/reports', label: 'Báo cáo', icon: BarChart3 },
  { href: '/wallets', label: 'Ví', icon: Wallet },
];

const DESKTOP_NAV_ITEMS = [
  ...NAV_ITEMS,
  { href: '/categories', label: 'Danh mục', icon: Tags },
  { href: '/guide', label: 'Hướng dẫn', icon: BookOpen },
];

export function AppShell({ children, wallets, categories, defaultWalletId }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const sidebarHidden = useSyncExternalStore(
    subscribeSidebarHidden,
    readSidebarHidden,
    () => false,
  );

  const setSidebarHidden = useCallback((hidden: boolean) => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(hidden));
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarHidden(!sidebarHidden);
  }, [sidebarHidden, setSidebarHidden]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
          return;
        }
        e.preventDefault();
        toggleSidebar();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar]);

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
    <div className="min-h-[100dvh] overflow-x-clip bg-[#f8f7f4] pb-[calc(5.25rem+env(safe-area-inset-bottom))] text-stone-900 md:flex md:min-h-screen md:pb-0 dark:bg-[#0c0b0a] dark:text-stone-50">
      {/* Desktop / Tablet collapsible sidebar */}
      <aside
        aria-hidden={sidebarHidden}
        className={`hidden shrink-0 overflow-hidden bg-white transition-[width,opacity] duration-200 ease-out md:sticky md:top-0 md:flex md:h-screen md:flex-col dark:bg-stone-900/95 ${
          sidebarHidden
            ? 'pointer-events-none w-0 border-r-0 opacity-0'
            : 'w-[252px] border-r border-stone-200/80 opacity-100 dark:border-stone-800/80'
        }`}
      >
        <div className="flex w-[252px] items-center justify-between px-5 pt-6 pb-5">
          <Link
            href="/"
            tabIndex={sidebarHidden ? -1 : undefined}
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <BrandLogo />
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            tabIndex={sidebarHidden ? -1 : undefined}
            aria-label="Ẩn thanh bên"
            title="Ẩn thanh bên (Ctrl+B)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-stone-500 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        <div className="w-[252px] px-4 pb-5">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            tabIndex={sidebarHidden ? -1 : undefined}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-950/15 transition-all hover:bg-emerald-950 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:focus-visible:ring-offset-stone-900"
          >
            <Plus className="h-4 w-4 stroke-[2.25]" />
            Thêm giao dịch
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="w-[252px] flex-1 space-y-1 overflow-y-auto px-3">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                tabIndex={sidebarHidden ? -1 : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                  active
                    ? 'bg-emerald-50/90 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-emerald-900 dark:bg-emerald-400"
                  />
                )}
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    active
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-stone-400 group-hover:text-stone-700 dark:text-stone-500 dark:group-hover:text-stone-200'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="w-[252px] space-y-3 border-t border-stone-200/70 p-4 dark:border-stone-800/80">
          <ThemeToggle variant="segmented" />
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            tabIndex={sidebarHidden ? -1 : undefined}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100"
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200/80 bg-white/80 px-4 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5 backdrop-blur-xl md:hidden dark:border-stone-800/80 dark:bg-stone-950/80">
        <Link
          href="/"
          className="touch-manipulation rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <BrandLogo size="sm" />
        </Link>
        <div className="flex items-center gap-1.5">
          <Link
            href="/categories"
            aria-current={pathname === '/categories' ? 'page' : undefined}
            className={`inline-flex h-10 touch-manipulation items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
              pathname === '/categories'
                ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            <Tags className="h-4 w-4" />
            <span>Danh mục</span>
          </Link>
          <Link
            href="/guide"
            aria-current={pathname === '/guide' ? 'page' : undefined}
            aria-label="Hướng dẫn sử dụng"
            title="Hướng dẫn sử dụng"
            className={`inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl border shadow-2xs transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
              pathname === '/guide'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/70 dark:text-emerald-300'
                : 'border-stone-200/90 bg-white text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            <CircleHelp className="h-4 w-4" />
          </Link>
          <ThemeToggle variant="icon" />
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-600 shadow-2xs transition-all hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop / Tablet compact top bar when sidebar is hidden */}
        {sidebarHidden && (
          <header className="sticky top-0 z-20 hidden items-center justify-between border-b border-stone-200/80 bg-white/85 px-6 py-3 backdrop-blur-md md:flex dark:border-stone-800/80 dark:bg-stone-900/85">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Hiện thanh bên"
                title="Hiện thanh bên (Ctrl+B)"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-stone-200/90 bg-white px-3 text-sm font-medium text-stone-700 shadow-2xs transition-colors hover:bg-stone-50 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <Link
                href="/"
                className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <BrandLogo size="sm" />
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle variant="icon" />
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-900 px-3.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-emerald-950 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Plus className="h-4 w-4 stroke-[2.25]" />
                Thêm giao dịch
              </button>
            </div>
          </header>
        )}

        {/* Main content */}
        <main className="mx-auto w-full min-w-0 max-w-[1200px] flex-1 px-4 py-5 sm:px-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar with center quick-add action */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-end border-t border-stone-200/80 bg-white/85 px-1 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden dark:border-stone-800/80 dark:bg-stone-950/85"
      >
        {NAV_ITEMS.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-11 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors active:opacity-70 ${
                active
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-emerald-50 dark:bg-emerald-950/80' : ''
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <div className="flex flex-col items-center justify-center pb-0.5">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Thêm giao dịch"
            className="flex h-12 w-12 touch-manipulation items-center justify-center rounded-2xl bg-emerald-900 text-white shadow-md shadow-emerald-950/20 transition-transform hover:bg-emerald-950 active:scale-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 dark:bg-emerald-500 dark:text-stone-950 dark:shadow-emerald-500/20 dark:hover:bg-emerald-400 dark:focus-visible:ring-offset-stone-950"
          >
            <Plus className="h-6 w-6 stroke-[2.5]" />
          </button>
        </div>

        {NAV_ITEMS.slice(2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-11 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors active:opacity-70 ${
                active
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-emerald-50 dark:bg-emerald-950/80' : ''
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate">{item.label}</span>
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
