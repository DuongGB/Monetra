import { z } from 'zod';
import {
  MAX_QUICK_NOTES_PER_CATEGORY,
  MAX_QUICK_NOTE_LENGTH,
  normalizeQuickNotes,
} from './quick-notes';

export const categoryKindSchema = z.enum(['expense', 'income']);
export type CategoryKind = z.infer<typeof categoryKindSchema>;

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Mã màu không hợp lệ');

export const quickNoteItemSchema = z
  .string()
  .trim()
  .min(1, 'Ghi chú nhanh không được để trống')
  .max(MAX_QUICK_NOTE_LENGTH, `Mỗi ghi chú nhanh tối đa ${MAX_QUICK_NOTE_LENGTH} ký tự`);

export const quickNotesArraySchema = z
  .array(quickNoteItemSchema)
  .transform((items) => normalizeQuickNotes(items))
  .refine(
    (items) => items.length <= MAX_QUICK_NOTES_PER_CATEGORY,
    `Tối đa ${MAX_QUICK_NOTES_PER_CATEGORY} ghi chú nhanh cho mỗi danh mục`,
  );

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự'),
  kind: categoryKindSchema,
  icon: z.string().trim().min(1).max(50),
  color: hexColorSchema,
  quickNotes: quickNotesArraySchema.optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự').optional(),
  icon: z.string().trim().min(1).max(50).optional(),
  color: hexColorSchema.optional(),
  quickNotes: quickNotesArraySchema.optional(),
});

export interface CategoryDto {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  quickNotes: string[];
  archivedAt: Date | null;
}
