'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md';
  mobileSheet?: boolean;
  disableClose?: boolean;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = 'sm',
  mobileSheet = false,
  disableClose = false,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
    disableCloseRef.current = disableClose;
  });

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      firstFocusable?.focus();
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !disableCloseRef.current) {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const maxWidthClass = size === 'md' ? 'sm:max-w-[460px]' : 'sm:max-w-sm';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !disableClose) {
          onClose();
        }
      }}
      className={`animate-overlay-in fixed inset-0 z-[60] flex justify-center bg-slate-950/55 backdrop-blur-md ${
        mobileSheet ? 'items-end p-0 sm:items-center sm:p-5' : 'items-center p-4 sm:p-5'
      }`}
    >
      <div
        ref={panelRef}
        className={`sheet-surface flex w-full ${maxWidthClass} flex-col overflow-hidden border-[var(--glass-border)] ${
          mobileSheet
            ? 'animate-sheet-in sm:animate-dialog-in max-h-[92dvh] rounded-t-[28px] border-t sm:max-h-[85dvh] sm:rounded-[24px] sm:border'
            : 'animate-dialog-in max-h-[86dvh] rounded-[24px] border'
        }`}
      >
        {/* Native iOS Sheet Grabber Handle */}
        {mobileSheet && (
          <div aria-hidden="true" className="flex shrink-0 justify-center pt-2.5 pb-0.5 sm:hidden">
            <span className="h-1 w-10 rounded-full bg-stone-300/90 dark:bg-stone-700" />
          </div>
        )}

        {/* Pinned Header */}
        <div className="shrink-0 border-b border-[var(--border)] px-5 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 pt-0.5">
              <h2
                id={titleId}
                className="text-base font-semibold tracking-tight text-[var(--text)] sm:text-[1.0625rem]"
              >
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-0.5 text-sm text-[var(--muted)]">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={disableClose}
              aria-label="Đóng"
              className="-mr-1.5 inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-50 sm:mr-0 sm:h-9 sm:w-9 dark:focus-visible:ring-accent-400"
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>

        {/* Independently Scrollable Body */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 sm:px-6 sm:py-5 ${
            mobileSheet ? 'pb-[calc(1.25rem+var(--safe-bottom))]' : 'pb-5'
          }`}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
