'use client';

import dynamic from 'next/dynamic';

export const DynamicExpenseDonut = dynamic(
  () => import('./expense-donut').then((m) => m.ExpenseDonut),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="mx-auto flex h-[200px] w-[200px] items-center justify-center"
      >
        <div className="h-40 w-40 animate-pulse rounded-full border-[18px] border-stone-200 dark:border-stone-800" />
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
        className="h-[260px] w-full animate-pulse rounded-xl bg-stone-100 dark:bg-stone-800/70"
      />
    ),
  },
);
