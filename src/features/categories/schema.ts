import { z } from 'zod';

export const categoryKindSchema = z.enum(['expense', 'income']);
export type CategoryKind = z.infer<typeof categoryKindSchema>;

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Mã màu không hợp lệ');

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự'),
  kind: categoryKindSchema,
  icon: z.string().trim().min(1).max(50),
  color: hexColorSchema,
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự').optional(),
  icon: z.string().trim().min(1).max(50).optional(),
  color: hexColorSchema.optional(),
});

export interface CategoryDto {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  archivedAt: Date | null;
}
