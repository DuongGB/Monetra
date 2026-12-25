import { BarChart3, Wallet, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { SeasonalBadge } from '@/components/seasonal-accent';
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
    <main className="app-canvas-bg relative grid min-h-[100dvh] grid-cols-1 lg:grid-cols-2">
      {/* Desktop brand showcase panel */}
      <section className="hero-wealth-surface relative hidden overflow-hidden p-12 text-white [--holiday-art-size:min(18.5rem,31dvh)] [--holiday-art-top:16%] lg:flex lg:flex-col lg:justify-between xl:p-14">
        {decoration}
        <div className="relative z-10">
          <BrandLogo inverted />
        </div>

        <div className="relative z-10 max-w-md space-y-9">
          <div>
            <div className="flex items-center gap-3">
              <span className="inline-block h-px w-10 bg-[#e5cf9f]/80" aria-hidden="true" />
              <SeasonalBadge variant="hero" />
            </div>
            <h2 className="font-editorial mt-5 text-[2.25rem] leading-[1.14] font-normal text-white xl:text-[2.5rem]">
              Kiểm soát dòng tiền rõ ràng, nhẹ nhàng mỗi ngày.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/80">
              Một không gian tài chính cá nhân tối giản, giúp bạn biết chính xác tiền đi đâu và số
              dư thực tế trên từng ví.
            </p>
          </div>

          <ul className="space-y-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10 backdrop-blur-sm"
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white/95 ring-1 ring-white/15">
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

        <div className="relative z-10 flex items-center justify-between gap-4 border-t border-white/12 pt-5 text-xs text-white/70">
          <span>{APP_META.name} · Quản lý tài chính cá nhân</span>
          <span className="shrink-0 tabular-nums text-white/70">
            {APP_META.version} · {APP_META.author}
          </span>
        </div>
      </section>

      {/* Auth form panel */}
      <section className="relative flex flex-col items-center justify-center px-4 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-8">
        <div className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-4 z-10 sm:right-6">
          <ThemeToggle variant="icon" />
        </div>

        <div className="card-surface animate-page-in w-full max-w-[432px] rounded-2xl border border-[var(--border)] p-6 sm:p-8">
          <div className="flex flex-col items-start">
            <div className="mb-6 lg:hidden">
              <BrandLogo />
            </div>
            <h1 className="font-editorial text-[1.75rem] leading-[1.15] font-medium text-[var(--text)] sm:text-[2rem]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">{description}</p>
          </div>

          {children}
        </div>

        <p className="mt-7 text-center text-xs text-[var(--muted)] lg:hidden">
          {APP_META.name} <span className="tabular-nums">{APP_META.version}</span> ·{' '}
          {APP_META.author}
        </p>
      </section>
    </main>
  );
}
