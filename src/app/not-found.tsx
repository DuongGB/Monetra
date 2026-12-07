import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
      <BrandLogo />
      <p className="mt-6 text-5xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
        404
      </p>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Không tìm thấy trang bạn yêu cầu.
      </p>
      <Link
        href="/"
        className="mt-5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
      >
        Về trang chủ
      </Link>
    </main>
  );
}
