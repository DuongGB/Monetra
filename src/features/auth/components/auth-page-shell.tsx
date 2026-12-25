import { BarChart3, Wallet, Zap } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { HolidayParticles } from '@/components/holiday-particles';
import { NativeChromeSync } from '@/components/native-chrome-sync';
import { SeasonalBadge } from '@/components/seasonal-accent';
import { ThemeToggle } from '@/components/theme-toggle';
import { APP_META } from '@/lib/app-meta';
import { getHolidaySeason, type HolidaySeason } from '@/lib/holiday-season';
import { HOLIDAY_THEMES } from '@/lib/holiday-theme';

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
  season,
  children,
}: {
  title: string;
  description: string;
  decoration: ReactNode;
  season?: HolidaySeason | null;
  children: ReactNode;
}) {
  const activeSeason = season !== undefined ? season : getHolidaySeason();
  const seasonalTheme = activeSeason ? HOLIDAY_THEMES[activeSeason] : null;

  if (!activeSeason || !seasonalTheme) {
    return (
      <main className="app-canvas-bg relative grid min-h-[100dvh] grid-cols-1 lg:grid-cols-2">
        {/* Desktop brand showcase panel */}
        <section className="hero-wealth-surface relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
          {decoration}
          <div className="relative z-10">
            <BrandLogo inverted season={null} />
          </div>

          <div className="relative z-10 max-w-md space-y-9">
            <div>
              <div className="flex items-center gap-3">
                <span className="inline-block h-px w-10 bg-[#e5cf9f]/80" aria-hidden="true" />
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
        <section className="relative flex flex-col items-center justify-center px-4 pt-[calc(3rem+var(--safe-top))] pb-[calc(2.5rem+var(--safe-bottom))] sm:px-8">
          <div className="absolute top-[calc(1rem+var(--safe-top))] right-4 z-10 sm:right-6">
            <ThemeToggle variant="icon" />
          </div>

          <div className="card-surface animate-page-in w-full max-w-[432px] rounded-2xl border border-[var(--border)] p-6 sm:p-8">
            <div className="flex flex-col items-start">
              <div className="mb-6 lg:hidden">
                <BrandLogo season={null} />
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

  return (
    <main
      data-holiday={activeSeason}
      className="relative grid min-h-[100dvh] grid-cols-1 lg:grid-cols-2"
    >
      <NativeChromeSync
        statusBarStyle="light"
        backgroundColor={seasonalTheme.skyTopHex}
        mobileOnly
      />
      {/* Mobile full-bleed seasonal scenic backdrop */}
      <div
        aria-hidden="true"
        data-holiday={activeSeason}
        className="holiday-auth-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden lg:hidden"
        style={{ backgroundColor: seasonalTheme.skyBottomHex }}
      >
        <div className="relative mx-auto aspect-[9/16] w-full max-w-[540px] max-h-[84dvh] sm:max-w-none sm:h-full sm:max-h-none">
          <Image
            src={seasonalTheme.authImage}
            alt=""
            fill
            loading="eager"
            fetchPriority="high"
            unoptimized
            sizes="100vw"
            className="object-cover object-top select-none"
          />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(to bottom, ${seasonalTheme.skyTopHex}66 0%, transparent 16%, transparent 66%, ${seasonalTheme.skyBottomHex}cc 86%, ${seasonalTheme.skyBottomHex} 100%)`,
            }}
          />
        </div>
        <HolidayParticles season={activeSeason} density="full" />
      </div>

      {/* Desktop full-bleed seasonal showcase panel */}
      <section
        data-holiday={activeSeason}
        className="hero-wealth-surface relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-14"
      >
        {decoration}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandLogo inverted season={activeSeason} />
          <SeasonalBadge season={activeSeason} variant="hero" />
        </div>

        <div className="relative z-10 mt-auto max-w-md space-y-6 pt-16">
          <div>
            <span className="inline-block h-px w-10 bg-[#fef3c7]/80" aria-hidden="true" />
            <h2 className="font-editorial mt-4 text-[2.15rem] leading-[1.14] font-normal text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.4)] xl:text-[2.4rem]">
              Kiểm soát dòng tiền rõ ràng, nhẹ nhàng mỗi ngày.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/88 drop-shadow-[0_1px_8px_rgba(0,0,0,0.35)]">
              Một không gian tài chính cá nhân tối giản, giúp bạn biết chính xác tiền đi đâu và số
              dư thực tế trên từng ví.
            </p>
          </div>

          <ul className="space-y-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl bg-black/28 p-3.5 ring-1 ring-white/16 backdrop-blur-md"
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/14 text-white ring-1 ring-white/18">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/82">{item.desc}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative z-10 mt-8 flex items-center justify-between gap-4 border-t border-white/16 pt-5 text-xs text-white/80">
          <span>{APP_META.name} · Quản lý tài chính cá nhân</span>
          <span className="shrink-0 tabular-nums text-white/80">
            {APP_META.version} · {APP_META.author}
          </span>
        </div>
      </section>

      {/* Form column (Mobile frosted glass over full-bleed scene / Desktop clean luxury panel) */}
      <section
        data-holiday={activeSeason}
        className="auth-seasonal-panel relative z-10 flex min-h-[100dvh] flex-col justify-between px-4 pt-[calc(0.9rem+var(--safe-top))] pb-[calc(1.5rem+var(--safe-bottom))] sm:px-8 lg:min-h-0 lg:items-center lg:justify-center lg:bg-[var(--bg)] lg:py-12"
      >
        {/* Mobile overlaid brand, badge & glass theme toggle */}
        <header className="mx-auto flex w-full max-w-[432px] items-center justify-between gap-2 lg:hidden">
          <BrandLogo inverted season={activeSeason} />
          <div className="flex items-center gap-2">
            <SeasonalBadge season={activeSeason} variant="hero" />
            <ThemeToggle variant="icon" surface="overlay" />
          </div>
        </header>

        {/* Desktop top-right theme toggle */}
        <div className="absolute top-6 right-6 z-10 hidden lg:block">
          <ThemeToggle variant="icon" />
        </div>

        {/* Mobile scenic breathing window so the seasonal centerpiece shines unobstructed above the card */}
        <div aria-hidden="true" className="min-h-[255px] flex-1 sm:min-h-[280px] lg:hidden" />

        {/* Frosted glass card on mobile -> classic card-surface on desktop */}
        <div className="animate-page-in mx-auto w-full max-w-[432px] rounded-[24px] border border-white/60 bg-white/86 p-5 shadow-[0_24px_64px_-18px_rgba(6,12,32,0.52)] backdrop-blur-xl sm:p-8 dark:border-white/14 dark:bg-[#141210]/82 dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.75)] lg:card-surface lg:rounded-2xl lg:border-[var(--border)] lg:bg-[var(--surface)] lg:backdrop-blur-none">
          <div className="flex flex-col items-start">
            <h1 className="font-editorial text-[1.75rem] leading-[1.15] font-medium text-[var(--text)] sm:text-[2rem]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">{description}</p>
          </div>

          {children}
        </div>

        <p className="mt-5 text-center text-xs font-medium text-white/82 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)] lg:hidden">
          {APP_META.name} <span className="tabular-nums">{APP_META.version}</span> ·{' '}
          {APP_META.author}
        </p>
      </section>
    </main>
  );
}
