'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { CategoryDto } from './schema';
import * as service from './service';

function revalidateCategoryPaths() {
  revalidatePath('/', 'layout');
}

export async function createCategoryAction(input: unknown): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.createCategory(userId, input);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateCategoryAction(
  id: string,
  input: unknown,
): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.updateCategory(userId, id, input);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}

export async function addCategoryQuickNoteAction(
  categoryId: string,
  note: string,
): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.addCategoryQuickNote(userId, categoryId, note);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeCategoryQuickNoteAction(
  categoryId: string,
  note: string,
): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.removeCategoryQuickNote(userId, categoryId, note);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}

export async function archiveCategoryAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.archiveCategory(userId, id);
    revalidateCategoryPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function unarchiveCategoryAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.unarchiveCategory(userId, id);
    revalidateCategoryPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteCategory(userId, id);
    revalidateCategoryPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}
