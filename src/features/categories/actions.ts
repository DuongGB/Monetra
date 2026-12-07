'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { CategoryDto } from './schema';
import * as service from './service';

function revalidateCategoryListPaths() {
  revalidatePath('/categories');
  revalidatePath('/transactions');
}

function revalidateCategoryPaths() {
  revalidatePath('/categories');
  revalidatePath('/transactions');
  revalidatePath('/reports');
  revalidatePath('/');
}

export async function createCategoryAction(input: unknown): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.createCategory(userId, input);
    revalidateCategoryListPaths();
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

export async function deleteCategoryAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteCategory(userId, id);
    revalidateCategoryListPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}
