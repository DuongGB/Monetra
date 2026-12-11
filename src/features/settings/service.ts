import { cache } from 'react';
import { isForeignKeyViolation } from '@/db/errors';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  deleteAccountConfirmationSchema,
  DEFAULT_USER_PREFERENCES,
  type UserPreferencesDto,
  updatePreferencesSchema,
} from './schema';

export async function deleteAccount(userId: string, rawInput: unknown): Promise<void> {
  const { accountId } = deleteAccountConfirmationSchema.parse(rawInput);
  if (accountId !== userId) {
    throw new AppError('CONFLICT', 'Tài khoản đăng nhập đã thay đổi. Vui lòng tải lại Cài đặt.');
  }

  await repo.deleteUserAccount(userId);
}

const getUserPreferencesCached = cache(async (userId: string): Promise<UserPreferencesDto> => {
  const row = await repo.findUserPreferences(userId);
  return row ?? { ...DEFAULT_USER_PREFERENCES };
});

export async function getUserPreferences(userId: string): Promise<UserPreferencesDto> {
  return getUserPreferencesCached(userId);
}

export async function updateUserPreferences(
  userId: string,
  rawInput: unknown,
): Promise<UserPreferencesDto> {
  const input = updatePreferencesSchema.parse(rawInput);

  if (input.defaultWalletId) {
    const active = await repo.isActiveUserWallet(userId, input.defaultWalletId);
    if (!active) {
      throw new AppError('NOT_FOUND', 'Ví mặc định không hợp lệ hoặc đã lưu trữ.');
    }
  }

  let updated: UserPreferencesDto;
  try {
    updated = await repo.upsertUserPreferences(userId, input);
  } catch (error) {
    if (input.defaultWalletId && isForeignKeyViolation(error)) {
      throw new AppError('NOT_FOUND', 'Ví mặc định không hợp lệ hoặc đã lưu trữ.');
    }
    throw error;
  }

  if (input.defaultWalletId === undefined && updated.defaultWalletId) {
    const active = await repo.isActiveUserWallet(userId, updated.defaultWalletId);
    if (!active) {
      return { ...updated, defaultWalletId: null };
    }
  }
  return updated;
}
