import { cache } from 'react';
import { z } from 'zod';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  type CategoryDto,
  type CategoryKind,
  createCategorySchema,
  updateCategorySchema,
} from './schema';

const categoryIdSchema = z.string().uuid('ID danh mục không hợp lệ');

async function ensureCategoryExists(userId: string, categoryId: string): Promise<void> {
  const existing = await repo.findCategoryById(userId, categoryId);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
}

function isUniqueViolation(error: unknown): boolean {
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr?.code === '23505' || pgErr?.cause?.code === '23505';
}

const listCategoriesCached = cache(
  (userId: string, kind: CategoryKind | null, includeArchived: boolean) =>
    repo.listCategoryRows(userId, { kind: kind ?? undefined, includeArchived }),
);

export async function listCategories(
  userId: string,
  options?: { kind?: CategoryKind; includeArchived?: boolean },
): Promise<CategoryDto[]> {
  return listCategoriesCached(userId, options?.kind ?? null, options?.includeArchived ?? false);
}

export async function createCategory(userId: string, rawInput: unknown): Promise<CategoryDto> {
  const input = createCategorySchema.parse(rawInput);
  try {
    return await repo.insertCategory(userId, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại danh mục có tên này.');
    }
    throw error;
  }
}

export async function updateCategory(
  userId: string,
  id: string,
  rawInput: unknown,
): Promise<CategoryDto> {
  const categoryId = categoryIdSchema.parse(id);
  const input = updateCategorySchema.parse(rawInput);
  let updated: CategoryDto | null;
  try {
    updated = await repo.updateCategoryRow(userId, categoryId, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại danh mục có tên này.');
    }
    throw error;
  }
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  return updated;
}

export async function archiveCategory(userId: string, id: string): Promise<void> {
  const categoryId = categoryIdSchema.parse(id);
  const updated = await repo.updateCategoryRow(userId, categoryId, { archivedAt: new Date() });
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
}

export async function unarchiveCategory(userId: string, id: string): Promise<void> {
  const categoryId = categoryIdSchema.parse(id);
  let updated: CategoryDto | null;
  try {
    updated = await repo.updateCategoryRow(userId, categoryId, { archivedAt: null });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        'CONFLICT',
        'Đã có danh mục đang dùng trùng tên này. Hãy đổi tên danh mục hiện tại trước khi khôi phục.',
      );
    }
    throw error;
  }
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
}

export async function deleteCategory(userId: string, id: string): Promise<void> {
  const categoryId = categoryIdSchema.parse(id);
  await ensureCategoryExists(userId, categoryId);
  const hasTx = await repo.hasCategoryTransactions(userId, categoryId);
  if (hasTx) {
    throw new AppError(
      'CONFLICT',
      'Danh mục đã có giao dịch nên không thể xóa. Hãy chọn lưu trữ (ẩn).',
    );
  }
  await repo.deleteCategoryRow(userId, categoryId);
}
