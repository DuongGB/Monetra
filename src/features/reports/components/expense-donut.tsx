'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { CategoryBreakdownItem } from '@/features/reports/schema';
import { formatVnd } from '@/lib/money';

export function ExpenseDonut({ items }: { items: CategoryBreakdownItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="h-60 w-full" aria-label="Biểu đồ cơ cấu chi tiêu theo danh mục">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={items}
            dataKey="amount"
            nameKey="name"
            innerRadius={56}
            outerRadius={88}
            paddingAngle={2}
          >
            {items.map((entry) => (
              <Cell key={entry.categoryId} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip formatter={(value) => formatVnd(Number(value ?? 0))} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
