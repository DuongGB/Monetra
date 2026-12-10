'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrendPoint } from '@/features/reports/schema';
import { formatBucketShortVi, formatBucketVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';

function formatCompactAxis(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 999_950_000) return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}tỷ`;
  if (abs >= 999_500) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

export function TrendBarChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) return null;

  return (
    <div className="h-64 w-full sm:h-72" aria-label="Biểu đồ xu hướng thu chi">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} barGap={6} margin={{ top: 10, right: 6, left: 0, bottom: 2 }}>
          <CartesianGrid strokeDasharray="3 4" stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="bucket"
            tickFormatter={(value) => formatBucketShortVi(String(value))}
            tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
            axisLine={{ stroke: 'var(--chart-grid)' }}
            tickLine={false}
            dy={6}
          />
          <YAxis
            tickFormatter={formatCompactAxis}
            tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <Tooltip
            cursor={{ fill: 'var(--surface-subtle)', opacity: 0.7 }}
            labelFormatter={(label) => formatBucketVi(String(label))}
            formatter={(value) => formatVnd(Number(value ?? 0))}
            contentStyle={{
              backgroundColor: 'var(--chart-tooltip-bg)',
              borderColor: 'var(--chart-tooltip-border)',
              borderRadius: '0.875rem',
              color: 'var(--chart-tooltip-text)',
              fontSize: '0.8125rem',
              padding: '0.625rem 0.875rem',
              boxShadow: '0 16px 36px -10px rgb(0 0 0 / 0.2)',
            }}
            labelStyle={{ color: 'var(--chart-tooltip-text)', fontWeight: 600, marginBottom: 4 }}
          />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '0.8125rem', color: 'var(--chart-axis)', paddingTop: 10 }}
          />
          <Bar
            dataKey="income"
            name="Thu"
            fill="var(--income)"
            radius={[8, 8, 2, 2]}
            maxBarSize={34}
          />
          <Bar
            dataKey="expense"
            name="Chi"
            fill="var(--expense)"
            radius={[8, 8, 2, 2]}
            maxBarSize={34}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
