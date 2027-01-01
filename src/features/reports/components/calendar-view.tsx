'use client';

import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Leaf, Scale } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useTransition } from 'react';
import type { CategoryDto } from '@/features/categories/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import type { getCalendarData } from '../service';
import { formatYmdVi, isValidYmd } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { CalendarDay } from './calendar-day';
import { ReportTabs } from './report-tabs';

export interface CalendarProps {
  data: Awaited<ReturnType<typeof getCalendarData>>;
  date: string;
  wallets: WalletOptionDto[];
  categories: CategoryDto[];
}

function compact(value: number) {
  const units = ['', 'k', 'tr', 'tỷ', 'N tỷ', 'tr tỷ'];
  const tier = Math.min(units.length - 1, Math.floor(Math.log10(value) / 3));
  const scaled = value / 1000 ** tier;
  return (
    scaled.toLocaleString('vi-VN', { maximumFractionDigits: scaled < 10 ? 1 : 0 }) + units[tier]
  );
}

const control = 'input-luxury min-h-11 min-w-0 rounded-xl px-2 text-sm sm:px-3';
const cell =
  'flex flex-col items-center justify-start rounded-xl pt-2 text-[13px] font-semibold tabular-nums sm:text-base';

export function CalendarView(props: CalendarProps) {
  const {
    date,
    wallets,
    categories,
    data: { today, month, query },
  } = props;
  const { year, monthNumber } = month;
  const router = useRouter();
  const search = useSearchParams();
  const [pending, startTransition] = useTransition();
  const reveal = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const filtered = query.walletId || query.categoryId;

  function showPanel() {
    const el = panel.current;
    if (el && el.getBoundingClientRect().top > window.innerHeight - 140) {
      el.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    }
  }
  useEffect(() => {
    if (reveal.current) {
      reveal.current = false;
      showPanel();
    }
  }, [date]);

  function navigate(key: 'date' | 'walletId' | 'categoryId', value: string, select = false) {
    if (select && value === date) {
      showPanel();
      return;
    }
    reveal.current = select;
    const params = new URLSearchParams(search);
    params.set('date', date);
    if (value) params.set(key, value);
    else params.delete(key);
    startTransition(() => router.push('/reports?' + params, { scroll: false }));
  }

  function arrow(delta: number) {
    const first = new Date(Date.UTC(year, monthNumber - 1 + delta, 1)).toISOString().slice(0, 10);
    const target = first.slice(0, 7) === today.slice(0, 7) ? today : first;
    const Icon = delta < 0 ? ChevronLeft : ChevronRight;
    return (
      <button
        aria-label={delta < 0 ? 'Tháng trước' : 'Tháng sau'}
        disabled={!isValidYmd(target)}
        onClick={() => navigate('date', target)}
        className="grid size-10 place-items-center rounded-xl hover:bg-[var(--surface-hover)] disabled:opacity-30"
      >
        <Icon size={18} />
      </button>
    );
  }
  const cards = [
    ['Tổng thu', formatVnd(month.income), ArrowDownLeft, 'text-[var(--income)]'],
    ['Tổng chi', formatVnd(month.expense), ArrowUpRight, 'text-[var(--expense)]'],
    [
      'Dòng tiền ròng',
      (month.net > 0 ? '+' : '') + formatVnd(month.net),
      Scale,
      month.net < 0 ? 'text-[var(--expense)]' : 'text-[var(--text)]',
    ],
    [
      filtered ? 'Không chi theo bộ lọc' : 'Không chi',
      month.elapsed ? month.noSpend + '/' + month.elapsed + ' ngày' : '—',
      Leaf,
      'text-accent-800 dark:text-accent-200',
    ],
  ] as const;
  return (
    <div className="space-y-4 text-[var(--text)] sm:space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-editorial text-3xl font-medium sm:text-4xl">Báo cáo</h1>
        <ReportTabs date={date} />
      </header>
      <fieldset
        disabled={pending}
        className="flex min-w-0 flex-wrap items-center justify-between gap-3"
      >
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <div className="card-surface flex items-center rounded-2xl">
            {arrow(-1)}
            <strong
              aria-live="polite"
              className="min-w-24 text-center text-sm sm:min-w-32 sm:text-base"
            >
              Tháng {monthNumber}/{year}
            </strong>
            {arrow(1)}
          </div>
          <button
            onClick={() => navigate('date', today)}
            className="btn-luxury-secondary min-h-10 rounded-xl px-3 text-sm"
          >
            Hôm nay
          </button>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:max-w-96">
          <select
            className={control}
            aria-label="Lọc theo ví"
            value={query.walletId ?? ''}
            onChange={(e) => navigate('walletId', e.target.value)}
          >
            <option value="">Tất cả ví</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
                {w.archivedAt ? ' (Đã lưu trữ)' : ''}
              </option>
            ))}
          </select>
          <select
            className={control}
            aria-label="Lọc theo danh mục"
            value={query.categoryId ?? ''}
            onChange={(e) => navigate('categoryId', e.target.value)}
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.kind === 'income' ? '+' : '−'} {c.name}
                {c.archivedAt ? ' (Đã lưu trữ)' : ''}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      <div
        aria-busy={pending}
        inert={pending}
        className="space-y-4 motion-safe:transition-opacity aria-busy:opacity-60 sm:space-y-5"
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {cards.map(([name, value, Icon, color]) => (
            <div key={name} className="card-surface rounded-2xl p-3 sm:p-4">
              <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] sm:text-sm">
                <Icon size={16} className={color} />
                {name}
              </p>
              <strong
                className={
                  'mt-1.5 block text-base leading-tight break-words tabular-nums sm:text-lg xl:text-xl ' +
                  color
                }
              >
                {value}
              </strong>
            </div>
          ))}
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <section
            aria-label="Lịch thu chi"
            className="card-surface min-w-0 rounded-3xl px-1.5 py-4 sm:p-5"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-2 text-xs sm:text-sm">
              <p>
                {month.peak ? (
                  <>
                    Chi nhiều nhất · <b>{formatYmdVi(month.peak.date).slice(0, 5)}</b>{' '}
                    <span className="font-semibold text-[var(--expense)]">
                      {formatVnd(month.peak.expense)}
                    </span>
                  </>
                ) : (
                  'Chưa có khoản chi'
                )}
              </p>
              <span className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                Ít chi
                <span className="h-2 w-14 rounded-full bg-gradient-to-r from-rose-100 to-rose-400 dark:from-rose-950 dark:to-rose-600" />
                Nhiều
              </span>
            </div>
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5">
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((name) => (
                <div
                  key={name}
                  className="pb-2 text-center text-xs font-medium text-[var(--muted)]"
                >
                  {name}
                </div>
              ))}
              {month.days.map((day, i) => {
                const active = day.date === date;
                const current = day.date === today;
                const label =
                  formatYmdVi(day.date) +
                  ', chi ' +
                  formatVnd(day.expense) +
                  ', thu ' +
                  formatVnd(day.income);
                return (
                  <button
                    key={day.date}
                    aria-label={label}
                    title={label}
                    aria-current={current ? 'date' : undefined}
                    aria-pressed={active}
                    onClick={() => navigate('date', day.date, true)}
                    style={{
                      gridColumnStart: i === 0 ? month.offset + 1 : undefined,
                      backgroundColor:
                        !active && day.expense
                          ? 'color-mix(in srgb, var(--expense) ' +
                            (4 + day.intensity * 20) +
                            '%, var(--surface-solid))'
                          : undefined,
                    }}
                    className={
                      cell +
                      ' min-h-16 gap-0.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600 motion-safe:transition-colors sm:min-h-20 ' +
                      (active
                        ? 'bg-accent-900 text-white dark:bg-accent-800'
                        : 'hover:ring-1 hover:ring-accent-500 ') +
                      (current ? ' ring-2 ring-accent-500 ring-inset' : '')
                    }
                  >
                    <span
                      className={!active && day.date > today ? 'text-[var(--text-secondary)]' : ''}
                    >
                      {i + 1}
                    </span>
                    {day.expense > 0 && (
                      <span
                        className={
                          'text-[10px] leading-tight sm:text-xs ' +
                          (active ? 'text-rose-200' : 'text-rose-900 dark:text-rose-200')
                        }
                      >
                        −{compact(day.expense)}
                      </span>
                    )}
                    {day.income > 0 && (
                      <span
                        className={
                          'text-[10px] leading-tight sm:text-xs ' +
                          (active ? 'text-emerald-200' : 'text-emerald-900 dark:text-emerald-200')
                        }
                      >
                        +{compact(day.income)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
          <div ref={panel} className="min-w-0 scroll-mt-20">
            <CalendarDay key={[date, query.walletId, query.categoryId].join(':')} {...props} />
          </div>
        </div>
      </div>
    </div>
  );
}
