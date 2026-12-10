import { BarChart3, Wallet, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { APP_META } from '@/lib/app-meta';

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: 'Ghi chép siêu tốc',
    desc: 'Nhập nhanh số tiền dạng 50k, 1.2tr và tự động nhớ ví dùng gần nhất.',
  },
  {
    icon: Wallet,
    title: 'Quản lý đa ví & chuyển ví',
    desc: 'Theo dõi tiền mặt, ngân hàng, ví điện tử và thẻ tín dụng tại một nơi.',
  },
  {
    icon: BarChart3,
    title: 'Báo cáo dòng tiền trực quan',
    desc: 'Phân tích cơ cấu chi tiêu theo danh mục và tỉ lệ tiết kiệm từng kỳ.',
  },
];

export function AuthPageShell({
  title,
  description,
  decoration,
  children,
}: {
  title: string;
  description: string;
  decoration: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="relative grid min-h-[100dvh] grid-cols-1 bg-[#f8f7f4] lg:grid-cols-2 dark:bg-[#0c0b0a]">
      {/* Desktop brand showcase panel */}
      <section
        style={{
          backgroundImage:
            'linear-gradient(to bottom right, var(--hero-from), var(--hero-via), var(--hero-to))',
        }}
        className="relative hidden overflow-hidden p-12 text-white [--holiday-art-size:min(23rem,38dvh)] [--holiday-art-top:19%] lg:flex lg:flex-col lg:justify-between"
      >
        {decoration}
        <div className="relative z-10">
          <BrandLogo inverted />
        </div>

        <div className="relative z-10 max-w-md space-y-8">
          <div>
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-white">
              Kiểm soát dòng tiền rõ ràng, nhẹ nhàng mỗi ngày.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/85">
              Một không gian tài chính cá nhân tối giản, giúp bạn biết chính xác tiền đi đâu và số
              dư thực tế trên từng ví.
            </p>
          </div>

          <ul className="space-y-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white/90 ring-1 ring-white/15">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/75">{item.desc}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-4 text-xs text-white/70">
          <span>{APP_META.name} · Quản lý tài chính cá nhân</span>
          <span className="shrink-0 tabular-nums text-white/70">
            {APP_META.version} · {APP_META.author}
          </span>
        </div>
      </section>

      {/* Auth form panel */}
      <section className="relative flex flex-col items-center justify-center px-4 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-8">
        <div className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-4 z-10">
          <ThemeToggle variant="icon" />
        </div>

        <div className="card-surface w-full max-w-[420px] rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-8 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex flex-col items-start">
            <div className="mb-5 lg:hidden">
              <BrandLogo />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">{description}</p>
          </div>

          {children}
        </div>

        <p className="mt-6 text-center text-xs text-stone-500 lg:hidden dark:text-stone-400">
          {APP_META.name} <span className="tabular-nums">{APP_META.version}</span> ·{' '}
          {APP_META.author}
        </p>
      </section>
    </main>
  );
}
