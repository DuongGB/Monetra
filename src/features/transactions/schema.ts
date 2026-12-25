import { z } from 'zod';
import { MAX_AMOUNT } from '@/lib/money';
import { MAX_SEARCH_QUERY_LENGTH } from './filters';

export const transactionTypeSchema = z.enum(['expense', 'income', 'transfer']);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

const MIN_VALID_DATE_MS = Date.UTC(1900, 0, 1);
const MAX_VALID_DATE_MS = Date.UTC(2100, 11, 31, 23, 59, 59, 999);

function hasIsoDateRollover(iso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(iso);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return true;
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d;
}

const strictDateSchema = z.preprocess((value) => {
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0 || hasIsoDateRollover(trimmed)) return undefined;
    return new Date(trimmed);
  }
  return undefined;
}, z
  .date({ message: 'Thời gian không hợp lệ' })
  .refine(
    (d) => !Number.isNaN(d.getTime()) && d.getTime() >= MIN_VALID_DATE_MS && d.getTime() <= MAX_VALID_DATE_MS,
    { message: 'Thời gian nằm ngoài phạm vi cho phép (1900–2100)' },
  ));

const baseFields = {
  amount: z
    .number()
    .int('Số tiền phải là số nguyên')
    .min(1, 'Số tiền phải lớn hơn 0')
    .max(MAX_AMOUNT, 'Số tiền vượt quá giới hạn'),
  walletId: z.string().uuid('Ví không hợp lệ'),
  occurredAt: strictDateSchema,
  note: z.string().trim().max(255, 'Ghi chú tối đa 255 ký tự').optional().nullable(),
};

export const transactionInputSchema = z.discriminatedUnion('type', [
  z.object({
    ...baseFields,
    type: z.literal('expense'),
    categoryId: z.string().uuid('Vui lòng chọn danh mục'),
  }),
  z.object({
    ...baseFields,
    type: z.literal('income'),
    categoryId: z.string().uuid('Vui lòng chọn nguồn thu nhập'),
  }),
  z
    .object({
      ...baseFields,
      type: z.literal('transfer'),
      toWalletId: z.string().uuid('Vui lòng chọn ví đích'),
    })
    .refine((d) => d.walletId !== d.toWalletId, {
      message: 'Ví đích phải khác ví nguồn',
      path: ['toWalletId'],
    }),
]);

export type TransactionInput = z.infer<typeof transactionInputSchema>;

export const listTransactionsQuerySchema = z.object({
  start: strictDateSchema.optional(),
  end: strictDateSchema.optional(),
  walletId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  type: transactionTypeSchema.optional(),
  q: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() || undefined : v),
    z
      .string()
      .max(MAX_SEARCH_QUERY_LENGTH)
      .refine((s) => !s.includes('\0'), 'Từ khóa tìm kiếm không hợp lệ')
      .optional(),
  ),
  minAmount: z.number().int().min(1).max(MAX_AMOUNT).optional(),
  maxAmount: z.number().int().min(1).max(MAX_AMOUNT).optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

export type ListTransactionsQuery = z.input<typeof listTransactionsQuerySchema>;

export interface TransactionFilters {
  month?: string;
  walletId?: string;
  categoryId?: string;
  type?: TransactionType;
  q?: string;
  minAmount?: number;
  maxAmount?: number;
}

export interface TransactionDto {
  id: string;
  revision: number;
  type: TransactionType;
  amount: number;
  walletId: string;
  walletName: string;
  toWalletId: string | null;
  toWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  occurredAt: Date;
  note: string | null;
}

export interface ListTransactionsResult {
  items: TransactionDto[];
  nextCursor: string | null;
}

export interface LastUsedCategoryIds {
  expense: string | null;
  income: string | null;
}
