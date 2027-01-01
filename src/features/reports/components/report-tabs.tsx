'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CalendarDays, ChartPie } from 'lucide-react';

export function ReportTabs({ date }: { date: string }) {
  const search = useSearchParams();
  const calendar = search.get('view') === 'calendar';
  const params = new URLSearchParams(search);
  params.set('date', date);
  if (calendar) params.delete('view');
  else params.set('view', 'calendar');
  const href = '/reports?' + params;
  return (
    <nav
      aria-label="Chế độ báo cáo"
      className="inline-flex rounded-2xl bg-[var(--surface-subtle)] p-1 text-sm font-medium"
    >
      {(
        [
          ['Biểu đồ', ChartPie, !calendar],
          ['Lịch', CalendarDays, calendar],
        ] as const
      ).map(([name, Icon, active]) => {
        const content = (
          <>
            <Icon size={16} aria-hidden />
            {name}
          </>
        );
        const style = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-5 ';
        return active ? (
          <span
            key={name}
            aria-current="page"
            className={
              style + 'bg-[var(--surface-solid)] text-accent-800 shadow-sm dark:text-accent-200'
            }
          >
            {content}
          </span>
        ) : (
          <Link
            key={name}
            href={href}
            scroll={false}
            className={style + 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
