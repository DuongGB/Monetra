'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { CategoryBreakdownItem } from '@/features/reports/schema';
import { formatVnd } from '@/lib/money';

interface ExpenseDonutProps {
  items: CategoryBreakdownItem[];
  centerLabel?: string;
  compact?: boolean;
}

export function ExpenseDonut({ items, centerLabel, compact = false }: ExpenseDonutProps) {
  if (items.length === 0) return null;

  return (
    <div
      className={`relative w-full min-w-0 overflow-hidden ${compact ? 'h-48' : 'h-60'}`}
      aria-label="Biểu đồ cơ cấu chi tiêu theo danh mục"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart>
          <Pie
            data={items}
            dataKey="amount"
            nameKey="name"
            innerRadius={compact ? 54 : 62}
            outerRadius={compact ? 80 : 92}
            paddingAngle={2.5}
            stroke="var(--surface)"
            strokeWidth={2}
          >
            {items.map((entry) => (
              <Cell key={entry.categoryId} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            wrapperStyle={{ zIndex: 20 }}
            formatter={(value) => formatVnd(Number(value ?? 0))}
            contentStyle={{
              backgroundColor: 'var(--chart-tooltip-bg)',
              borderColor: 'var(--chart-tooltip-border)',
              borderRadius: '0.75rem',
              color: 'var(--chart-tooltip-text)',
              fontSize: '0.8125rem',
              boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.15)',
            }}
            itemStyle={{ color: 'var(--chart-tooltip-text)', fontWeight: 600 }}
          />
        </PieChart>
      </ResponsiveContainer>
      {centerLabel && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
            Tổng chi
          </span>
          <span className="mt-0.5 max-w-[116px] truncate text-sm font-bold text-stone-900 tabular-nums dark:text-stone-50">
            {centerLabel}
          </span>
        </div>
      )}
    </div>
  );
}
