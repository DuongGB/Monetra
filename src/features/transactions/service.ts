import { createHash } from 'node:crypto';
import type { Db } from '@/db';
import { z } from 'zod';
import { isForeignKeyViolation } from '@/db/errors';
import { findCategoryById } from '@/features/categories/repository';
import { findWalletById } from '@/features/wallets/repository';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  type LastUsedCategoryIds,
  type ListTransactionsQuery,
  type ListTransactionsResult,
  listTransactionsQuerySchema,
  type TransactionDto,
  type TransactionInput,
  transactionInputSchema,
} from './schema';

const transactionIdSchema = z.string().uuid('ID giao dịch không hợp lệ');
const missingTransaction = 'Không tìm thấy giao dịch.';
const changedTransaction = 'Giao dịch đã thay đổi. Vui lòng tải lại trước khi tiếp tục.';

interface AllowedArchivedRefs {
  walletIds: Set<string>;
  categoryId: string | null;
}

async function validateReferences(
  userId: string,
  input: TransactionInput,
  allowedArchived?: AllowedArchivedRefs,
  reader?: Pick<Db, 'select'>,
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
      findWalletById(userId, input.walletId, reader),
      findWalletById(userId, input.toWalletId, reader),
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
    findWalletById(userId, input.walletId, reader),
    findCategoryById(userId, input.categoryId, reader),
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

function transactionValues(input: TransactionInput) {
  return {
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId: input.type === 'transfer' ? input.toWalletId : null,
    categoryId: input.type === 'transfer' ? null : input.categoryId,
    occurredAt: input.occurredAt,
    note: input.note?.trim() || null,
  };
}

function translateReferenceError(error: unknown): never {
  if (isForeignKeyViolation(error)) {
    throw new AppError('NOT_FOUND', 'Ví hoặc danh mục không còn tồn tại.');
  }
  throw error;
}

async function reportFailedMutation(userId: string, id: string, revision?: number): Promise<never> {
  if (revision !== undefined && await repo.findTransactionRefs(userId, id)) {
    throw new AppError('CONFLICT', changedTransaction);
  }
  throw new AppError('NOT_FOUND', missingTransaction);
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

export async function getLastUsedCategoryIds(userId: string): Promise<LastUsedCategoryIds> {
  return repo.findLastUsedCategoryIds(userId);
}

export async function createTransaction(
  userId: string,
  rawInput: unknown,
): Promise<TransactionDto> {
  const input = transactionInputSchema.parse(rawInput);
  const refs = await validateReferences(userId, input);
  const values = transactionValues(input);
  try {
    const inserted = await repo.insertTransaction(userId, values);
    return { ...inserted, ...values, ...refs };
  } catch (error) {
    translateReferenceError(error);
  }
}

export async function createTransactionOnce(userId: string, key: string, rawInput: unknown) {
  const input = transactionInputSchema.parse(rawInput);
  const values = transactionValues(input);
  const fingerprint = createHash('sha256').update(JSON.stringify(values)).digest('hex');
  try {
    return await repo.insertTransactionOnce(userId, key, fingerprint, async (reader) => {
      await validateReferences(userId, input, undefined, reader);
      return values;
    });
  } catch (error) {
    translateReferenceError(error);
  }
}

export async function getTransaction(userId: string, id: string) {
  const row = await repo.findTransaction(userId, transactionIdSchema.parse(id));
  if (!row) throw new AppError('NOT_FOUND', missingTransaction);
  return row;
}

export async function updateTransaction(
  userId: string,
  id: string,
  rawInput: unknown,
  revision?: number,
): Promise<TransactionDto> {
  const txId = transactionIdSchema.parse(id);
  const input = transactionInputSchema.parse(rawInput);

  const existing = await repo.findTransactionRefs(userId, txId);
  if (!existing) throw new AppError('NOT_FOUND', missingTransaction);
  if (revision !== undefined && existing.revision !== revision) {
    throw new AppError('CONFLICT', changedTransaction);
  }

  const allowedArchived: AllowedArchivedRefs = {
    walletIds: new Set(
      [existing.walletId, existing.toWalletId].filter((w): w is string => Boolean(w)),
    ),
    categoryId: existing.categoryId,
  };
  const refs = await validateReferences(userId, input, allowedArchived);
  const values = transactionValues(input);
  let updatedRevision: number | undefined;
  try {
    updatedRevision = await repo.updateTransactionRow(userId, txId, values, revision);
  } catch (error) {
    translateReferenceError(error);
  }
  if (updatedRevision === undefined) return reportFailedMutation(userId, txId, revision);
  return { id: txId, revision: updatedRevision, ...values, ...refs };
}

export async function deleteTransaction(userId: string, id: string, revision?: number): Promise<void> {
  const txId = transactionIdSchema.parse(id);
  const deleted = await repo.deleteTransactionRow(userId, txId, revision);
  if (!deleted) return reportFailedMutation(userId, txId, revision);
}
