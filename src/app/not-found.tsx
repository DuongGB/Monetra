import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 text-center dark:bg-stone-950">
      <BrandLogo />
      <p className="mt-6 text-5xl font-bold tracking-tight text-stone-900 tabular-nums dark:text-stone-50">
        404
      </p>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
        Không tìm thấy trang bạn yêu cầu.
      </p>
      <Link
        href="/"
        className="mt-5 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-950 dark:bg-emerald-600 dark:hover:bg-emerald-500"
      >
        Về trang chủ
      </Link>
    </main>
  );
}
