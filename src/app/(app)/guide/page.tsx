import {
  Archive,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  Keyboard,
  LayoutDashboard,
  ListOrdered,
  PlusCircle,
  Tags,
  Wallet,
  Zap,
} from 'lucide-react';
import Link from 'next/link';

import {
  FAQ_ITEMS,
  FEATURE_GUIDES,
  QUICK_START_STEPS,
  SHORTHAND_EXAMPLES,
} from '@/features/assistant/guide';

const GUIDE_ICONS = {
  'quick-wallet': Wallet,
  'quick-transaction': PlusCircle,
  'quick-report': BarChart3,
  overview: LayoutDashboard,
  transactions: ListOrdered,
  reports: BarChart3,
  'wallets-categories': Tags,
};

export default function GuidePage() {
  return (
    <div className="space-y-6 lg:space-y-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-3 py-1 text-xs font-semibold text-accent-900 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Tài liệu hướng dẫn</span>
          </div>
          <h1 className="font-editorial mt-2.5 text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
            Hướng dẫn sử dụng
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Làm quen nhanh với Monetra, mẹo ghi chép siêu tốc và giải đáp thường gặp
          </p>
        </div>
        <Link
          href="/"
          className="btn-luxury-secondary inline-flex min-h-10 w-fit shrink-0 touch-manipulation items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[var(--text)] sm:text-sm"
        >
          <span>Về Tổng quan</span>
          <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </Link>
      </header>

      {/* Quick Start 3 Steps */}
      <section className="space-y-3.5">
        <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
          Bắt đầu nhanh trong 3 bước
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {QUICK_START_STEPS.map((item) => {
            const Icon = GUIDE_ICONS[item.id];
            return (
              <div
                key={item.id}
                id={item.id}
                className="card-surface card-interactive flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--border)] p-5 sm:p-6 hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-editorial text-2xl leading-none font-normal text-[var(--muted)]/70 tabular-nums">
                      0{item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold tracking-tight text-[var(--text)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
                    {item.description}
                  </p>
                </div>
                <Link
                  href={item.href}
                  className="group mt-5 inline-flex min-h-9 touch-manipulation items-center gap-1.5 text-sm font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shorthand Amount Input + Shortcuts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          id="amount-shortcuts"
          className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
              <Zap className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
                Mẹo nhập số tiền viết tắt
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Gõ nhanh ở ô Số tiền, Monetra sẽ tự quy đổi sang VND
              </p>
            </div>
          </div>

          <ul className="mt-5 divide-y divide-[var(--border)]">
            {SHORTHAND_EXAMPLES.map((ex) => (
              <li
                key={ex.input}
                className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <code className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text)]">
                    {ex.input}
                  </code>
                  <span className="text-[var(--muted)]">→</span>
                  <span className="text-sm font-semibold text-accent-800 tabular-nums dark:text-accent-400">
                    {ex.result}
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">{ex.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
              <Keyboard className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
                Phím tắt & Thao tác nhanh
              </h2>
              <p className="text-xs text-[var(--muted)]">Thao tác mượt hơn trên máy tính</p>
            </div>
          </div>

          <ul className="mt-5 space-y-3 text-sm">
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 px-3.5 py-2.5">
              <span className="text-[var(--text-secondary)]">Ẩn / hiện thanh bên</span>
              <kbd className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text)] shadow-2xs">
                Ctrl + B
              </kbd>
            </li>
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 px-3.5 py-2.5">
              <span className="text-[var(--text-secondary)]">Đóng hộp thoại / form</span>
              <kbd className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text)] shadow-2xs">
                Esc
              </kbd>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl border border-accent-200/70 bg-accent-50/75 px-3.5 py-3 text-xs leading-relaxed text-accent-950 dark:border-accent-800/50 dark:bg-accent-950/50 dark:text-accent-200">
              <ArrowLeftRight className="mt-0.5 h-4 w-4 shrink-0 text-accent-800 dark:text-accent-300" />
              <span>
                Chuyển tiền giữa hai ví bằng tab <strong>Chuyển ví</strong> trong form thêm giao
                dịch để giữ số liệu thu/chi chuẩn xác.
              </span>
            </li>
          </ul>
        </section>
      </div>

      {/* Feature Guides */}
      <section className="space-y-3.5">
        <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
          Chi tiết các khu vực chính
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FEATURE_GUIDES.map((guide) => {
            const Icon = GUIDE_ICONS[guide.id];
            return (
              <div
                key={guide.id}
                id={guide.id}
                className="card-surface min-w-0 rounded-2xl border border-[var(--border)] p-5 sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold tracking-tight text-[var(--text)]">
                    {guide.title}
                  </h3>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--muted)]">
                  {guide.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-700 dark:bg-accent-400"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="card-surface rounded-2xl border border-[var(--border)] p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
            <Archive className="h-4 w-4" />
          </span>
          <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
            Câu hỏi thường gặp
          </h2>
        </div>

        <div className="mt-4 divide-y divide-[var(--border)]">
          {FAQ_ITEMS.map((faq) => (
            <details key={faq.id} id={faq.id} className="group py-3.5 first:pt-1 last:pb-0">
              <summary className="flex min-h-11 cursor-pointer list-none touch-manipulation items-center justify-between gap-3 text-sm font-medium text-[var(--text)] transition-colors hover:text-accent-800 focus-visible:outline-none dark:hover:text-accent-400 [&::-webkit-details-marker]:hidden">
                <span>{faq.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-2 pr-6 text-sm leading-relaxed text-[var(--muted)]">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
