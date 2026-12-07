import { z } from 'zod';
import { MAX_AMOUNT } from '@/lib/money';

export const transactionTypeSchema = z.enum(['expense', 'income', 'transfer']);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

const baseFields = {
  amount: z
    .number()
    .int('Số tiền phải là số nguyên')
    .min(1, 'Số tiền phải lớn hơn 0')
    .max(MAX_AMOUNT, 'Số tiền vượt quá giới hạn'),
  walletId: z.string().uuid('Ví không hợp lệ'),
  occurredAt: z.coerce.date(),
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
  start: z.coerce.date().optional(),
  end: z.coerce.date().optional(),
  walletId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  type: transactionTypeSchema.optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

export type ListTransactionsQuery = z.input<typeof listTransactionsQuerySchema>;

export interface TransactionDto {
  id: string;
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
