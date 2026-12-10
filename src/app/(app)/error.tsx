'use client';

import { AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div
      role="alert"
      className="card-surface mx-auto my-12 max-w-md rounded-2xl border border-rose-200/80 p-7 text-center dark:border-rose-900/60"
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 ring-1 ring-rose-600/15 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-400/20">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="font-editorial text-xl font-medium text-[var(--text)]">
        Không thể tải dữ liệu
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
        Đã xảy ra lỗi ngoài ý muốn. Vui lòng thử lại.
      </p>
      <button
        type="button"
        onClick={reset}
        className="btn-luxury-primary mt-6 min-h-11 rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 sm:min-h-10 sm:py-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
      >
        Thử lại
      </button>
    </div>
  );
}
