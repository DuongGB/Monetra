import { z } from 'zod';
import { isValidYmd } from '@/lib/date';

export const periodPresetSchema = z.enum([
  'this_month',
  'last_month',
  'last_3_months',
  'last_6_months',
  'this_year',
  'custom',
]);

const ymdSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải theo định dạng YYYY-MM-DD')
  .refine((v) => isValidYmd(v), 'Ngày không hợp lệ');

export const reportFilterSchema = z
  .object({
    preset: periodPresetSchema.default('this_month'),
    from: ymdSchema.optional(),
    to: ymdSchema.optional(),
    walletId: z.string().uuid().optional(),
  })
  .refine((d) => !(d.preset === 'custom' && d.from && d.to && d.from > d.to), {
    message: 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc',
    path: ['to'],
  });

export type ReportFilter = z.input<typeof reportFilterSchema>;

export interface ActivityFilters {
  walletId?: string;
  categoryId?: string;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  count: number;
  percent: number;
}

export interface TopExpenseItem {
  id: string;
  amount: number;
  occurredAt: Date;
  note: string | null;
  categoryName: string;
  categoryColor: string;
  walletName: string;
}

export interface TrendPoint {
  bucket: string; // YYYY-MM-DD or YYYY-MM
  income: number;
  expense: number;
}

export interface ReportData {
  granularity: 'day' | 'month';
  start: Date;
  end: Date;
  summary: {
    income: number;
    expense: number;
    net: number;
    savingsRate: number | null;
    incomeChangePercent: number | null;
    expenseChangePercent: number | null;
    netChangePercent: number | null;
  };
  expenseByCategory: CategoryBreakdownItem[];
  expenseChartSlices: CategoryBreakdownItem[];
  topCategories: CategoryBreakdownItem[];
  topExpenses: TopExpenseItem[];
  incomeByCategory: CategoryBreakdownItem[];
  trend: TrendPoint[];
}

export interface DashboardSummary {
  summary: {
    income: number;
    expense: number;
    net: number;
  };
  expenseByCategory: CategoryBreakdownItem[];
  expenseChartSlices: CategoryBreakdownItem[];
}
