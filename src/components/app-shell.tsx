'use client';

import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Tags,
  Wallet,
  X,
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
import {
  bindNotificationAccount,
  prepareNotificationSignOut,
  reconcileNotificationAccount,
} from '@/features/notifications/client';
import { NotificationBell } from '@/features/notifications/components/notification-bell';
import { ACCENT_COLORS, type DefaultTransactionType } from '@/features/settings/schema';
import { TransactionFormSheet } from '@/features/transactions/components/transaction-form-sheet';
import { EMPTY_LAST_USED_CATEGORY_IDS } from '@/features/transactions/defaults';
import type { LastUsedCategoryIds } from '@/features/transactions/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { clearAccentVariables, getAccentShadeStyleVars } from '@/lib/accent-palettes';
import { APP_META } from '@/lib/app-meta';
import { authClient } from '@/lib/auth-client';
import type { HolidaySeason } from '@/lib/holiday-season';

interface AppShellProps {
  viewerId: string;
  viewerName?: string;
  viewerEmail?: string;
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

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function subscribeSidebarCollapsed(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === SIDEBAR_STORAGE_KEY || e.key === null) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('SIDEBAR_EVENT', callback);
  };
}

function getUserInitials(name?: string, email?: string): string {
  const trimmed = name?.trim();
  if (trimmed) {
    const parts = trimmed.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
    }
    return trimmed.slice(0, 2).toUpperCase();
  }
  const emailHead = email?.split('@')[0]?.trim();
  if (emailHead) {
    return emailHead.slice(0, 2).toUpperCase();
  }
  return 'MN';
}

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const PRIMARY_TABS = [
  { href: '/', label: 'Tổng quan', keywords: 'tong quan dashboard home', icon: LayoutDashboard },
  {
    href: '/transactions',
    label: 'Giao dịch',
    keywords: 'giao dich thu chi transactions',
    icon: ListOrdered,
  },
  {
    href: '/reports',
    label: 'Báo cáo',
    keywords: 'bao cao phan tich bieu do analytics reports',
    icon: BarChart3,
  },
  { href: '/wallets', label: 'Ví', keywords: 'vi ngan hang the wallets', icon: Wallet },
];

const FINANCE_NAV_ITEMS = [
  ...PRIMARY_TABS,
  {
    href: '/categories',
    label: 'Danh mục',
    keywords: 'danh muc phan loai categories',
    icon: Tags,
  },
];

const UTILITY_NAV_ITEMS = [
  { href: '/guide', label: 'Hướng dẫn', keywords: 'huong dan tro giup guide help', icon: BookOpen },
  {
    href: '/settings',
    label: 'Cài đặt',
    keywords: 'cai dat ho so bao mat settings',
    icon: Settings,
  },
];

const ALL_NAV_ITEMS = [...FINANCE_NAV_ITEMS, ...UTILITY_NAV_ITEMS];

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
  viewerName,
  viewerEmail,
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
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    bindNotificationAccount(viewerId);
    const reconcile = () => {
      void reconcileNotificationAccount().catch(() => {});
    };
    reconcile();
    window.addEventListener('focus', reconcile);
    window.addEventListener('monetra-native-ready', reconcile);
    return () => {
      window.removeEventListener('focus', reconcile);
      window.removeEventListener('monetra-native-ready', reconcile);
    };
  }, [viewerId]);

  const effectiveDefaultWalletId = preferences.defaultWalletId ?? lastUsedWalletId;
  const effectiveDefaultTransactionType =
    preferences.defaultTransactionType ?? defaultTransactionType;
  const accentStyle = useMemo(
    () => getAccentShadeStyleVars(preferences.accentColor),
    [preferences.accentColor],
  );

  const desktopCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    readSidebarCollapsed,
    () => false,
  );

  const setDesktopCollapsed = useCallback((collapsed: boolean) => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }, []);

  const toggleDesktopSidebar = useCallback(() => {
    setDesktopCollapsed(!desktopCollapsed);
  }, [desktopCollapsed, setDesktopCollapsed]);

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
        toggleDesktopSidebar();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleDesktopSidebar]);

  const normalizedSearch = normalizeQuery(navSearch);
  const filteredFinanceItems = useMemo(() => {
    if (!normalizedSearch) return FINANCE_NAV_ITEMS;
    return FINANCE_NAV_ITEMS.filter(
      (item) =>
        normalizeQuery(item.label).includes(normalizedSearch) ||
        item.keywords.includes(normalizedSearch),
    );
  }, [normalizedSearch]);

  const filteredUtilityItems = useMemo(() => {
    if (!normalizedSearch) return UTILITY_NAV_ITEMS;
    return UTILITY_NAV_ITEMS.filter(
      (item) =>
        normalizeQuery(item.label).includes(normalizedSearch) ||
        item.keywords.includes(normalizedSearch),
    );
  }, [normalizedSearch]);

  const firstMatchedItem = useMemo(() => {
    if (!normalizedSearch) return null;
    return (
      ALL_NAV_ITEMS.find(
        (item) =>
          normalizeQuery(item.label).includes(normalizedSearch) ||
          item.keywords.includes(normalizedSearch),
      ) ?? null
    );
  }, [normalizedSearch]);

  const displayName = viewerName?.trim() || 'Tài khoản';
  const initials = getUserInitials(viewerName, viewerEmail);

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

  // Reusable expanded sidebar content (used on desktop expanded & tablet expanded)
  const renderExpandedSidebar = (onCollapse: () => void, collapseTitle: string) => (
    <aside className="glass-sidebar flex h-full w-[232px] flex-col overflow-hidden rounded-[24px] transition-all duration-300">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-4 pb-2.5">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-500/15 ring-1 ring-accent-400/35 shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--accent-400)_50%,transparent)]">
            <span className="scale-[0.82]">
              <BrandLogo markOnly size="sm" season={holidaySeason} />
            </span>
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.9375rem] leading-tight font-semibold tracking-tight text-[var(--text)]">
              {APP_META.name}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-medium text-[var(--muted)]">
              Tài chính cá nhân
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={onCollapse}
          aria-label="Thu gọn thanh bên"
          title={collapseTitle}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:hover:bg-white/[0.10]"
        >
          <PanelLeftClose className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick Jump Search Pill */}
      <div className="px-3.5 pb-2.5">
        <div className="glass-search-pill flex h-8.5 items-center gap-2 rounded-full px-3">
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
          <input
            type="text"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && firstMatchedItem) {
                e.preventDefault();
                router.push(firstMatchedItem.href);
                setNavSearch('');
              } else if (e.key === 'Escape' && navSearch) {
                setNavSearch('');
              }
            }}
            placeholder="Đi tới mục..."
            aria-label="Tìm nhanh điều hướng"
            className="w-full min-w-0 bg-transparent text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          {navSearch && (
            <button
              type="button"
              onClick={() => setNavSearch('')}
              aria-label="Xóa tìm kiếm"
              className="inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-black/10 hover:text-[var(--text)] dark:hover:bg-white/15"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Add CTA */}
      <div className="px-3.5 pb-3">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="btn-luxury-primary flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
        >
          <Plus className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
          <span>Thêm giao dịch</span>
        </button>
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Điều hướng chính" className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-2.5 pb-2">
        {filteredFinanceItems.length > 0 && (
          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
              Tài chính
            </p>
            {filteredFinanceItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <div key={item.href} className="relative">
                  {active && (
                    <span
                      aria-hidden="true"
                      className="glass-accent-dot absolute top-2 bottom-2 -left-2.5 w-[3px] rounded-r-full"
                    />
                  )}
                  <Link
                    href={item.href}
                    onClick={() => setNavSearch('')}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex min-h-9 items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
                      active
                        ? 'glass-nav-pill-active font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-black/[0.045] hover:text-[var(--text)] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          active
                            ? 'text-slate-900'
                            : 'text-[var(--muted)] group-hover:text-[var(--text)]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="glass-accent-dot h-1.5 w-1.5 shrink-0 rounded-full"
                      />
                    )}
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        <div aria-hidden="true" className="glass-divider mx-2" />

        <div className="space-y-0.5">
          <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
            Tiện ích
          </p>
          {filteredUtilityItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <div key={item.href} className="relative">
                {active && (
                  <span
                    aria-hidden="true"
                    className="glass-accent-dot absolute top-2 bottom-2 -left-2.5 w-[3px] rounded-r-full"
                  />
                )}
                <Link
                  href={item.href}
                  onClick={() => setNavSearch('')}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex min-h-9 items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
                    active
                      ? 'glass-nav-pill-active font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-black/[0.045] hover:text-[var(--text)] dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        active
                          ? 'text-slate-900'
                          : 'text-[var(--muted)] group-hover:text-[var(--text)]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="glass-accent-dot h-1.5 w-1.5 shrink-0 rounded-full"
                    />
                  )}
                </Link>
              </div>
            );
          })}

          {!normalizedSearch && (
            <NotificationBell viewerId={viewerId} variant="sidebar" align="left" />
          )}

          {normalizedSearch &&
            filteredFinanceItems.length === 0 &&
            filteredUtilityItems.length === 0 && (
              <p className="px-3 py-3 text-center text-xs text-[var(--muted)]">
                Không tìm thấy mục phù hợp.
              </p>
            )}
        </div>
      </nav>

      {/* Bottom User Profile & Quick Controls Dock */}
      <div className="px-2.5 pt-1 pb-2.5">
        <div aria-hidden="true" className="glass-divider mx-1 mb-2" />

        {profileMenuOpen && (
          <div className="mb-2 space-y-2 rounded-2xl border border-[var(--border)] bg-white/45 p-2 backdrop-blur-md dark:bg-white/[0.05]">
            <ThemeToggle variant="segmented" />
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Ẩn / hiện số dư</span>
              <PrivacyToggleButton variant="icon" size="xs" />
            </div>
            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              className="flex min-h-8 w-full items-center gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Đăng xuất</span>
            </button>
            <div className="flex items-center justify-between border-t border-[var(--border)] px-1 pt-1.5 text-[10px] text-[var(--muted)]">
              <span className="font-medium tabular-nums">{APP_META.version}</span>
              <span>bởi {APP_META.author}</span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setProfileMenuOpen((v) => !v)}
          aria-expanded={profileMenuOpen}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-black/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:hover:bg-white/[0.08]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-400 via-accent-500 to-accent-700 text-[11px] font-bold text-white ring-2 ring-white/50 shadow-xs dark:ring-white/20">
              {initials}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-[var(--text)]">
                {displayName}
              </span>
              {viewerEmail && (
                <span className="block truncate text-[10px] text-[var(--muted)]">
                  {viewerEmail}
                </span>
              )}
            </span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[var(--muted)] transition-transform duration-200 ${
              profileMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>
    </aside>
  );

  // Reusable collapsed floating icon-rail pill (matches right-hand capsule in reference image)
  const renderCollapsedRail = (onExpand: () => void, expandTitle: string) => (
    <aside className="glass-sidebar flex h-full w-[56px] flex-col items-center overflow-hidden rounded-[28px] py-3 transition-all duration-300">
      {/* Brand Mark */}
      <button
        type="button"
        onClick={onExpand}
        aria-label="Mở rộng thanh bên"
        title={expandTitle}
        className="group relative flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-accent-500/15 ring-1 ring-accent-400/35 shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--accent-400)_50%,transparent)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
      >
        <span className="scale-[0.8]">
          <BrandLogo markOnly size="sm" season={holidaySeason} />
        </span>
      </button>

      {/* Quick Add */}
      <div className="mt-2.5 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Thêm giao dịch"
          title="Thêm giao dịch"
          className="btn-luxury-primary flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
        </button>
      </div>

      {/* Rail Navigation */}
      <nav
        aria-label="Điều hướng thu gọn"
        className="no-scrollbar mt-2.5 flex flex-1 flex-col items-center gap-1 overflow-y-auto px-1.5 py-2"
      >
        {FINANCE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
                active
                  ? 'glass-rail-orb-active'
                  : 'text-[var(--text-secondary)] hover:bg-black/[0.05] hover:text-[var(--text)] dark:hover:bg-white/[0.10]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {active && (
                <span
                  aria-hidden="true"
                  className="glass-accent-dot absolute top-0 right-0 h-1.5 w-1.5 rounded-full"
                />
              )}
            </Link>
          );
        })}

        <div aria-hidden="true" className="glass-divider my-1 w-6 shrink-0" />

        {UTILITY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
                active
                  ? 'glass-rail-orb-active'
                  : 'text-[var(--text-secondary)] hover:bg-black/[0.05] hover:text-[var(--text)] dark:hover:bg-white/[0.10]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {active && (
                <span
                  aria-hidden="true"
                  className="glass-accent-dot absolute top-0 right-0 h-1.5 w-1.5 rounded-full"
                />
              )}
            </Link>
          );
        })}

        <NotificationBell viewerId={viewerId} variant="sidebar-rail" align="left" />
      </nav>

      {/* Rail Bottom Dock */}
      <div className="mt-1.5 flex flex-col items-center gap-1.5">
        <PrivacyToggleButton variant="icon" size="xs" />
        <ThemeToggle variant="icon" size="xs" />
        <button
          type="button"
          onClick={() => setSignOutOpen(true)}
          aria-label="Đăng xuất"
          title={`Đăng xuất (${displayName})`}
          className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-accent-400 via-accent-500 to-accent-700 text-[11px] font-bold text-white ring-2 ring-white/50 shadow-xs transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:ring-white/25"
        >
          {initials}
        </button>
      </div>
    </aside>
  );

  return (
    <div
      data-accent={preferences.accentColor}
      style={accentStyle}
      className="app-canvas-bg min-h-[100dvh] overflow-x-clip pb-[calc(6rem+var(--safe-bottom))] text-[var(--text)] md:flex md:min-h-screen md:pb-0"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-xl focus:bg-[var(--surface-elevated)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--text)] focus:shadow-lg focus:ring-2 focus:ring-accent-700"
      >
        Chuyển đến nội dung chính
      </a>

      {/* Tablet Floating Glass Sidebar (md -> <lg) */}
      <div className="hidden shrink-0 md:sticky md:top-0 md:flex md:h-screen md:flex-col md:p-2.5 lg:hidden">
        {tabletExpanded
          ? renderExpandedSidebar(() => setTabletExpanded(false), 'Thu gọn thanh bên')
          : renderCollapsedRail(() => setTabletExpanded(true), 'Mở rộng thanh bên')}
      </div>

      {/* Desktop Floating Glass Sidebar (lg+) */}
      <div className="hidden shrink-0 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:p-3">
        {desktopCollapsed
          ? renderCollapsedRail(toggleDesktopSidebar, 'Mở rộng thanh bên (Ctrl+B)')
          : renderExpandedSidebar(toggleDesktopSidebar, 'Thu gọn thanh bên (Ctrl+B)')}
      </div>

      {/* Mobile Top Bar — Frosted Liquid Glass Chrome */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[var(--glass-border)] bg-[var(--surface)] px-4 pt-[calc(0.6rem+var(--safe-top))] pb-2.5 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl md:hidden dark:shadow-[0_8px_28px_-12px_rgba(0,0,0,0.65)]">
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
                ? 'border-accent-400/60 bg-accent-500/15 text-accent-900 dark:border-accent-400/50 dark:bg-accent-400/15 dark:text-accent-300'
                : 'btn-luxury-secondary text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <Menu className="h-[18px] w-[18px]" />
            {isOnUtilityRoute && (
              <span
                aria-hidden="true"
                className="glass-accent-dot absolute top-2 right-2 h-1.5 w-1.5 rounded-full"
              />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main
          id="main-content"
          className="animate-page-in mx-auto w-full min-w-0 max-w-[1260px] flex-1 px-4 py-5 sm:px-6 md:px-6 md:py-7 lg:px-9 lg:py-8"
        >
          {children}
        </main>
      </div>

      {/* Mobile Floating Glass Bottom Tab Bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-2.5 pb-[calc(0.5rem+var(--safe-bottom))] md:hidden">
        <nav
          aria-label="Điều hướng di động"
          className="glass-sidebar pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-end rounded-[26px] px-1.5 py-1.5"
        >
          {PRIMARY_TABS.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-12 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[11px] font-medium transition-colors active:opacity-70 ${
                  active
                    ? 'text-accent-800 dark:text-accent-300'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-all ${
                    active ? 'glass-nav-pill-active !text-slate-900' : ''
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] ${active ? 'stroke-[2.2]' : 'stroke-[1.8]'}`}
                  />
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
              className="btn-luxury-primary flex h-12 w-12 touch-manipulation items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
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
                className={`flex min-h-12 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[11px] font-medium transition-colors active:opacity-70 ${
                  active
                    ? 'text-accent-800 dark:text-accent-300'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-all ${
                    active ? 'glass-nav-pill-active !text-slate-900' : ''
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] ${active ? 'stroke-[2.2]' : 'stroke-[1.8]'}`}
                  />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Mobile Utility Bottom Sheet */}
      <Dialog
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Tiện ích & Tài khoản"
        size="sm"
        mobileSheet
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-400 via-accent-500 to-accent-700 text-xs font-bold text-white ring-2 ring-white/40">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--text)]">{displayName}</p>
              {viewerEmail && (
                <p className="truncate text-xs text-[var(--muted)]">{viewerEmail}</p>
              )}
            </div>
          </div>

          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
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
                    active
                      ? 'bg-accent-500/10 dark:bg-accent-400/12'
                      : 'hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active
                          ? 'bg-accent-500/15 text-accent-800 dark:bg-accent-400/20 dark:text-accent-300'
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
            className="flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-xl border border-rose-300/60 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-500/15 active:scale-[0.98] dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/20"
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
