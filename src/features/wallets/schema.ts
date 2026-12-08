import { z } from 'zod';
import { MAX_AMOUNT } from '@/lib/money';

export const walletTypeSchema = z.enum(['cash', 'bank', 'ewallet', 'credit_card']);
export type WalletType = z.infer<typeof walletTypeSchema>;

export const createWalletSchema = z.object({
  name: z.string().trim().min(1, 'Tên ví không được để trống').max(50, 'Tối đa 50 ký tự'),
  type: walletTypeSchema,
  openingBalance: z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT).default(0),
});

export const updateWalletSchema = z.object({
  name: z.string().trim().min(1, 'Tên ví không được để trống').max(50, 'Tối đa 50 ký tự').optional(),
  type: walletTypeSchema.optional(),
  openingBalance: z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT).optional(),
});

export interface WalletOptionDto {
  id: string;
  name: string;
  type: WalletType;
  archivedAt: Date | null;
}

export interface WalletDto extends WalletOptionDto {
  openingBalance: number;
  balance: number;
}
