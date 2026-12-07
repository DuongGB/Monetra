import { z } from 'zod';
import { findCategoryById } from '@/features/categories/repository';
import { findWalletById } from '@/features/wallets/repository';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  type ListTransactionsQuery,
  type ListTransactionsResult,
  listTransactionsQuerySchema,
  type TransactionDto,
  type TransactionInput,
  transactionInputSchema,
} from './schema';

const transactionIdSchema = z.string().uuid('ID giao dịch không hợp lệ');

async function validateReferences(
  userId: string,
  input: TransactionInput,
  requireActive: boolean,
) {
  const wallet = await findWalletById(userId, input.walletId);
  if (!wallet) throw new AppError('NOT_FOUND', 'Không tìm thấy ví nguồn.');
  if (requireActive && wallet.archivedAt) {
    throw new AppError('VALIDATION', 'Ví nguồn đã được lưu trữ.');
  }

  if (input.type === 'transfer') {
    const toWallet = await findWalletById(userId, input.toWalletId);
    if (!toWallet) throw new AppError('NOT_FOUND', 'Không tìm thấy ví đích.');
    if (requireActive && toWallet.archivedAt) {
      throw new AppError('VALIDATION', 'Ví đích đã được lưu trữ.');
    }
    return { toWalletId: input.toWalletId, categoryId: null };
  }

  const category = await findCategoryById(userId, input.categoryId);
  if (!category) throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  if (category.kind !== input.type) {
    throw new AppError('VALIDATION', 'Loại danh mục không khớp với loại giao dịch.');
  }
  if (requireActive && category.archivedAt) {
    throw new AppError('VALIDATION', 'Danh mục đã được lưu trữ.');
  }
  return { toWalletId: null, categoryId: input.categoryId };
}

export async function listTransactions(
  userId: string,
  rawQuery?: ListTransactionsQuery,
): Promise<ListTransactionsResult> {
  const query = listTransactionsQuerySchema.parse(rawQuery ?? {});
  return repo.listTransactionRows(userId, query);
}

export async function getLastUsedWalletId(userId: string): Promise<string | null> {
  return repo.findLastUsedWalletId(userId);
}

export async function createTransaction(
  userId: string,
  rawInput: unknown,
): Promise<TransactionDto> {
  const input = transactionInputSchema.parse(rawInput);
  const refs = await validateReferences(userId, input, true);
  const id = await repo.insertTransaction(userId, {
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId: refs.toWalletId,
    categoryId: refs.categoryId,
    occurredAt: input.occurredAt,
    note: input.note?.trim() || null,
  });
  return (await repo.findTransactionDtoById(userId, id))!;
}

export async function updateTransaction(
  userId: string,
  id: string,
  rawInput: unknown,
): Promise<TransactionDto> {
  const txId = transactionIdSchema.parse(id);
  const existing = await repo.findTransactionDtoById(userId, txId);
  if (!existing) throw new AppError('NOT_FOUND', 'Không tìm thấy giao dịch.');

  const input = transactionInputSchema.parse(rawInput);
  const refs = await validateReferences(userId, input, false);
  await repo.updateTransactionRow(userId, txId, {
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId: refs.toWalletId,
    categoryId: refs.categoryId,
    occurredAt: input.occurredAt,
    note: input.note?.trim() || null,
  });
  return (await repo.findTransactionDtoById(userId, txId))!;
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  const txId = transactionIdSchema.parse(id);
  const deleted = await repo.deleteTransactionRow(userId, txId);
  if (!deleted) throw new AppError('NOT_FOUND', 'Không tìm thấy giao dịch.');
}
