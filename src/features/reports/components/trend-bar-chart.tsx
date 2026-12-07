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
import { formatVnd } from '@/lib/money';

export function TrendBarChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) return null;

  return (
    <div className="h-64 w-full" aria-label="Biểu đồ xu hướng thu chi">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="bucket"
            tick={{ fontSize: 12, fill: 'var(--chart-axis)' }}
            axisLine={{ stroke: 'var(--chart-grid)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: 'var(--chart-axis)' }}
            axisLine={false}
            tickLine={false}
            width={64}
          />
          <Tooltip
            cursor={{ fill: 'var(--surface-subtle)', opacity: 0.6 }}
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
