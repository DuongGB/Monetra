import { cache } from 'react';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  DEFAULT_USER_PREFERENCES,
  type UserPreferencesDto,
  updatePreferencesSchema,
} from './schema';

async function sanitizeDefaultWallet(
  userId: string,
  prefs: UserPreferencesDto,
): Promise<UserPreferencesDto> {
  if (!prefs.defaultWalletId) {
    return prefs;
  }
  const active = await repo.isActiveUserWallet(userId, prefs.defaultWalletId);
  if (!active) {
    return { ...prefs, defaultWalletId: null };
  }
  return prefs;
}

const getUserPreferencesCached = cache(async (userId: string): Promise<UserPreferencesDto> => {
  const row = await repo.findUserPreferences(userId);
  if (!row) {
    return { ...DEFAULT_USER_PREFERENCES };
  }
  return sanitizeDefaultWallet(userId, row);
});

export async function getUserPreferences(userId: string): Promise<UserPreferencesDto> {
  return getUserPreferencesCached(userId);
}

function isForeignKeyViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  return err.code === '23503' || err.cause?.code === '23503';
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

  if (updated.defaultWalletId) {
    return sanitizeDefaultWallet(userId, updated);
  }
  return updated;
}
