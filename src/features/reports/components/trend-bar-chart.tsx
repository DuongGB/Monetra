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
    <div className="h-60 w-full sm:h-64" aria-label="Biểu đồ xu hướng thu chi">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="bucket"
            tickFormatter={(value) => formatBucketShortVi(String(value))}
            tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
            axisLine={{ stroke: 'var(--chart-grid)' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={formatCompactAxis}
            tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
            axisLine={false}
            tickLine={false}
            width={46}
          />
          <Tooltip
            cursor={{ fill: 'var(--surface-subtle)', opacity: 0.6 }}
            labelFormatter={(label) => formatBucketVi(String(label))}
            formatter={(value) => formatVnd(Number(value ?? 0))}
            contentStyle={{
              backgroundColor: 'var(--chart-tooltip-bg)',
              borderColor: 'var(--chart-tooltip-border)',
              borderRadius: '0.75rem',
              color: 'var(--chart-tooltip-text)',
              fontSize: '0.8125rem',
              boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.15)',
            }}
            labelStyle={{ color: 'var(--chart-tooltip-text)', fontWeight: 600, marginBottom: 4 }}
          />
          <Legend wrapperStyle={{ fontSize: '0.8125rem', color: 'var(--chart-axis)' }} />
          <Bar dataKey="income" name="Thu" fill="var(--income)" radius={[6, 6, 0, 0]} maxBarSize={36} />
          <Bar dataKey="expense" name="Chi" fill="var(--expense)" radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
