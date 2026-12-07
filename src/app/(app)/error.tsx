'use client';

export default function AppErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="mx-auto my-12 max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center">
      <h2 className="text-lg font-semibold text-slate-900">Không thể tải dữ liệu</h2>
      <p className="mt-1 text-sm text-slate-600">Đã xảy ra lỗi. Vui lòng thử lại.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
      >
        Thử lại
      </button>
    </div>
  );
}
