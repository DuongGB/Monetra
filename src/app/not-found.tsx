import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';

export default function NotFound() {
  return (
    <main className="app-canvas-bg flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="card-surface w-full max-w-sm rounded-2xl border border-[var(--border)] p-8">
        <BrandLogo />
        <p className="font-editorial mt-6 text-6xl leading-none font-normal text-[var(--text)] tabular-nums">
          404
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          Không tìm thấy trang bạn yêu cầu.
        </p>
        <Link
          href="/"
          className="btn-luxury-primary mt-6 inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 sm:min-h-10 sm:py-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-950"
        >
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
