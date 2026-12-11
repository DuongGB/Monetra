'use server';

import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { type ActionResult, AppError, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { UserPreferencesDto } from './schema';
import * as service from './service';
import { reauthenticateSensitiveAction } from '@/features/auth/reauthentication';
import { deleteAccountSchema } from './schema';

export async function deleteAccountAction(input: unknown): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    const parsed = deleteAccountSchema.parse(input);
    if (parsed.accountId !== userId) throw new AppError('CONFLICT', 'Tài khoản đăng nhập đã thay đổi. Vui lòng tải lại Cài đặt.');
    await reauthenticateSensitiveAction({ password: parsed.password, factor: parsed.factor, expectedUserId: userId, headers: await headers() });
    await service.deleteAccount(userId, input);
  } catch (error) {
    return toActionError(error);
  }

  try {
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    console.error('[Monetra] Could not clear session cookies after account deletion', error);
  }
  return ok(null);
}

export async function updatePreferencesAction(
  input: unknown,
): Promise<ActionResult<UserPreferencesDto>> {
  try {
    const userId = await requireSessionUserId();
    const prefs = await service.updateUserPreferences(userId, input);
    // The shared preferences provider applies the saved values. Keep visited
    // financial pages cached because preference changes do not alter their data.
    return ok(prefs);
  } catch (error) {
    return toActionError(error);
  }
}
