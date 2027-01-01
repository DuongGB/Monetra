'use client';

import { AlertTriangle, Archive } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

interface AlertDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  pending?: boolean;
  confirmDisabled?: boolean;
  children?: ReactNode;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]):not([type="hidden"]), [tabindex]:not([tabindex="-1"])';

export function AlertDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  variant = 'danger',
  pending = false,
  confirmDisabled = false,
  children,
}: AlertDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const pendingRef = useRef(pending);

  useEffect(() => {
    onCloseRef.current = onClose;
    pendingRef.current = pending;
  });

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    cancelBtnRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pendingRef.current) {
        onCloseRef.current();
        return;
      }
      const panel = panelRef.current;
      if (e.key !== 'Tab' || !panel) return;

      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      const first = focusables[0];
      const last = focusables.at(-1);
      if (!first || !last) {
        e.preventDefault();
        panel.focus();
        return;
      }

      const active = document.activeElement;
      const boundary = e.shiftKey ? first : last;
      if (active === boundary || !focusables.some((element) => element === active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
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

  useEffect(() => {
    if (!open) return;
    if (pending) {
      panelRef.current?.focus();
    } else if (document.activeElement === panelRef.current) {
      cancelBtnRef.current?.focus();
    }
  }, [open, pending]);

  if (!open || typeof document === 'undefined') return null;

  const isDanger = variant === 'danger';
  const Icon = isDanger ? AlertTriangle : Archive;

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !pending) {
          onClose();
        }
      }}
      className="animate-overlay-in fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="sheet-surface animate-dialog-in w-full max-w-sm rounded-[24px] border border-[var(--glass-border)] p-5 sm:p-6"
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${
              isDanger
                ? 'bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-400/20'
                : 'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-400/20'
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-base font-semibold tracking-tight text-[var(--text)]"
            >
              {title}
            </h2>
            <p id={descriptionId} className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
              {description}
            </p>
          </div>
        </div>

        {children}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end sm:gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={pending}
            onClick={onClose}
            className="btn-luxury-secondary inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl px-4 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-60 sm:min-h-10 sm:py-2 dark:focus-visible:ring-accent-400"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={pending || confirmDisabled}
            onClick={onConfirm}
            className={`inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 disabled:opacity-60 sm:min-h-10 sm:py-2 ${
              isDanger
                ? 'bg-rose-700 text-white shadow-xs hover:bg-rose-800 focus-visible:ring-rose-500 dark:bg-rose-600 dark:hover:bg-rose-500'
                : 'btn-luxury-primary focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400'
            }`}
          >
            {pending ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
