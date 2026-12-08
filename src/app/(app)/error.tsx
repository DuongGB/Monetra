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
      className="mx-auto my-12 max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-2xs dark:border-rose-900/60 dark:bg-stone-900"
    >
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-50">
        Không thể tải dữ liệu
      </h2>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
        Đã xảy ra lỗi ngoài ý muốn. Vui lòng thử lại.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 rounded-xl bg-accent-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
      >
        Thử lại
      </button>
    </div>
  );
}
