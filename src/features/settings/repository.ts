import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { userPreferences, wallets } from '@/db/schema';
import type { UpdatePreferencesInput, UserPreferencesDto } from './schema';

const PREFERENCES_COLUMNS = {
  theme: userPreferences.theme,
  accentColor: userPreferences.accentColor,
  hideBalancesByDefault: userPreferences.hideBalancesByDefault,
  defaultWalletId: userPreferences.defaultWalletId,
  defaultTransactionType: userPreferences.defaultTransactionType,
} as const;

export async function findUserPreferences(userId: string): Promise<UserPreferencesDto | null> {
  const [row] = await db
    .select({
      theme: userPreferences.theme,
      accentColor: userPreferences.accentColor,
      hideBalancesByDefault: userPreferences.hideBalancesByDefault,
      defaultWalletId: wallets.id,
      defaultTransactionType: userPreferences.defaultTransactionType,
    })
    .from(userPreferences)
    .leftJoin(
      wallets,
      and(
        eq(wallets.id, userPreferences.defaultWalletId),
        eq(wallets.userId, userPreferences.userId),
        isNull(wallets.archivedAt),
      ),
    )
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function isActiveUserWallet(userId: string, walletId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: wallets.id })
    .from(wallets)
    .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId), isNull(wallets.archivedAt)))
    .limit(1);
  return Boolean(row);
}

export async function upsertUserPreferences(
  userId: string,
  patch: UpdatePreferencesInput,
): Promise<UserPreferencesDto> {
  const cleanPatch: Partial<UserPreferencesDto> = {};
  if (patch.theme !== undefined) cleanPatch.theme = patch.theme;
  if (patch.accentColor !== undefined) cleanPatch.accentColor = patch.accentColor;
  if (patch.hideBalancesByDefault !== undefined) {
    cleanPatch.hideBalancesByDefault = patch.hideBalancesByDefault;
  }
  if (patch.defaultWalletId !== undefined) cleanPatch.defaultWalletId = patch.defaultWalletId;
  if (patch.defaultTransactionType !== undefined) {
    cleanPatch.defaultTransactionType = patch.defaultTransactionType;
  }

  const [row] = await db
    .insert(userPreferences)
    .values({ userId, ...cleanPatch })
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: { ...cleanPatch, updatedAt: new Date() },
    })
    .returning(PREFERENCES_COLUMNS);

  if (!row) {
    throw new Error('Failed to upsert user preferences');
  }
  return row;
}
