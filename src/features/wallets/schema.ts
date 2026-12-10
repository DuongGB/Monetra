import { z } from 'zod';
import { MAX_AMOUNT } from '@/lib/money';

export const walletTypeSchema = z.enum(['cash', 'bank', 'ewallet', 'credit_card']);
export type WalletType = z.infer<typeof walletTypeSchema>;

const walletNameSchema = z
  .string()
  .trim()
  .min(1, 'Tên ví không được để trống')
  .max(50, 'Tối đa 50 ký tự');
const openingBalanceSchema = z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT);

export const createWalletSchema = z.object({
  name: walletNameSchema,
  type: walletTypeSchema,
  openingBalance: openingBalanceSchema.default(0),
});

export const updateWalletSchema = z.object({
  name: walletNameSchema.optional(),
  type: walletTypeSchema.optional(),
  openingBalance: openingBalanceSchema.optional(),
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
