'use client';

import { Bell, CheckCheck, ChevronRight, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { InAppNotificationDto, NotificationInboxResponse } from '../contract';

interface NotificationBellProps {
  viewerId: string;
  size?: 'sm' | 'md';
  variant?: 'ghost' | 'surface' | 'sidebar' | 'sidebar-rail';
  align?: 'left' | 'right';
  tabIndex?: number;
}

const POPOVER_WIDTH = 352;
const VIEWPORT_MARGIN = 12;

function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function NotificationBell({
  viewerId,
  size = 'sm',
  variant = 'ghost',
  align = 'right',
  tabIndex,
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InAppNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number } | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const requestVersionRef = useRef(0);

  const fetchInbox = useCallback(async (showSpinner = false) => {
    const reqId = ++requestVersionRef.current;
    if (showSpinner) {
      setLoading(true);
      setError(null);
    }
    try {
      const response = await fetch('/api/notifications/inbox', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error('Không thể tải thông báo.');
      }
      const data = (await response.json()) as NotificationInboxResponse;
      if (reqId !== requestVersionRef.current) return;
      setError(null);
      setItems(data.items ?? []);
      setUnreadCount(Number(data.unreadCount ?? 0));
      setLoadedOnce(true);
    } catch {
      if (reqId !== requestVersionRef.current) return;
      setError('Không thể tải thông báo. Vui lòng thử lại.');
    } finally {
      if (reqId === requestVersionRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const updatePopoverPosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const isSidebarVariant = variant === 'sidebar' || variant === 'sidebar-rail';
    if (isSidebarVariant) {
      const left = Math.min(
        rect.right + 14,
        Math.max(VIEWPORT_MARGIN, window.innerWidth - POPOVER_WIDTH - VIEWPORT_MARGIN),
      );
      const estimatedHeight = 420;
      const top = Math.max(
        VIEWPORT_MARGIN,
        Math.min(rect.top - 12, window.innerHeight - estimatedHeight - VIEWPORT_MARGIN),
      );
      setPopoverCoords({ top, left });
      return;
    }
    const preferredLeft = align === 'left' ? rect.left : rect.right - POPOVER_WIDTH;
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - POPOVER_WIDTH - VIEWPORT_MARGIN);
    const left = Math.min(Math.max(VIEWPORT_MARGIN, preferredLeft), maxLeft);
    setPopoverCoords({ top: rect.bottom + 8, left });
  }, [align, variant]);

  useEffect(() => {
    let active = true;
    const load = () => {
      if (!active) return;
      void fetch('/api/notifications/inbox', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      })
        .then((response) => (response.ok ? (response.json() as Promise<NotificationInboxResponse>) : null))
        .then((data) => {
          if (!active || !data) return;
          setItems(data.items ?? []);
          setUnreadCount(Number(data.unreadCount ?? 0));
          setLoadedOnce(true);
        })
        .catch(() => {
          // Silent background refresh; opening the bell displays retry UI if needed.
        });
    };
    load();
    window.addEventListener('focus', load);
    return () => {
      active = false;
      window.removeEventListener('focus', load);
    };
  }, [viewerId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        popoverRef.current?.contains(target) ||
        sheetRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, updatePopoverPosition]);

  function handleToggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        updatePopoverPosition();
        void fetchInbox(!loadedOnce);
      }
      return next;
    });
  }

  async function handleItemClick(item: InAppNotificationDto) {
    setOpen(false);
    if (!item.readAt) {
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, readAt: nowIso } : row)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        const res = await fetch('/api/notifications/inbox/read', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item.id }),
        });
        if (res.ok) {
          const data = (await res.json()) as { unreadCount: number };
          setUnreadCount(Number(data.unreadCount ?? 0));
        }
      } catch {
        // Navigation still proceeds; next focus refresh reconciles state.
      }
    }
    router.push(item.href);
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    const nowIso = new Date().toISOString();
    const prevItems = items;
    const prevUnread = unreadCount;
    setItems((prev) => prev.map((row) => (row.readAt ? row : { ...row, readAt: nowIso })));
    setUnreadCount(0);
    try {
      const res = await fetch('/api/notifications/inbox/read', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error('failed');
      const data = (await res.json()) as { unreadCount: number };
      setUnreadCount(Number(data.unreadCount ?? 0));
    } catch {
      setItems(prevItems);
      setUnreadCount(prevUnread);
      setError('Không thể cập nhật trạng thái đã đọc.');
    } finally {
      setMarkingAll(false);
    }
  }

  const buttonClass =
    variant === 'sidebar'
      ? 'group relative flex min-h-9 w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[var(--text-secondary)] transition-all hover:bg-black/[0.045] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:hover:bg-white/[0.08]'
      : variant === 'sidebar-rail'
        ? 'group relative inline-flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-full text-[var(--text-secondary)] transition-all hover:bg-black/[0.05] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:hover:bg-white/[0.10]'
        : variant === 'surface'
          ? size === 'sm'
            ? 'btn-luxury-secondary relative inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400'
            : 'btn-luxury-secondary relative inline-flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400'
          : 'relative inline-flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400';

  const badgeLabel = unreadCount > 9 ? '9+' : String(unreadCount);

  const panelBody = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[var(--text)]">Thông báo</h2>
          {unreadCount > 0 && (
            <span className="inline-flex rounded-full bg-accent-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-accent-800 dark:bg-accent-950/70 dark:text-accent-300">
              {unreadCount} mới
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-accent-800 transition-colors hover:bg-accent-50 disabled:opacity-50 dark:text-accent-300 dark:hover:bg-accent-950/60"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Đọc tất cả</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Đóng thông báo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="max-h-[min(62dvh,24rem)] overflow-y-auto overscroll-contain">
        {loading && !loadedOnce ? (
          <div className="space-y-3 p-4">
            <div className="luxury-shimmer h-16 rounded-xl" />
            <div className="luxury-shimmer h-16 rounded-xl" />
          </div>
        ) : error ? (
          <div className="p-5 text-center">
            <p className="text-sm text-[var(--text-secondary)]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchInbox(true)}
              className="btn-luxury-secondary mt-3 inline-flex min-h-9 items-center rounded-xl px-3.5 text-xs font-semibold"
            >
              Thử lại
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--muted)]">
              <Bell className="h-4 w-4" />
            </span>
            <p className="mt-3 text-sm font-medium text-[var(--text)]">Chưa có thông báo nào</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Tổng kết thu chi hằng ngày sẽ xuất hiện tại đây vào giờ bạn đã chọn và tự động dọn sau
              30 ngày.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((item) => {
              const unread = !item.readAt;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void handleItemClick(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-hover)] ${
                      unread ? 'bg-accent-50/45 dark:bg-accent-950/25' : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        unread ? 'bg-accent-600 dark:bg-accent-400' : 'bg-transparent'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-[var(--text)]">
                          {item.title}
                        </p>
                        <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted)]">
                          {formatNotificationTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.body}
                      </p>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[var(--muted)]/70" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-2.5">
        <span className="text-[11px] text-[var(--muted)]">Tự động xóa sau 30 ngày</span>
        <Link
          href="/settings"
          onClick={() => setOpen(false)}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
        >
          <Settings className="h-3.5 w-3.5" />
          <span>Cài đặt</span>
        </Link>
      </div>
    </>
  );

  return (
    <>
        <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        tabIndex={tabIndex}
        aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Thông báo"
        className={buttonClass}
      >
        {variant === 'sidebar' ? (
          <>
            <span className="flex min-w-0 items-center gap-2.5">
              <Bell className="h-4 w-4 shrink-0 text-[var(--muted)] transition-colors group-hover:text-[var(--text)]" />
              <span className="truncate">Thông báo</span>
            </span>
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-600 px-1.5 text-[10px] leading-none font-semibold tabular-nums text-white shadow-[0_0_10px_color-mix(in_srgb,var(--accent-400)_55%,transparent)] dark:bg-accent-400 dark:text-[#041510]"
              >
                {badgeLabel}
              </span>
            )}
          </>
        ) : variant === 'sidebar-rail' ? (
          <>
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="glass-accent-dot absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full"
              />
            )}
          </>
        ) : (
          <>
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-700 px-1 text-[10px] leading-none font-semibold tabular-nums text-white ring-2 ring-[var(--surface-solid)] dark:bg-accent-400 dark:text-[#052419]"
              >
                {badgeLabel}
              </span>
            )}
          </>
        )}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Desktop Popover */}
            {popoverCoords && (
              <div
                ref={popoverRef}
                role="dialog"
                aria-label="Hộp thư thông báo"
                style={{ top: popoverCoords.top, left: popoverCoords.left, width: POPOVER_WIDTH }}
                className="sheet-surface animate-dialog-in fixed z-[70] hidden overflow-hidden rounded-[22px] border border-[var(--glass-border)] md:block"
              >
                {panelBody}
              </div>
            )}

            {/* Mobile Bottom Sheet */}
            <div className="fixed inset-0 z-[70] md:hidden">
              <div
                aria-hidden="true"
                onClick={() => setOpen(false)}
                className="animate-overlay-in absolute inset-0 bg-black/45 backdrop-blur-[2px]"
              />
              <div
                ref={sheetRef}
                role="dialog"
                aria-modal="true"
                aria-label="Hộp thư thông báo"
                className="sheet-surface animate-sheet-in absolute inset-x-0 bottom-0 overflow-hidden rounded-t-[24px] border-t border-[var(--border)] pb-[var(--safe-bottom)]"
              >
                <div className="flex justify-center pt-2.5 pb-1">
                  <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
                </div>
                {panelBody}
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
