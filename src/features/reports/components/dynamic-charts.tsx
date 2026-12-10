'use client';

import dynamic from 'next/dynamic';

export const DynamicExpenseDonut = dynamic(
  () => import('./expense-donut').then((m) => m.ExpenseDonut),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="mx-auto flex h-52 w-52 items-center justify-center"
      >
        <div className="luxury-shimmer h-40 w-40 rounded-full p-5">
          <div className="h-full w-full rounded-full bg-[var(--surface)]" />
        </div>
      </div>
    ),
  },
);

export const DynamicTrendBarChart = dynamic(
  () => import('./trend-bar-chart').then((m) => m.TrendBarChart),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="luxury-shimmer h-64 w-full rounded-2xl sm:h-72"
      />
    ),
  },
);
