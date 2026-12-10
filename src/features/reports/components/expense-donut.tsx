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
      className={`relative w-full min-w-0 overflow-hidden ${compact ? 'h-52' : 'h-64'}`}
      aria-label="Biểu đồ cơ cấu chi tiêu theo danh mục"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart>
          <Pie
            data={items}
            dataKey="amount"
            nameKey="name"
            innerRadius={compact ? 58 : 68}
            outerRadius={compact ? 84 : 98}
            paddingAngle={3}
            cornerRadius={5}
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
              borderRadius: '0.875rem',
              color: 'var(--chart-tooltip-text)',
              fontSize: '0.8125rem',
              padding: '0.5rem 0.75rem',
              boxShadow: '0 14px 32px -8px rgb(0 0 0 / 0.18)',
            }}
            itemStyle={{ color: 'var(--chart-tooltip-text)', fontWeight: 600 }}
          />
        </PieChart>
      </ResponsiveContainer>
      {centerLabel && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="text-[11px] font-medium tracking-wide text-[var(--muted)]">
            Tổng chi
          </span>
          <span className="mt-0.5 max-w-[120px] truncate text-sm font-semibold text-[var(--text)] tabular-nums">
            {centerLabel}
          </span>
        </div>
      )}
    </div>
  );
}
