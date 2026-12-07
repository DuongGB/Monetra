import { cache } from 'react';
import { z } from 'zod';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import { createWalletSchema, updateWalletSchema, type WalletDto } from './schema';

const walletIdSchema = z.string().uuid('ID ví không hợp lệ');

async function ensureWalletExists(userId: string, walletId: string): Promise<void> {
  const existing = await repo.findWalletById(userId, walletId);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
}

function isUniqueViolation(error: unknown): boolean {
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr?.code === '23505' || pgErr?.cause?.code === '23505';
}

const listWalletsCached = cache((userId: string, includeArchived: boolean) =>
  repo.listWalletsWithBalance(userId, includeArchived),
);

export async function listWallets(userId: string, includeArchived = false): Promise<WalletDto[]> {
  return listWalletsCached(userId, includeArchived);
}

export async function createWallet(userId: string, rawInput: unknown): Promise<WalletDto> {
  const input = createWalletSchema.parse(rawInput);
  try {
    return await repo.insertWallet(userId, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại ví có tên này.');
    }
    throw error;
  }
}

export async function updateWallet(
  userId: string,
  id: string,
  rawInput: unknown,
): Promise<WalletDto> {
  const walletId = walletIdSchema.parse(id);
  const input = updateWalletSchema.parse(rawInput);
  let updated: Awaited<ReturnType<typeof repo.updateWalletRow>>;
  try {
    updated = await repo.updateWalletRow(userId, walletId, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại ví có tên này.');
    }
    throw error;
  }
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
  const delta = await repo.getWalletTransactionDelta(userId, walletId);
  return {
    id: updated.id,
    name: updated.name,
    type: updated.type,
    openingBalance: updated.openingBalance,
    balance: updated.openingBalance + delta,
    archivedAt: updated.archivedAt,
  };
}

export async function archiveWallet(userId: string, id: string): Promise<void> {
  const walletId = walletIdSchema.parse(id);
  const updated = await repo.updateWalletRow(userId, walletId, { archivedAt: new Date() });
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
}

export async function unarchiveWallet(userId: string, id: string): Promise<void> {
  const walletId = walletIdSchema.parse(id);
  let updated: Awaited<ReturnType<typeof repo.updateWalletRow>>;
  try {
    updated = await repo.updateWalletRow(userId, walletId, { archivedAt: null });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        'CONFLICT',
        'Đã có ví đang dùng trùng tên này. Hãy đổi tên ví hiện tại trước khi khôi phục.',
      );
    }
    throw error;
  }
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
}

export async function deleteWallet(userId: string, id: string): Promise<void> {
  const walletId = walletIdSchema.parse(id);
  await ensureWalletExists(userId, walletId);
  const hasTx = await repo.hasWalletTransactions(userId, walletId);
  if (hasTx) {
    throw new AppError(
      'CONFLICT',
      'Ví đã có giao dịch nên không thể xóa. Hãy chọn lưu trữ (ẩn) ví.',
    );
  }
  await repo.deleteWalletRow(userId, walletId);
}
