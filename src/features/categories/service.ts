import { cache } from 'react';
import { z } from 'zod';
import { isForeignKeyViolation, isUniqueViolation } from '@/db/errors';
import { AppError } from '@/lib/result';
import { MAX_QUICK_NOTES_PER_CATEGORY, hasQuickNote } from './quick-notes';
import * as repo from './repository';
import {
  type CategoryDto,
  type CategoryKind,
  createCategorySchema,
  quickNoteItemSchema,
  updateCategorySchema,
} from './schema';

const categoryIdSchema = z.string().uuid('ID danh mục không hợp lệ');

const listAllCategoriesCached = cache((userId: string) =>
  repo.listCategoryRows(userId, { includeArchived: true }),
);

export async function listCategories(
  userId: string,
  options?: { kind?: CategoryKind; includeArchived?: boolean },
): Promise<CategoryDto[]> {
  const all = await listAllCategoriesCached(userId);
  const includeArchived = options?.includeArchived ?? false;
  const kind = options?.kind;
  return all.filter(
    (c) => (includeArchived || c.archivedAt === null) && (kind === undefined || c.kind === kind),
  );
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

export async function addCategoryQuickNote(
  userId: string,
  id: string,
  rawNote: unknown,
): Promise<CategoryDto> {
  const categoryId = categoryIdSchema.parse(id);
  const note = quickNoteItemSchema.parse(rawNote);
  const existing = await repo.findCategoryById(userId, categoryId);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  if (existing.archivedAt !== null) {
    throw new AppError('CONFLICT', 'Không thể chỉnh sửa ghi chú nhanh của danh mục đã lưu trữ.');
  }
  const currentNotes = Array.isArray(existing.quickNotes) ? existing.quickNotes : [];
  if (hasQuickNote(currentNotes, note)) {
    throw new AppError('CONFLICT', 'Ghi chú nhanh này đã tồn tại trong danh mục.');
  }
  if (currentNotes.length >= MAX_QUICK_NOTES_PER_CATEGORY) {
    throw new AppError(
      'VALIDATION',
      `Mỗi danh mục chỉ được tối đa ${MAX_QUICK_NOTES_PER_CATEGORY} ghi chú nhanh.`,
    );
  }
  const updated = await repo.updateCategoryRow(userId, categoryId, {
    quickNotes: [...currentNotes, note],
  });
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  return updated;
}

export async function removeCategoryQuickNote(
  userId: string,
  id: string,
  rawNote: unknown,
): Promise<CategoryDto> {
  const categoryId = categoryIdSchema.parse(id);
  const note = z.string().trim().min(1, 'Ghi chú nhanh không hợp lệ').parse(rawNote);
  const existing = await repo.findCategoryById(userId, categoryId);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  if (existing.archivedAt !== null) {
    throw new AppError('CONFLICT', 'Không thể chỉnh sửa ghi chú nhanh của danh mục đã lưu trữ.');
  }
  const currentNotes = Array.isArray(existing.quickNotes) ? existing.quickNotes : [];
  const targetKey = note.toLocaleLowerCase('vi');
  const nextNotes = currentNotes.filter((item) => item.trim().toLocaleLowerCase('vi') !== targetKey);
  const updated = await repo.updateCategoryRow(userId, categoryId, {
    quickNotes: nextNotes,
  });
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
  try {
    const deleted = await repo.deleteCategoryRow(userId, categoryId);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
    }
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(
        'CONFLICT',
        'Danh mục đã có giao dịch nên không thể xóa. Hãy chọn lưu trữ (ẩn).',
      );
    }
    throw error;
  }
}
