'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { UserPreferencesDto } from './schema';
import * as service from './service';

export async function updatePreferencesAction(
  input: unknown,
): Promise<ActionResult<UserPreferencesDto>> {
  try {
    const userId = await requireSessionUserId();
    const prefs = await service.updateUserPreferences(userId, input);
    revalidatePath('/', 'layout');
    return ok(prefs);
  } catch (error) {
    return toActionError(error);
  }
}
