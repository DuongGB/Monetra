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
        className="mt-5 rounded-xl bg-accent-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
      >
        Về trang chủ
      </Link>
    </main>
  );
}
