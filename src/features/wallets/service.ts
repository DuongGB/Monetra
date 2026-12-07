import { AppError } from '@/lib/result';
import * as repo from './repository';
import { createWalletSchema, updateWalletSchema, type WalletDto } from './schema';

function isUniqueViolation(error: unknown): boolean {
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr?.code === '23505' || pgErr?.cause?.code === '23505';
}

export async function listWallets(userId: string, includeArchived = false): Promise<WalletDto[]> {
  return repo.listWalletsWithBalance(userId, includeArchived);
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
  const input = updateWalletSchema.parse(rawInput);
  const existing = await repo.findWalletById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
  try {
    await repo.updateWalletRow(userId, id, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại ví có tên này.');
    }
    throw error;
  }
  const all = await repo.listWalletsWithBalance(userId, true);
  return all.find((w) => w.id === id)!;
}

export async function archiveWallet(userId: string, id: string): Promise<void> {
  const existing = await repo.findWalletById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
  await repo.updateWalletRow(userId, id, { archivedAt: new Date() });
}

export async function deleteWallet(userId: string, id: string): Promise<void> {
  const existing = await repo.findWalletById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
  const txCount = await repo.countWalletTransactions(userId, id);
  if (txCount > 0) {
    throw new AppError(
      'CONFLICT',
      'Ví đã có giao dịch nên không thể xóa. Hãy chọn lưu trữ (ẩn) ví.',
    );
  }
  await repo.deleteWalletRow(userId, id);
}
