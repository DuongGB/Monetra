'use client';

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '@/features/reports/schema';
import { formatVnd } from '@/lib/money';

export function TrendBarChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) return null;

  return (
    <div className="h-64 w-full" aria-label="Biểu đồ xu hướng thu chi">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value) => formatVnd(Number(value ?? 0))} />
          <Legend />
          <Bar dataKey="income" name="Thu" fill="#15803d" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" name="Chi" fill="#b91c1c" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
