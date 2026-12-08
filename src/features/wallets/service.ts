import { cache } from 'react';
import { z } from 'zod';
import { isForeignKeyViolation, isUniqueViolation } from '@/db/errors';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import { createWalletSchema, updateWalletSchema, type WalletDto, type WalletOptionDto } from './schema';

const walletIdSchema = z.string().uuid('ID ví không hợp lệ');

const listAllWalletOptionsCached = cache((userId: string) =>
  repo.listWalletOptionRows(userId, true),
);

const listAllWalletsCached = cache((userId: string) =>
  repo.listWalletsWithBalance(userId, true),
);

export async function listWalletOptions(
  userId: string,
  includeArchived = false,
): Promise<WalletOptionDto[]> {
  const all = await listAllWalletOptionsCached(userId);
  return includeArchived ? all : all.filter((w) => w.archivedAt === null);
}

export async function listWallets(userId: string, includeArchived = false): Promise<WalletDto[]> {
  const all = await listAllWalletsCached(userId);
  return includeArchived ? all : all.filter((w) => w.archivedAt === null);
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
  try {
    const deleted = await repo.deleteWalletRow(userId, walletId);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
    }
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(
        'CONFLICT',
        'Ví đã có giao dịch nên không thể xóa. Hãy chọn lưu trữ (ẩn) ví.',
      );
    }
    throw error;
  }
}
