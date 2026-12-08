'use client';

import { X } from 'lucide-react';
import { useEffect, useId } from 'react';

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

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !disableClose) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, disableClose]);

  if (!open) return null;

  const maxWidthClass = size === 'md' ? 'max-w-md' : 'max-w-sm';

  return (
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
      className={`animate-overlay-in fixed inset-0 z-50 flex justify-center bg-stone-950/55 backdrop-blur-[2px] ${
        mobileSheet ? 'items-end sm:items-center sm:p-4' : 'items-center p-4'
      }`}
    >
      <div
        className={`max-h-[90dvh] w-full ${maxWidthClass} overflow-y-auto overscroll-contain border border-stone-200 bg-white p-5 shadow-2xl dark:border-stone-800 dark:bg-stone-900 ${
          mobileSheet
            ? 'animate-sheet-in sm:animate-dialog-in rounded-t-3xl pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-2xl sm:pb-5'
            : 'animate-dialog-in rounded-2xl'
        }`}
      >
        {mobileSheet && (
          <div className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-stone-300/80 sm:hidden dark:bg-stone-700" />
        )}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50"
            >
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disableClose}
            aria-label="Đóng"
            className="inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 disabled:opacity-50 sm:h-8 sm:w-8 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
