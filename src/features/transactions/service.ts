import { z } from 'zod';
import { isForeignKeyViolation } from '@/db/errors';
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

interface AllowedArchivedRefs {
  walletIds: Set<string>;
  categoryId: string | null;
}

async function validateReferences(
  userId: string,
  input: TransactionInput,
  allowedArchived?: AllowedArchivedRefs,
): Promise<{
  walletName: string;
  toWalletId: string | null;
  toWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
}> {
  const isWalletArchivedAllowed = (walletId: string) =>
    Boolean(allowedArchived?.walletIds.has(walletId));

  if (input.type === 'transfer') {
    const [wallet, toWallet] = await Promise.all([
      findWalletById(userId, input.walletId),
      findWalletById(userId, input.toWalletId),
    ]);
    if (!wallet) throw new AppError('NOT_FOUND', 'Không tìm thấy ví nguồn.');
    if (wallet.archivedAt && !isWalletArchivedAllowed(wallet.id)) {
      throw new AppError('VALIDATION', 'Ví nguồn đã được lưu trữ.');
    }
    if (!toWallet) throw new AppError('NOT_FOUND', 'Không tìm thấy ví đích.');
    if (toWallet.archivedAt && !isWalletArchivedAllowed(toWallet.id)) {
      throw new AppError('VALIDATION', 'Ví đích đã được lưu trữ.');
    }
    return {
      walletName: wallet.name,
      toWalletId: toWallet.id,
      toWalletName: toWallet.name,
      categoryId: null,
      categoryName: null,
      categoryIcon: null,
      categoryColor: null,
    };
  }

  const [wallet, category] = await Promise.all([
    findWalletById(userId, input.walletId),
    findCategoryById(userId, input.categoryId),
  ]);
  if (!wallet) throw new AppError('NOT_FOUND', 'Không tìm thấy ví nguồn.');
  if (wallet.archivedAt && !isWalletArchivedAllowed(wallet.id)) {
    throw new AppError('VALIDATION', 'Ví nguồn đã được lưu trữ.');
  }
  if (!category) throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  if (category.kind !== input.type) {
    throw new AppError('VALIDATION', 'Loại danh mục không khớp với loại giao dịch.');
  }
  if (category.archivedAt && allowedArchived?.categoryId !== category.id) {
    throw new AppError('VALIDATION', 'Danh mục đã được lưu trữ.');
  }
  return {
    walletName: wallet.name,
    toWalletId: null,
    toWalletName: null,
    categoryId: category.id,
    categoryName: category.name,
    categoryIcon: category.icon,
    categoryColor: category.color,
  };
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
  const refs = await validateReferences(userId, input);
  const note = input.note?.trim() || null;
  let id: string;
  try {
    id = await repo.insertTransaction(userId, {
      type: input.type,
      amount: input.amount,
      walletId: input.walletId,
      toWalletId: refs.toWalletId,
      categoryId: refs.categoryId,
      occurredAt: input.occurredAt,
      note,
    });
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError('NOT_FOUND', 'Ví hoặc danh mục không còn tồn tại.');
    }
    throw error;
  }
  return {
    id,
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    walletName: refs.walletName,
    toWalletId: refs.toWalletId,
    toWalletName: refs.toWalletName,
    categoryId: refs.categoryId,
    categoryName: refs.categoryName,
    categoryIcon: refs.categoryIcon,
    categoryColor: refs.categoryColor,
    occurredAt: input.occurredAt,
    note,
  };
}

export async function updateTransaction(
  userId: string,
  id: string,
  rawInput: unknown,
): Promise<TransactionDto> {
  const txId = transactionIdSchema.parse(id);
  const input = transactionInputSchema.parse(rawInput);

  const existing = await repo.findTransactionRefs(userId, txId);
  if (!existing) throw new AppError('NOT_FOUND', 'Không tìm thấy giao dịch.');

  const allowedArchived: AllowedArchivedRefs = {
    walletIds: new Set(
      [existing.walletId, existing.toWalletId].filter((w): w is string => Boolean(w)),
    ),
    categoryId: existing.categoryId,
  };
  const refs = await validateReferences(userId, input, allowedArchived);
  const note = input.note?.trim() || null;
  let updated: boolean;
  try {
    updated = await repo.updateTransactionRow(userId, txId, {
      type: input.type,
      amount: input.amount,
      walletId: input.walletId,
      toWalletId: refs.toWalletId,
      categoryId: refs.categoryId,
      occurredAt: input.occurredAt,
      note,
    });
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError('NOT_FOUND', 'Ví hoặc danh mục không còn tồn tại.');
    }
    throw error;
  }
  if (!updated) throw new AppError('NOT_FOUND', 'Không tìm thấy giao dịch.');
  return {
    id: txId,
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    walletName: refs.walletName,
    toWalletId: refs.toWalletId,
    toWalletName: refs.toWalletName,
    categoryId: refs.categoryId,
    categoryName: refs.categoryName,
    categoryIcon: refs.categoryIcon,
    categoryColor: refs.categoryColor,
    occurredAt: input.occurredAt,
    note,
  };
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  const txId = transactionIdSchema.parse(id);
  const deleted = await repo.deleteTransactionRow(userId, txId);
  if (!deleted) throw new AppError('NOT_FOUND', 'Không tìm thấy giao dịch.');
}
