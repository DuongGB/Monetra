'use client';

import {
  BarChart3,
  BookOpen,
  ChevronRight,
  CircleHelp,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Tags,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { PrivacyToggleButton } from '@/components/balance-amount';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { Dialog } from '@/components/ui/dialog';
import { useUserPreferences } from '@/components/user-preferences-provider';
import { AssistantChat } from '@/features/assistant/components/assistant-chat';
import type { CategoryDto } from '@/features/categories/schema';
import { ACCENT_COLORS, type DefaultTransactionType } from '@/features/settings/schema';
import { TransactionFormSheet } from '@/features/transactions/components/transaction-form-sheet';
import { EMPTY_LAST_USED_CATEGORY_IDS } from '@/features/transactions/defaults';
import type { LastUsedCategoryIds } from '@/features/transactions/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { clearAccentVariables, getAccentShadeStyleVars } from '@/lib/accent-palettes';
import { APP_META } from '@/lib/app-meta';
import { authClient } from '@/lib/auth-client';
import type { HolidaySeason } from '@/lib/holiday-season';
import { bindNotificationAccount, reconcileNotificationAccount, prepareNotificationSignOut } from '@/features/notifications/client';
import { NotificationBell } from '@/features/notifications/components/notification-bell';

interface AppShellProps {
  viewerId: string;
  children: React.ReactNode;
  wallets: WalletOptionDto[];
  categories: CategoryDto[];
  lastUsedWalletId: string | null;
  lastUsedCategoryIds?: LastUsedCategoryIds;
  defaultTransactionType: DefaultTransactionType;
  holidaySeason?: HolidaySeason | null;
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

const PRIMARY_TABS = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/transactions', label: 'Giao dịch', icon: ListOrdered },
  { href: '/reports', label: 'Báo cáo', icon: BarChart3 },
  { href: '/wallets', label: 'Ví', icon: Wallet },
];

const FINANCE_NAV_ITEMS = [
  ...PRIMARY_TABS,
  { href: '/categories', label: 'Danh mục', icon: Tags },
];

const UTILITY_NAV_ITEMS = [
  { href: '/guide', label: 'Hướng dẫn', icon: BookOpen },
  { href: '/settings', label: 'Cài đặt', icon: Settings },
];

const MOBILE_UTILITY_ITEMS = [
  {
    href: '/categories',
    label: 'Danh mục & nguồn thu',
    description: 'Quản lý phân loại thu chi và ghi chú nhanh',
    icon: Tags,
  },
  {
    href: '/guide',
    label: 'Hướng dẫn sử dụng',
    description: 'Mẹo ghi chép nhanh và câu hỏi thường gặp',
    icon: CircleHelp,
  },
  {
    href: '/settings',
    label: 'Cài đặt',
    description: 'Hồ sơ, bảo mật, màu nhấn và mặc định',
    icon: Settings,
  },
];

export function AppShell({
  viewerId,
  children,
  wallets,
  categories,
  lastUsedWalletId,
  lastUsedCategoryIds = EMPTY_LAST_USED_CATEGORY_IDS,
  defaultTransactionType,
  holidaySeason,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { preferences } = useUserPreferences();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    bindNotificationAccount(viewerId);
    const reconcile = () => { void reconcileNotificationAccount().catch(() => {}); };
    reconcile();
    window.addEventListener('focus', reconcile);
    window.addEventListener('monetra-native-ready', reconcile);
    return () => { window.removeEventListener('focus', reconcile); window.removeEventListener('monetra-native-ready', reconcile); };
  }, [viewerId]);

  const effectiveDefaultWalletId = preferences.defaultWalletId ?? lastUsedWalletId;
  const effectiveDefaultTransactionType =
    preferences.defaultTransactionType ?? defaultTransactionType;
  const accentStyle = useMemo(
    () => getAccentShadeStyleVars(preferences.accentColor),
    [preferences.accentColor],
  );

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
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        toggleSidebar();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar]);

  const isOnUtilityRoute =
    pathname === '/categories' || pathname === '/guide' || pathname === '/settings';

  async function confirmSignOut() {
    setSigningOut(true);
    try {
      await prepareNotificationSignOut();
      const res = await authClient.signOut();
      if (res?.error) {
        toast.error('Không thể đăng xuất. Vui lòng thử lại.');
        return;
      }
      try {
        window.localStorage.removeItem('monetra-accent');
      } catch {
        // Ignore storage write errors
      }
      delete document.documentElement.dataset.accent;
      for (const color of ACCENT_COLORS) {
        document.documentElement.classList.remove(`accent-${color}`);
      }
      clearAccentVariables(document.documentElement);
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
    <div
      data-accent={preferences.accentColor}
      style={accentStyle}
      className="app-canvas-bg min-h-[100dvh] overflow-x-clip pb-[calc(5.5rem+var(--safe-bottom))] text-[var(--text)] md:flex md:min-h-screen md:pb-0"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-xl focus:bg-[var(--surface-elevated)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--text)] focus:shadow-lg focus:ring-2 focus:ring-accent-700"
      >
        Chuyển đến nội dung chính
      </a>

      {/* Tablet Icon-Rail (md) / Desktop Full Sidebar (lg+) */}
      <aside
        aria-hidden={sidebarHidden}
        inert={sidebarHidden}
        className={`hidden shrink-0 overflow-hidden bg-[var(--surface)] transition-[width,opacity] duration-200 ease-out md:sticky md:top-0 md:flex md:h-screen md:flex-col ${
          sidebarHidden
            ? 'pointer-events-none w-0 border-r-0 opacity-0'
            : tabletExpanded
              ? 'w-[264px] border-r border-[var(--border)] opacity-100 lg:w-[268px]'
              : 'w-[82px] border-r border-[var(--border)] opacity-100 lg:w-[268px]'
        }`}
      >
        {/* Top brand bar */}
        <div
          className={`flex items-center pt-6 pb-5 ${
            tabletExpanded
              ? 'justify-between px-4'
              : 'flex-col gap-3 px-3 lg:flex-row lg:justify-between lg:px-4'
          }`}
        >
          <Link
            href="/"
            tabIndex={sidebarHidden ? -1 : undefined}
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
          >
            {tabletExpanded ? (
              <BrandLogo season={holidaySeason} />
            ) : (
              <>
                <span className="lg:hidden">
                  <BrandLogo markOnly season={holidaySeason} />
                </span>
                <span className="hidden lg:inline-flex">
                  <BrandLogo season={holidaySeason} />
                </span>
              </>
            )}
          </Link>

          <div className="flex items-center gap-1">
            <span className={tabletExpanded ? 'inline-flex' : 'hidden lg:inline-flex'}>
              <PrivacyToggleButton variant="icon" size="sm" />
            </span>
            <span className={tabletExpanded ? 'inline-flex' : 'hidden lg:inline-flex'}>
              <NotificationBell
                viewerId={viewerId}
                size="sm"
                variant="ghost"
                align="left"
                tabIndex={sidebarHidden ? -1 : undefined}
              />
            </span>

            {/* Tablet expand / collapse rail toggle */}
            <button
              type="button"
              onClick={() => setTabletExpanded((v) => !v)}
              tabIndex={sidebarHidden ? -1 : undefined}
              aria-label={tabletExpanded ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên'}
              title={tabletExpanded ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 lg:hidden dark:focus-visible:ring-accent-400"
            >
              {tabletExpanded ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>

            {/* Desktop hide sidebar toggle */}
            <button
              type="button"
              onClick={toggleSidebar}
              tabIndex={sidebarHidden ? -1 : undefined}
              aria-label="Ẩn thanh bên"
              title="Ẩn thanh bên (Ctrl+B)"
              className="hidden h-9 w-9 items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 lg:inline-flex dark:focus-visible:ring-accent-400"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Primary Quick-Add CTA */}
        <div className={tabletExpanded ? 'px-4 pb-5' : 'px-3 pb-5 lg:px-4'}>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            tabIndex={sidebarHidden ? -1 : undefined}
            aria-label="Thêm giao dịch"
            title="Thêm giao dịch"
            className={`btn-luxury-primary flex w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900 ${
              tabletExpanded ? 'h-11 px-4' : 'h-11 px-0 lg:px-4'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0 stroke-[2.4]" />
            <span className={tabletExpanded ? 'inline' : 'sr-only lg:not-sr-only lg:inline'}>
              Thêm giao dịch
            </span>
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav
          aria-label="Điều hướng chính"
          className={`flex-1 space-y-5 overflow-y-auto ${tabletExpanded ? 'px-3' : 'px-2.5 lg:px-3'}`}
        >
          <div className="space-y-1">
            <p
              className={`px-3 pb-1 text-[11px] font-semibold tracking-[0.08em] text-[var(--muted)] uppercase ${
                tabletExpanded ? 'block' : 'hidden lg:block'
              }`}
            >
              Tài chính
            </p>
            {FINANCE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  tabIndex={sidebarHidden ? -1 : undefined}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  className={`group relative flex min-h-11 items-center rounded-xl text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                    tabletExpanded
                      ? 'gap-3 px-3.5 py-2.5'
                      : 'justify-center px-0 py-2.5 lg:justify-start lg:gap-3 lg:px-3.5'
                  } ${
                    active
                      ? 'bg-accent-50 text-accent-900 ring-1 ring-accent-200/70 dark:bg-accent-950/65 dark:text-accent-300 dark:ring-accent-800/60'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r-full bg-accent-800 dark:bg-accent-400"
                    />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      active
                        ? 'text-accent-800 dark:text-accent-400'
                        : 'text-[var(--muted)] group-hover:text-[var(--text)]'
                    }`}
                  />
                  <span className={tabletExpanded ? 'inline' : 'sr-only lg:not-sr-only lg:inline'}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="space-y-1">
            <div
              aria-hidden="true"
              className={`mx-2 border-t border-[var(--border)] ${
                tabletExpanded ? 'hidden' : 'mb-3 block lg:hidden'
              }`}
            />
            <p
              className={`px-3 pb-1 text-[11px] font-semibold tracking-[0.08em] text-[var(--muted)] uppercase ${
                tabletExpanded ? 'block' : 'hidden lg:block'
              }`}
            >
              Tiện ích
            </p>
            {UTILITY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  tabIndex={sidebarHidden ? -1 : undefined}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  className={`group relative flex min-h-11 items-center rounded-xl text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                    tabletExpanded
                      ? 'gap-3 px-3.5 py-2.5'
                      : 'justify-center px-0 py-2.5 lg:justify-start lg:gap-3 lg:px-3.5'
                  } ${
                    active
                      ? 'bg-accent-50 text-accent-900 ring-1 ring-accent-200/70 dark:bg-accent-950/65 dark:text-accent-300 dark:ring-accent-800/60'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r-full bg-accent-800 dark:bg-accent-400"
                    />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      active
                        ? 'text-accent-800 dark:text-accent-400'
                        : 'text-[var(--muted)] group-hover:text-[var(--text)]'
                    }`}
                  />
                  <span className={tabletExpanded ? 'inline' : 'sr-only lg:not-sr-only lg:inline'}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom Dock */}
        <div
          className={`space-y-3 border-t border-[var(--border)] ${
            tabletExpanded ? 'p-4' : 'flex flex-col items-center p-3 lg:block lg:p-4'
          }`}
        >
          <div className={tabletExpanded ? 'block' : 'hidden lg:block'}>
            <ThemeToggle variant="segmented" />
          </div>
          {!tabletExpanded && (
            <div className="flex flex-col items-center gap-2 lg:hidden">
              <PrivacyToggleButton variant="icon" size="sm" />
              <ThemeToggle variant="icon" size="sm" />
            </div>
          )}

          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            tabIndex={sidebarHidden ? -1 : undefined}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className={`flex min-h-10 items-center rounded-xl text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
              tabletExpanded
                ? 'w-full gap-3 px-3 py-2'
                : 'h-10 w-10 justify-center lg:w-full lg:justify-start lg:gap-3 lg:px-3 lg:py-2'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className={tabletExpanded ? 'inline' : 'sr-only lg:not-sr-only lg:inline'}>
              Đăng xuất
            </span>
          </button>

          <div
            className={`items-center justify-between border-t border-[var(--border)] px-3 pt-2.5 text-[11px] text-[var(--muted)] ${
              tabletExpanded ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <span className="font-medium tabular-nums">{APP_META.version}</span>
            <span>bởi {APP_META.author}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar — clean iOS translucent chrome with generous 40px+ touch targets */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/84 px-4 pt-[calc(0.6rem+var(--safe-top))] pb-2.5 backdrop-blur-xl md:hidden">
        <Link
          href="/"
          className="shrink-0 touch-manipulation rounded-xl py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
        >
          <BrandLogo size="sm" season={holidaySeason} />
        </Link>
        <div className="flex items-center gap-2">
          <PrivacyToggleButton variant="icon" size="sm" />
          <NotificationBell viewerId={viewerId} size="sm" variant="surface" align="right" />
          <ThemeToggle variant="icon" size="sm" />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu tiện ích"
            aria-haspopup="dialog"
            aria-expanded={mobileMenuOpen}
            className={`relative inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl border transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
              isOnUtilityRoute
                ? 'border-accent-300 bg-accent-50 text-accent-900 dark:border-accent-800 dark:bg-accent-950/70 dark:text-accent-300'
                : 'btn-luxury-secondary text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <Menu className="h-[18px] w-[18px]" />
            {isOnUtilityRoute && (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-accent-700 dark:bg-accent-400"
              />
            )}
          </button>
        </div>
      </header>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop / Tablet compact top bar when sidebar is hidden */}
        {sidebarHidden && (
          <header className="sticky top-0 z-20 hidden items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/85 px-6 py-3 backdrop-blur-xl md:flex">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Hiện thanh bên"
                title="Hiện thanh bên (Ctrl+B)"
                className="btn-luxury-secondary inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <Link
                href="/"
                className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
              >
                <BrandLogo size="sm" season={holidaySeason} />
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <PrivacyToggleButton variant="icon" />
              <NotificationBell viewerId={viewerId} size="md" variant="surface" align="right" />
              <ThemeToggle variant="icon" />
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="btn-luxury-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
              >
                <Plus className="h-4 w-4 stroke-[2.4]" />
                Thêm giao dịch
              </button>
            </div>
          </header>
        )}

        {/* Main Content */}
        <main
          id="main-content"
          className="animate-page-in mx-auto w-full min-w-0 max-w-[1260px] flex-1 px-4 py-5 sm:px-6 md:px-7 md:py-7 lg:px-10 lg:py-9"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar with elevated center quick-add action */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-end border-t border-[var(--border)] bg-[var(--surface)]/88 px-1.5 pt-1.5 pb-[calc(0.5rem+var(--safe-bottom))] shadow-[0_-6px_28px_-14px_rgba(24,22,20,0.18)] backdrop-blur-xl md:hidden dark:shadow-[0_-10px_32px_-14px_rgba(0,0,0,0.75)]"
      >
        {PRIMARY_TABS.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-12 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors active:opacity-70 ${
                active
                  ? 'text-accent-800 dark:text-accent-400'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-accent-50 ring-1 ring-accent-200/70 dark:bg-accent-950/80 dark:ring-accent-800/60' : ''
                }`}
              >
                <Icon className={`h-[18px] w-[18px] ${active ? 'stroke-[2.2]' : 'stroke-[1.8]'}`} />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <div className="flex flex-col items-center justify-center pb-1">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Thêm giao dịch"
            className="btn-luxury-primary flex h-12 w-12 touch-manipulation items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
          >
            <Plus className="h-6 w-6 stroke-[2.5]" />
          </button>
        </div>

        {PRIMARY_TABS.slice(2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-12 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors active:opacity-70 ${
                active
                  ? 'text-accent-800 dark:text-accent-400'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-accent-50 ring-1 ring-accent-200/70 dark:bg-accent-950/80 dark:ring-accent-800/60' : ''
                }`}
              >
                <Icon className={`h-[18px] w-[18px] ${active ? 'stroke-[2.2]' : 'stroke-[1.8]'}`} />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Mobile Utility Bottom Sheet (iOS inset-grouped list) */}
      <Dialog
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Tiện ích & Tài khoản"
        size="sm"
        mobileSheet
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {MOBILE_UTILITY_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-14 touch-manipulation items-center justify-between gap-3 px-4 py-3 transition-colors active:bg-[var(--surface-subtle)] ${
                    active ? 'bg-accent-50/70 dark:bg-accent-950/40' : 'hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active
                          ? 'bg-accent-100 text-accent-900 dark:bg-accent-950 dark:text-accent-300'
                          : 'bg-[var(--surface-subtle)] text-[var(--muted)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-semibold ${
                          active ? 'text-accent-900 dark:text-accent-300' : 'text-[var(--text)]'
                        }`}
                      >
                        {item.label}
                      </p>
                      <p className="truncate text-xs text-[var(--muted)]">{item.description}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setSignOutOpen(true);
            }}
            className="flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50/70 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100/80 active:scale-[0.98] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
          >
            <LogOut className="h-4 w-4" />
            <span>Đăng xuất</span>
          </button>

          <p className="pt-1 text-center text-xs text-[var(--muted)]">
            {APP_META.name} <span className="tabular-nums">{APP_META.version}</span> · bởi{' '}
            {APP_META.author}
          </p>
        </div>
      </Dialog>

      <AssistantChat viewerId={viewerId} suppressed={sheetOpen || signOutOpen || mobileMenuOpen} />

      <TransactionFormSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        wallets={wallets}
        categories={categories}
        defaultWalletId={effectiveDefaultWalletId}
        defaultCategoryIds={lastUsedCategoryIds}
        defaultTransactionType={effectiveDefaultTransactionType}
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
