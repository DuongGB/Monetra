# User Management & Personalization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/settings` user management and personalization subsystem allowing users to change their display name and password, sync theme and accent color across devices, toggle Privacy Mode for balances, and configure default wallet and transaction type.

**Architecture:** Store per-user preferences in a dedicated `user_preferences` PostgreSQL table (1-to-1 with Better Auth `user.id`), expose domain logic through `src/features/settings/{schema,repository,service,actions}.ts`, delegate display name and password changes directly to Better Auth, and hydrate preferences in `AuthenticatedLayout` into a client `UserPreferencesProvider` with zero-flicker CSS custom property accent tokens.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Drizzle ORM + PostgreSQL, Better Auth, Zod v4, Lucide React, Sonner, Vitest, Playwright.

**Spec:** [2026-12-08-user-management-personalization-design.md](../specs/2026-12-08-user-management-personalization-design.md)

## Global Constraints

- Next.js 16 + React 19 + TypeScript strict mode (`pnpm typecheck` and `pnpm lint` must pass).
- All user-facing copy, labels, validation errors, and toasts must be in Vietnamese matching Monetra's existing tone.
- Privacy Mode masks **only** Total Balance and individual Wallet Balances (Dashboard & Wallets views); Transactions and Reports must remain unmasked.
- Accent color presets are strictly `'emerald' | 'blue' | 'violet' | 'amber' | 'rose'` and must NOT alter semantic Income (green) or Expense (rose/red) financial colors.
- Password minimum length is 8 characters (matching `src/lib/auth.ts`), and `'/change-password'` must be rate-limited (5 requests / 60s).
- Do not modify Better Auth's `user` table schema; keep preferences isolated in `user_preferences`.
- Never run `pnpm db:migrate` against a live database without explicit user approval during execution.

## Review Focus

1. Whitespace-only or too-short/too-long `displayName` (`"   "`, `"A"`, 51 chars) -> rejected cleanly by `updateProfileSchema` (pinned in Task 2 unit tests).
2. `newPassword` equal to `currentPassword`, shorter than 8 chars, or not matching `confirmPassword` -> rejected cleanly by `changePasswordSchema` (pinned in Task 2 unit tests).
3. `defaultWalletId` pointing to another user's wallet or an archived wallet -> rejected with `NOT_FOUND`; archiving or hard-deleting an existing default wallet falls back to `null` (pinned in Task 2 integration tests).
4. Corrupted or arbitrary string in `localStorage('monetra-accent')` -> safely ignored and falls back to `'emerald'` (pinned in Task 3 unit tests).
5. `ThemeToggle` rendered outside `UserPreferencesProvider` (e.g., `/login`, `/register`) -> works locally via `ThemeProvider` without throwing a missing-context error (pinned in Task 3 via `useOptionalUserPreferences`).

---

## File Structure

- **Database & Auth:**
  - Modify: `src/db/schema/monetra.ts` — add `themePreferenceEnum`, `accentColorEnum`, `defaultTransactionTypeEnum`, `userPreferences` table.
  - Create: `drizzle/0002_*.sql` (generated via `pnpm db:generate`).
  - Modify: `src/lib/auth.ts` — add `'/change-password'` rate-limit rule.
  - Modify: `src/lib/session.ts` — add cached `getSessionUser()` returning `{ id, name, email } | null`.
  - Modify: `tests/helpers/db.ts` — include `user_preferences` in `resetTestDb()`.
- **Settings Domain (`src/features/settings/`):**
  - Create: `src/features/settings/schema.ts` — constants, DTOs, Zod schemas, safe accent parser.
  - Create: `src/features/settings/repository.ts` — Drizzle queries (`findUserPreferences`, `upsertUserPreferences`).
  - Create: `src/features/settings/service.ts` — `getUserPreferences`, `updateUserPreferences`.
  - Create: `src/features/settings/actions.ts` — `updatePreferencesAction`.
  - Create: `src/features/settings/components/settings-view.tsx` — Profile, Security (Change Password), and Personalization UI cards.
- **Runtime Providers & UI Components:**
  - Modify: `src/app/globals.css` — `@theme` accent color tokens + `[data-accent="..."]` overrides.
  - Modify: `src/app/layout.tsx` — extend `THEME_INIT_SCRIPT` to apply `data-accent` before hydration.
  - Create: `src/components/user-preferences-provider.tsx` — client context + `useUserPreferences()` + `useOptionalUserPreferences()`.
  - Create: `src/components/balance-amount.tsx` — Privacy-aware VND balance display.
  - Modify: `src/components/theme-toggle.tsx` — persist theme to DB when inside `UserPreferencesProvider`.
  - Modify: `src/components/brand-logo.tsx` — adopt `accent-*` classes.
  - Modify: `src/components/app-shell.tsx` — user profile link, `/settings` nav item, Privacy Mode toggle, `accent-*` styling, pass `defaultTransactionType`.
- **Pages & Feature Views:**
  - Modify: `src/app/(app)/layout.tsx` — load `user` + `preferences`, wrap in `UserPreferencesProvider`, resolve `effectiveDefaultWalletId`.
  - Modify: `src/app/(app)/page.tsx` — use `BalanceAmount` for total & wallet balances, add Privacy toggle on Hero Card, use hero accent gradient tokens.
  - Modify: `src/features/wallets/components/wallets-view.tsx` — use `BalanceAmount` for total and individual wallet balances.
  - Modify: `src/features/transactions/components/transaction-form-sheet.tsx` — accept optional `defaultTransactionType`.
  - Create: `src/app/(app)/settings/page.tsx` & `src/app/(app)/settings/loading.tsx`.
- **Tests:**
  - Create: `tests/unit/settings-schema.test.ts`
  - Create: `tests/integration/settings.integration.test.ts`
  - Create: `tests/e2e/settings.spec.ts`

---

### Task 1: Database Schema (`user_preferences`), Migration, Auth Rate Limit & Session Helper

**Files:**
- Modify: `src/db/schema/monetra.ts`
- Modify: `src/lib/auth.ts:25-33`
- Modify: `src/lib/session.ts`
- Modify: `tests/helpers/db.ts`
- Generate: `drizzle/0002_*.sql`

**Interfaces:**
- Consumes: `user` from `src/db/schema/auth.ts`, `wallets` from `src/db/schema/monetra.ts`.
- Produces:
  - `themePreferenceEnum`, `accentColorEnum`, `defaultTransactionTypeEnum`, `userPreferences` from `src/db/schema/monetra.ts` (re-exported via `src/db/schema/index.ts`).
  - `SessionUser` interface (`{ id: string; name: string; email: string }`) and `getSessionUser(): Promise<SessionUser | null>` from `src/lib/session.ts`.

- [ ] **Step 1: Add `user_preferences` enums and table to `src/db/schema/monetra.ts`**

Import `boolean` from `'drizzle-orm/pg-core'` at the top of `src/db/schema/monetra.ts` and append:

```ts
export const themePreferenceEnum = pgEnum('theme_preference', ['light', 'dark', 'system']);

export const accentColorEnum = pgEnum('accent_color', [
  'emerald',
  'blue',
  'violet',
  'amber',
  'rose',
]);

export const defaultTransactionTypeEnum = pgEnum('default_transaction_type', [
  'expense',
  'income',
]);

export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  theme: themePreferenceEnum('theme').notNull().default('system'),
  accentColor: accentColorEnum('accent_color').notNull().default('emerald'),
  hideBalancesByDefault: boolean('hide_balances_by_default').notNull().default(false),
  defaultWalletId: uuid('default_wallet_id').references(() => wallets.id, {
    onDelete: 'set null',
  }),
  defaultTransactionType: defaultTransactionTypeEnum('default_transaction_type')
    .notNull()
    .default('expense'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
```

- [ ] **Step 2: Add `'/change-password'` rate-limit rule in `src/lib/auth.ts`**

In `src/lib/auth.ts`, update `rateLimit.customRules`:

```ts
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 3 },
      '/change-password': { window: 60, max: 5 },
    },
```

- [ ] **Step 3: Add `getSessionUser()` in `src/lib/session.ts`**

Replace `src/lib/session.ts` with:

```ts
import { headers } from 'next/headers';
import { cache } from 'react';
import { auth } from '@/lib/auth';
import { AppError } from '@/lib/result';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
  };
});

export const getSessionUserId = cache(async (): Promise<string | null> => {
  const user = await getSessionUser();
  return user?.id ?? null;
});

export async function requireSessionUserId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) {
    throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
  }
  return userId;
}
```

- [ ] **Step 4: Include `user_preferences` in `tests/helpers/db.ts`**

Update the `TRUNCATE` statement in `tests/helpers/db.ts`:

```ts
export async function resetTestDb() {
  await db.execute(
    sql`TRUNCATE TABLE user_preferences, transactions, categories, wallets, session, account, verification, "user" RESTART IDENTITY CASCADE`,
  );
}
```

- [ ] **Step 5: Generate Drizzle migration and verify typecheck**

Run: `pnpm db:generate; pnpm typecheck`
Expected: New migration `drizzle/0002_*.sql` created with `CREATE TYPE` for the 3 enums and `CREATE TABLE "user_preferences"`; `pnpm typecheck` exits 0.

- [ ] **Step 6: Commit**

```powershell
git add src/db/schema/monetra.ts src/lib/auth.ts src/lib/session.ts tests/helpers/db.ts drizzle/
git commit -m "feat(settings): add user_preferences schema, migration, and session user helper"
```

---

### Task 2: Settings Domain Module (`schema`, `repository`, `service`, `actions`) + Tests

**Files:**
- Create: `src/features/settings/schema.ts`
- Create: `src/features/settings/repository.ts`
- Create: `src/features/settings/service.ts`
- Create: `src/features/settings/actions.ts`
- Test: `tests/unit/settings-schema.test.ts`
- Test: `tests/integration/settings.integration.test.ts`

**Interfaces:**
- Consumes: `userPreferences`, `wallets` from `@/db/schema`, `db` from `@/db`, `AppError`, `ok`, `toActionError`, `ActionResult` from `@/lib/result`, `requireSessionUserId` from `@/lib/session`.
- Produces:
  - `THEME_PREFERENCES`, `ACCENT_COLORS`, `DEFAULT_TRANSACTION_TYPES`, `ThemePreference`, `AccentColor`, `DefaultTransactionType`, `UserPreferencesDto`, `DEFAULT_USER_PREFERENCES`, `UpdatePreferencesInput`, `parseAccentColor(raw: string | null | undefined): AccentColor`, `updateProfileSchema`, `changePasswordSchema`, `updatePreferencesSchema` from `src/features/settings/schema.ts`.
  - `getUserPreferences(userId: string): Promise<UserPreferencesDto>`, `updateUserPreferences(userId: string, rawInput: unknown): Promise<UserPreferencesDto>` from `src/features/settings/service.ts`.
  - `updatePreferencesAction(input: unknown): Promise<ActionResult<UserPreferencesDto>>` from `src/features/settings/actions.ts`.

- [ ] **Step 1: Write failing unit tests in `tests/unit/settings-schema.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import {
  changePasswordSchema,
  parseAccentColor,
  updatePreferencesSchema,
  updateProfileSchema,
} from '@/features/settings/schema';

describe('settings schemas', () => {
  describe('updateProfileSchema', () => {
    it('trims valid display names', () => {
      const parsed = updateProfileSchema.parse({ name: '  Nguyễn Văn A  ' });
      expect(parsed.name).toBe('Nguyễn Văn A');
    });

    it('rejects whitespace-only, too short, and too long names', () => {
      expect(updateProfileSchema.safeParse({ name: '   ' }).success).toBe(false);
      expect(updateProfileSchema.safeParse({ name: 'A' }).success).toBe(false);
      expect(updateProfileSchema.safeParse({ name: 'a'.repeat(51) }).success).toBe(false);
    });
  });

  describe('changePasswordSchema', () => {
    it('accepts valid password change and defaults revokeOtherSessions to true', () => {
      const parsed = changePasswordSchema.parse({
        currentPassword: 'old-password',
        newPassword: 'new-password-123',
        confirmPassword: 'new-password-123',
      });
      expect(parsed.revokeOtherSessions).toBe(true);
    });

    it('rejects short password, mismatched confirmation, or identical new password', () => {
      expect(
        changePasswordSchema.safeParse({
          currentPassword: 'old-password',
          newPassword: 'short',
          confirmPassword: 'short',
        }).success,
      ).toBe(false);

      expect(
        changePasswordSchema.safeParse({
          currentPassword: 'old-password',
          newPassword: 'new-password-123',
          confirmPassword: 'different-password',
        }).success,
      ).toBe(false);

      expect(
        changePasswordSchema.safeParse({
          currentPassword: 'same-password',
          newPassword: 'same-password',
          confirmPassword: 'same-password',
        }).success,
      ).toBe(false);
    });
  });

  describe('updatePreferencesSchema & parseAccentColor', () => {
    it('accepts partial valid preferences including null defaultWalletId', () => {
      const parsed = updatePreferencesSchema.parse({
        accentColor: 'violet',
        hideBalancesByDefault: true,
        defaultWalletId: null,
      });
      expect(parsed).toEqual({
        accentColor: 'violet',
        hideBalancesByDefault: true,
        defaultWalletId: null,
      });
    });

    it('rejects invalid enums and malformed wallet UUIDs', () => {
      expect(updatePreferencesSchema.safeParse({ accentColor: 'pink' }).success).toBe(false);
      expect(updatePreferencesSchema.safeParse({ defaultWalletId: 'not-a-uuid' }).success).toBe(
        false,
      );
    });

    it('falls back to emerald when parseAccentColor receives invalid or empty values', () => {
      expect(parseAccentColor('blue')).toBe('blue');
      expect(parseAccentColor('unknown')).toBe('emerald');
      expect(parseAccentColor('<script>')).toBe('emerald');
      expect(parseAccentColor(null)).toBe('emerald');
    });
  });
});
```

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm test:unit tests/unit/settings-schema.test.ts`
Expected: FAIL because `@/features/settings/schema` does not exist.

- [ ] **Step 3: Implement `src/features/settings/schema.ts`**

```ts
import { z } from 'zod';

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const ACCENT_COLORS = ['emerald', 'blue', 'violet', 'amber', 'rose'] as const;
export type AccentColor = (typeof ACCENT_COLORS)[number];

export const DEFAULT_TRANSACTION_TYPES = ['expense', 'income'] as const;
export type DefaultTransactionType = (typeof DEFAULT_TRANSACTION_TYPES)[number];

export interface UserPreferencesDto {
  theme: ThemePreference;
  accentColor: AccentColor;
  hideBalancesByDefault: boolean;
  defaultWalletId: string | null;
  defaultTransactionType: DefaultTransactionType;
}

export const DEFAULT_USER_PREFERENCES: UserPreferencesDto = {
  theme: 'system',
  accentColor: 'emerald',
  hideBalancesByDefault: false,
  defaultWalletId: null,
  defaultTransactionType: 'expense',
};

export function parseAccentColor(raw: string | null | undefined): AccentColor {
  if (raw && (ACCENT_COLORS as readonly string[]).includes(raw)) {
    return raw as AccentColor;
  }
  return 'emerald';
}

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Tên hiển thị phải có ít nhất 2 ký tự.')
    .max(50, 'Tên hiển thị tối đa 50 ký tự.'),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    newPassword: z
      .string()
      .min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự.')
      .max(128, 'Mật khẩu mới tối đa 128 ký tự.'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới.'),
    revokeOtherSessions: z.boolean().default(true),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Xác nhận mật khẩu không khớp.',
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updatePreferencesSchema = z.object({
  theme: z.enum(THEME_PREFERENCES).optional(),
  accentColor: z.enum(ACCENT_COLORS).optional(),
  hideBalancesByDefault: z.boolean().optional(),
  defaultWalletId: z.uuid('Ví mặc định không hợp lệ.').nullable().optional(),
  defaultTransactionType: z.enum(DEFAULT_TRANSACTION_TYPES).optional(),
});

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
```

- [ ] **Step 4: Run unit test to verify it passes**

Run: `pnpm test:unit tests/unit/settings-schema.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement `repository.ts`, `service.ts`, and `actions.ts`**

Create `src/features/settings/repository.ts`:

```ts
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { userPreferences, wallets } from '@/db/schema';
import {
  DEFAULT_USER_PREFERENCES,
  type UpdatePreferencesInput,
  type UserPreferencesDto,
} from './schema';

export async function findUserPreferences(userId: string): Promise<UserPreferencesDto | null> {
  const [row] = await db
    .select({
      theme: userPreferences.theme,
      accentColor: userPreferences.accentColor,
      hideBalancesByDefault: userPreferences.hideBalancesByDefault,
      defaultWalletId: userPreferences.defaultWalletId,
      defaultTransactionType: userPreferences.defaultTransactionType,
    })
    .from(userPreferences)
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
  const now = new Date();
  const insertValues = {
    userId,
    theme: patch.theme ?? DEFAULT_USER_PREFERENCES.theme,
    accentColor: patch.accentColor ?? DEFAULT_USER_PREFERENCES.accentColor,
    hideBalancesByDefault:
      patch.hideBalancesByDefault ?? DEFAULT_USER_PREFERENCES.hideBalancesByDefault,
    defaultWalletId:
      patch.defaultWalletId !== undefined
        ? patch.defaultWalletId
        : DEFAULT_USER_PREFERENCES.defaultWalletId,
    defaultTransactionType:
      patch.defaultTransactionType ?? DEFAULT_USER_PREFERENCES.defaultTransactionType,
    updatedAt: now,
  };

  const updateSet: Record<string, unknown> = { updatedAt: now };
  if (patch.theme !== undefined) updateSet.theme = patch.theme;
  if (patch.accentColor !== undefined) updateSet.accentColor = patch.accentColor;
  if (patch.hideBalancesByDefault !== undefined) {
    updateSet.hideBalancesByDefault = patch.hideBalancesByDefault;
  }
  if (patch.defaultWalletId !== undefined) updateSet.defaultWalletId = patch.defaultWalletId;
  if (patch.defaultTransactionType !== undefined) {
    updateSet.defaultTransactionType = patch.defaultTransactionType;
  }

  const [row] = await db
    .insert(userPreferences)
    .values(insertValues)
    .onConflictDoUpdate({
      target: userPreferences.userId,
      set: updateSet,
    })
    .returning({
      theme: userPreferences.theme,
      accentColor: userPreferences.accentColor,
      hideBalancesByDefault: userPreferences.hideBalancesByDefault,
      defaultWalletId: userPreferences.defaultWalletId,
      defaultTransactionType: userPreferences.defaultTransactionType,
    });

  return row!;
}
```

Create `src/features/settings/service.ts`:

```ts
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  DEFAULT_USER_PREFERENCES,
  type UserPreferencesDto,
  updatePreferencesSchema,
} from './schema';

export async function getUserPreferences(userId: string): Promise<UserPreferencesDto> {
  const stored = await repo.findUserPreferences(userId);
  if (!stored) {
    return { ...DEFAULT_USER_PREFERENCES };
  }

  if (stored.defaultWalletId) {
    const active = await repo.isActiveUserWallet(userId, stored.defaultWalletId);
    if (!active) {
      return { ...stored, defaultWalletId: null };
    }
  }

  return stored;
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

  return repo.upsertUserPreferences(userId, input);
}
```

Create `src/features/settings/actions.ts`:

```ts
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
```

- [ ] **Step 6: Write integration tests in `tests/integration/settings.integration.test.ts`**

```ts
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb } from '@/db';
import { DEFAULT_USER_PREFERENCES } from '@/features/settings/schema';
import { getUserPreferences, updateUserPreferences } from '@/features/settings/service';
import { archiveWallet, createWallet, deleteWallet } from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('settings service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('returns default preferences when user has no row yet and upserts partial updates', async () => {
    const userId = await createTestUser();

    const initial = await getUserPreferences(userId);
    expect(initial).toEqual(DEFAULT_USER_PREFERENCES);

    const updated = await updateUserPreferences(userId, {
      theme: 'dark',
      accentColor: 'blue',
      hideBalancesByDefault: true,
    });
    expect(updated).toEqual({
      ...DEFAULT_USER_PREFERENCES,
      theme: 'dark',
      accentColor: 'blue',
      hideBalancesByDefault: true,
    });

    const partial = await updateUserPreferences(userId, {
      defaultTransactionType: 'income',
    });
    expect(partial.theme).toBe('dark');
    expect(partial.accentColor).toBe('blue');
    expect(partial.defaultTransactionType).toBe('income');
  });

  it('enforces wallet ownership and falls back to null when default wallet is archived or deleted', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u2, { name: 'MB', type: 'bank', openingBalance: 0 });

    // Rejects another user's wallet
    await expect(
      updateUserPreferences(u1, { defaultWalletId: w2.id }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Accepts own active wallet
    const saved = await updateUserPreferences(u1, { defaultWalletId: w1.id });
    expect(saved.defaultWalletId).toBe(w1.id);

    // Archiving falls back to null on read
    await archiveWallet(u1, w1.id);
    const afterArchive = await getUserPreferences(u1);
    expect(afterArchive.defaultWalletId).toBeNull();

    // Rejects assigning an archived wallet
    await expect(
      updateUserPreferences(u1, { defaultWalletId: w1.id }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Deleting a default wallet clears FK via ON DELETE SET NULL
    const w3 = await createWallet(u1, { name: 'Cash', type: 'cash', openingBalance: 0 });
    await updateUserPreferences(u1, { defaultWalletId: w3.id });
    await deleteWallet(u1, w3.id);
    const afterDelete = await getUserPreferences(u1);
    expect(afterDelete.defaultWalletId).toBeNull();
  });
});
```

- [ ] **Step 7: Run unit tests, typecheck, and commit**

Run: `pnpm test:unit tests/unit/settings-schema.test.ts; pnpm typecheck`
*(Also run `pnpm test:integration tests/integration/settings.integration.test.ts` once migration is applied to the local DB.)*

```powershell
git add src/features/settings/schema.ts src/features/settings/repository.ts src/features/settings/service.ts src/features/settings/actions.ts tests/unit/settings-schema.test.ts tests/integration/settings.integration.test.ts
git commit -m "feat(settings): add settings schema, repository, service, actions, and tests"
```

---

### Task 3: Accent Color Tokens, Zero-Flicker Init Script & `UserPreferencesProvider`

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx`
- Create: `src/components/user-preferences-provider.tsx`
- Modify: `src/components/theme-toggle.tsx`
- Modify: `src/components/brand-logo.tsx`

**Interfaces:**
- Consumes: `AccentColor`, `UserPreferencesDto`, `UpdatePreferencesInput`, `parseAccentColor` from `@/features/settings/schema`, `updatePreferencesAction` from `@/features/settings/actions`, `useTheme` from `@/components/theme-provider`.
- Produces:
  - `UserPreferencesProvider`, `useUserPreferences()`, `useOptionalUserPreferences()` from `src/components/user-preferences-provider.tsx`.
  - Tailwind v4 `@theme` `accent-*` classes (`bg-accent-900`, `text-accent-800`, `ring-accent-700`, etc.) and `--hero-from`, `--hero-via`, `--hero-to` CSS variables in `src/app/globals.css`.

- [ ] **Step 1: Add semantic `@theme` accent tokens and `[data-accent]` palettes to `src/app/globals.css`**

In `src/app/globals.css`, add `@theme` mapping `--color-accent-*` to CSS variables `--accent-*` (defaulting to emerald) and define `[data-accent="blue" | "violet" | "amber" | "rose"]` overrides, plus `--hero-from`, `--hero-via`, `--hero-to`, `--selection-bg` for both light and `.dark` modes. Keep `--income` and `--expense` unchanged.

```css
@theme {
  --color-accent-50: var(--accent-50);
  --color-accent-100: var(--accent-100);
  --color-accent-200: var(--accent-200);
  --color-accent-300: var(--accent-300);
  --color-accent-400: var(--accent-400);
  --color-accent-500: var(--accent-500);
  --color-accent-600: var(--accent-600);
  --color-accent-700: var(--accent-700);
  --color-accent-800: var(--accent-800);
  --color-accent-900: var(--accent-900);
  --color-accent-950: var(--accent-950);
}
```

Define palette tokens for each accent (`emerald` default in `:root`, plus `html[data-accent="blue"]`, `html[data-accent="violet"]`, `html[data-accent="amber"]`, `html[data-accent="rose"]`) and update `::selection` to use `var(--selection-bg)`.

- [ ] **Step 2: Extend `THEME_INIT_SCRIPT` in `src/app/layout.tsx`**

Update `THEME_INIT_SCRIPT` so it also reads `localStorage.getItem('monetra-accent')`, validates against `['emerald','blue','violet','amber','rose']`, and sets `document.documentElement.dataset.accent` before hydration:

```ts
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('monetra-theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';var a=localStorage.getItem('monetra-accent');if(a==='emerald'||a==='blue'||a==='violet'||a==='amber'||a==='rose'){document.documentElement.dataset.accent=a;}}catch(e){}})();`;
```

- [ ] **Step 3: Create `src/components/user-preferences-provider.tsx`**

```tsx
'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTheme } from '@/components/theme-provider';
import { updatePreferencesAction } from '@/features/settings/actions';
import {
  type AccentColor,
  type UpdatePreferencesInput,
  type UserPreferencesDto,
  parseAccentColor,
} from '@/features/settings/schema';
import type { ActionResult } from '@/lib/result';

const ACCENT_STORAGE_KEY = 'monetra-accent';

function applyAccentToDocument(accent: AccentColor) {
  const safe = parseAccentColor(accent);
  document.documentElement.dataset.accent = safe;
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, safe);
  } catch {
    // Ignore storage write errors
  }
}

interface UserPreferencesContextValue {
  preferences: UserPreferencesDto;
  balancesHidden: boolean;
  setBalancesHidden: (hidden: boolean) => void;
  toggleBalancesHidden: () => void;
  updatePreferences: (patch: UpdatePreferencesInput) => Promise<ActionResult<UserPreferencesDto>>;
}

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null);

export function UserPreferencesProvider({
  initialPreferences,
  children,
}: {
  initialPreferences: UserPreferencesDto;
  children: React.ReactNode;
}) {
  const { setTheme } = useTheme();
  const [preferences, setPreferences] = useState<UserPreferencesDto>(initialPreferences);
  const [balancesHidden, setBalancesHidden] = useState<boolean>(
    initialPreferences.hideBalancesByDefault,
  );

  // Sync server-loaded preferences on mount & whenever server props refresh
  useEffect(() => {
    setPreferences(initialPreferences);
  }, [initialPreferences]);

  useEffect(() => {
    setTheme(preferences.theme);
  }, [preferences.theme, setTheme]);

  useEffect(() => {
    applyAccentToDocument(preferences.accentColor);
  }, [preferences.accentColor]);

  const toggleBalancesHidden = useCallback(() => {
    setBalancesHidden((prev) => !prev);
  }, []);

  const updatePreferences = useCallback(
    async (patch: UpdatePreferencesInput): Promise<ActionResult<UserPreferencesDto>> => {
      const previous = preferences;
      const optimistic: UserPreferencesDto = { ...previous, ...patch };
      setPreferences(optimistic);
      if (patch.theme !== undefined) {
        setTheme(patch.theme);
      }
      if (patch.accentColor !== undefined) {
        applyAccentToDocument(patch.accentColor);
      }
      if (patch.hideBalancesByDefault !== undefined) {
        setBalancesHidden(patch.hideBalancesByDefault);
      }

      const res = await updatePreferencesAction(patch);
      if (!res.ok) {
        setPreferences(previous);
        if (patch.theme !== undefined) setTheme(previous.theme);
        if (patch.accentColor !== undefined) applyAccentToDocument(previous.accentColor);
        return res;
      }

      setPreferences(res.data);
      return res;
    },
    [preferences, setTheme],
  );

  const value = useMemo(
    () => ({
      preferences,
      balancesHidden,
      setBalancesHidden,
      toggleBalancesHidden,
      updatePreferences,
    }),
    [preferences, balancesHidden, toggleBalancesHidden, updatePreferences],
  );

  return (
    <UserPreferencesContext.Provider value={value}>{children}</UserPreferencesContext.Provider>
  );
}

export function useUserPreferences(): UserPreferencesContextValue {
  const ctx = useContext(UserPreferencesContext);
  if (!ctx) {
    throw new Error('useUserPreferences must be used within UserPreferencesProvider');
  }
  return ctx;
}

export function useOptionalUserPreferences(): UserPreferencesContextValue | null {
  return useContext(UserPreferencesContext);
}
```

- [ ] **Step 4: Update `ThemeToggle` and `BrandLogo` to sync theme & use `accent-*` tokens**

In `src/components/theme-toggle.tsx`:
- Call `useOptionalUserPreferences()` alongside `useTheme()`.
- When selecting a theme (`setTheme(next)` or `toggleTheme()`), call `setTheme(next)` immediately and if `prefsCtx` exists, fire `void prefsCtx.updatePreferences({ theme: next })`.
- Replace `focus-visible:ring-emerald-700 dark:focus-visible:ring-emerald-400` with `focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400`.

In `src/components/brand-logo.tsx`:
- Replace `bg-emerald-900 text-white dark:bg-emerald-500 dark:text-stone-950` with `bg-accent-900 text-white dark:bg-accent-500 dark:text-stone-950`.

- [ ] **Step 5: Verify typecheck & lint, then commit**

Run: `pnpm typecheck; pnpm lint`
Expected: PASS.

```powershell
git add src/app/globals.css src/app/layout.tsx src/components/user-preferences-provider.tsx src/components/theme-toggle.tsx src/components/brand-logo.tsx
git commit -m "feat(settings): add accent color tokens and UserPreferencesProvider"
```

---

### Task 4: Privacy Mode (`BalanceAmount`), `AppShell`, Dashboard, Wallets & Transaction Defaults

**Files:**
- Create: `src/components/balance-amount.tsx`
- Modify: `src/app/(app)/layout.tsx`
- Modify: `src/components/app-shell.tsx`
- Modify: `src/app/(app)/page.tsx`
- Modify: `src/features/wallets/components/wallets-view.tsx`
- Modify: `src/features/transactions/components/transaction-form-sheet.tsx`

**Interfaces:**
- Consumes: `getSessionUser` from `@/lib/session`, `getUserPreferences` from `@/features/settings/service`, `UserPreferencesProvider`, `useUserPreferences` from `@/components/user-preferences-provider`.
- Produces:
  - `BalanceAmount({ amount, className })` from `src/components/balance-amount.tsx`.
  - `PrivacyToggleButton` (inline or exported from `balance-amount.tsx`) for 1-click eye toggle.
  - Updated `AppShellProps` with `user: { name: string; email: string }` and `defaultTransactionType: DefaultTransactionType`.
  - Updated `TransactionFormSheetProps` with optional `defaultTransactionType?: DefaultTransactionType`.

- [ ] **Step 1: Create `src/components/balance-amount.tsx`**

```tsx
'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useUserPreferences } from '@/components/user-preferences-provider';
import { formatVnd } from '@/lib/money';

interface BalanceAmountProps {
  amount: number;
  className?: string;
}

export function BalanceAmount({ amount, className }: BalanceAmountProps) {
  const { balancesHidden } = useUserPreferences();

  if (balancesHidden) {
    return (
      <span className={className} aria-label="Số dư đang ẩn">
        •••••• ₫
      </span>
    );
  }

  return <span className={className}>{formatVnd(amount)}</span>;
}

interface PrivacyToggleButtonProps {
  variant?: 'icon' | 'hero';
}

export function PrivacyToggleButton({ variant = 'icon' }: PrivacyToggleButtonProps) {
  const { balancesHidden, toggleBalancesHidden } = useUserPreferences();
  const label = balancesHidden ? 'Hiện số dư' : 'Ẩn số dư';

  if (variant === 'hero') {
    return (
      <button
        type="button"
        onClick={toggleBalancesHidden}
        aria-label={label}
        aria-pressed={balancesHidden}
        title={label}
        className="inline-flex h-8 w-8 touch-manipulation items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/20 transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        {balancesHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleBalancesHidden}
      aria-label={label}
      aria-pressed={balancesHidden}
      title={label}
      className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl border border-stone-200/90 bg-white text-stone-600 shadow-2xs transition-all hover:bg-stone-100 hover:text-stone-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 sm:h-9 sm:w-9 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:focus-visible:ring-accent-400"
    >
      {balancesHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
    </button>
  );
}
```

- [ ] **Step 2: Update `src/app/(app)/layout.tsx` to load user + preferences and wrap in `UserPreferencesProvider`**

```tsx
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { UserPreferencesProvider } from '@/components/user-preferences-provider';
import { listCategories } from '@/features/categories/service';
import { getUserPreferences } from '@/features/settings/service';
import { getLastUsedWalletId } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { getSessionUser } from '@/lib/session';

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const [wallets, categories, lastUsedWalletId, preferences] = await Promise.all([
    listWallets(user.id),
    listCategories(user.id),
    getLastUsedWalletId(user.id),
    getUserPreferences(user.id),
  ]);

  const effectiveDefaultWalletId = preferences.defaultWalletId ?? lastUsedWalletId;

  return (
    <UserPreferencesProvider initialPreferences={preferences}>
      <AppShell
        user={user}
        wallets={wallets}
        categories={categories}
        defaultWalletId={effectiveDefaultWalletId}
        defaultTransactionType={preferences.defaultTransactionType}
      >
        {children}
      </AppShell>
    </UserPreferencesProvider>
  );
}
```

- [ ] **Step 3: Update `TransactionFormSheet` (`src/features/transactions/components/transaction-form-sheet.tsx`)**

Add `defaultTransactionType?: 'expense' | 'income'` to `TransactionFormSheetProps`, and update `initialType`:
```ts
const initialType: TransactionType = editing?.type ?? defaultTransactionType ?? 'expense';
```
Also update primary submit button and focus ring classes to `accent-*`.

- [ ] **Step 4: Update `AppShell` (`src/components/app-shell.tsx`)**

- Accept `user: { name: string; email: string }` and `defaultTransactionType: DefaultTransactionType` (pass `defaultTransactionType` to `TransactionFormSheet`).
- Add `{ href: '/settings', label: 'Cài đặt', icon: Settings }` to `DESKTOP_NAV_ITEMS`.
- Add compact user profile link card in desktop sidebar footer (initials avatar in `bg-accent-100 text-accent-900 dark:bg-accent-950 dark:text-accent-300` + `user.name` + `user.email`) linking to `/settings`.
- Add `<PrivacyToggleButton />` to compact desktop top bar and mobile top bar; add `/settings` icon link (`Settings`) to mobile top bar.
- Migrate `AppShell` active nav, CTA button, and focus rings from `emerald-*` to `accent-*`.

- [ ] **Step 5: Apply `BalanceAmount`, `PrivacyToggleButton`, and hero accent gradient to Dashboard & Wallets**

- In `src/app/(app)/page.tsx`:
  - Replace Hero Card gradient classes with `style={{ backgroundImage: 'linear-gradient(to bottom right, var(--hero-from), var(--hero-via), var(--hero-to))' }}`.
  - Add `<PrivacyToggleButton variant="hero" />` next to the `"Tổng số dư"` badge.
  - Render Total Balance with `<BalanceAmount amount={totalBalance} />`.
  - Render each wallet balance in the Wallets Quick List with `<BalanceAmount amount={w.balance} />`.
- In `src/features/wallets/components/wallets-view.tsx`:
  - Render Total Balance and each wallet's `w.balance` using `<BalanceAmount amount={...} />`.

- [ ] **Step 6: Verify typecheck & lint, then commit**

Run: `pnpm typecheck; pnpm lint`
Expected: PASS.

```powershell
git add src/components/balance-amount.tsx src/app/(app)/layout.tsx src/components/app-shell.tsx src/app/(app)/page.tsx src/features/wallets/components/wallets-view.tsx src/features/transactions/components/transaction-form-sheet.tsx
git commit -m "feat(settings): integrate Privacy Mode, accent styling, and transaction defaults across app"
```

---

### Task 5: `/settings` Page & Account/Personalization UI

**Files:**
- Create: `src/features/settings/components/settings-view.tsx`
- Create: `src/app/(app)/settings/page.tsx`
- Create: `src/app/(app)/settings/loading.tsx`

**Interfaces:**
- Consumes: `SessionUser`, `getSessionUser` from `@/lib/session`, `listWallets` from `@/features/wallets/service`, `authClient` from `@/lib/auth-client`, `useUserPreferences` from `@/components/user-preferences-provider`, `updateProfileSchema`, `changePasswordSchema`, `ACCENT_COLORS`, `THEME_PREFERENCES` from `@/features/settings/schema`.
- Produces: `/settings` authenticated route with 3 cards: Profile, Security (Change Password), Personalization.

- [ ] **Step 1: Create `src/features/settings/components/settings-view.tsx`**

Implement `SettingsView` with 3 well-structured cards:
1. **Hồ sơ cá nhân (`ProfileCard`):**
   - Displays read-only Email (`user.email`).
   - Editable `Tên hiển thị` input (`id="settings-display-name"`), validated client-side with `updateProfileSchema`.
   - Submits via `authClient.updateUser({ name: parsed.data.name })`. On success: `toast.success('Đã cập nhật tên hiển thị.')` + `router.refresh()`. On error: inline error + `toast.error(...)`.
2. **Bảo mật — Đổi mật khẩu (`PasswordCard`):**
   - Inputs with show/hide password toggle: `Mật khẩu hiện tại`, `Mật khẩu mới`, `Xác nhận mật khẩu mới`.
   - Checkbox: `Đăng xuất khỏi các thiết bị khác` (default `true`).
   - Validates with `changePasswordSchema` before calling `authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions })`.
   - Maps Better Auth error codes (`INVALID_PASSWORD`, `TOO_MANY_REQUESTS`, etc.) to friendly Vietnamese messages. Resets fields on success and shows `toast.success('Đã đổi mật khẩu thành công.')`.
3. **Cá nhân hóa (`PersonalizationCard`):**
   - **Giao diện (Theme):** 3-option segmented control (`Sáng`, `Tối`, `Hệ thống`), persists via `updatePreferences({ theme })`.
   - **Màu nhấn (Accent Color):** 5 interactive color swatches (`Ngọc lục bảo`, `Xanh dương`, `Tím`, `Hổ phách`, `Hồng`) with `aria-pressed` and live preview, persists via `updatePreferences({ accentColor })`.
   - **Chế độ riêng tư (Privacy Mode):** Accessible switch (`role="switch"`, `aria-checked`) for *"Ẩn số dư mặc định khi mở ứng dụng"*, persists via `updatePreferences({ hideBalancesByDefault })`.
   - **Ví mặc định khi thêm giao dịch:** `<select>` with option `"Tự động (ví dùng gần nhất)"` (`""` -> `null`) + active wallets, persists via `updatePreferences({ defaultWalletId })`.
   - **Loại giao dịch mặc định:** 2-option segmented control (`Chi tiêu` / `Thu nhập`), persists via `updatePreferences({ defaultTransactionType })`.

- [ ] **Step 2: Create `src/app/(app)/settings/page.tsx` and `src/app/(app)/settings/loading.tsx`**

In `src/app/(app)/settings/page.tsx`:

```tsx
import { redirect } from 'next/navigation';
import { SettingsView } from '@/features/settings/components/settings-view';
import { listWallets } from '@/features/wallets/service';
import { getSessionUser } from '@/lib/session';

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const wallets = await listWallets(user.id);

  return <SettingsView user={user} wallets={wallets} />;
}
```

In `src/app/(app)/settings/loading.tsx`: skeleton matching the 3 settings cards (`animate-pulse`).

- [ ] **Step 3: Verify typecheck, lint, and build, then commit**

Run: `pnpm typecheck; pnpm lint; pnpm build`
Expected: PASS.

```powershell
git add src/features/settings/components/settings-view.tsx src/app/(app)/settings/page.tsx src/app/(app)/settings/loading.tsx
git commit -m "feat(settings): add /settings page for profile, password, and personalization"
```

---

### Task 6: E2E Tests & Full Verification

**Files:**
- Create: `tests/e2e/settings.spec.ts`

**Interfaces:**
- Exercises the complete user flow end-to-end against `/settings`, `/`, `/wallets`, `/transactions`, and `/login`.

- [ ] **Step 1: Write `tests/e2e/settings.spec.ts`**

```ts
import { expect, test } from '@playwright/test';

test('user can update display name, change password, and configure personalization', async ({
  page,
}) => {
  const email = `e2e-settings-${Date.now()}@example.com`;
  const oldPassword = 'password123';
  const newPassword = 'newpassword456';

  // Register
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Người Dùng Ban Đầu');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(oldPassword);
  await page.getByRole('button', { name: 'Đăng ký' }).click();
  await expect(page).toHaveURL('/');

  // Navigate to Settings & update display name
  await page.goto('/settings');
  await page.getByLabel('Tên hiển thị').fill('Minh Anh');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByText('Đã cập nhật tên hiển thị.').first()).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue('Minh Anh');

  // Enable default Privacy Mode & switch Accent Color to blue & default type to income
  await page.getByRole('button', { name: 'Xanh dương' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue');

  const privacySwitch = page.getByRole('switch', { name: /Ẩn số dư mặc định/ });
  await privacySwitch.click();
  await expect(privacySwitch).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('button', { name: 'Thu nhập', exact: true }).click();

  // Verify Dashboard masks total balance while Accent persists after reload
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue');
  await expect(page.getByLabel('Số dư đang ẩn').first()).toBeVisible();

  // Verify Add Transaction opens with default type = Thu nhập
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await expect(page.getByRole('tab', { name: 'Thu nhập' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');

  // Change password -> sign out -> sign in with new password
  await page.goto('/settings');
  await page.getByLabel('Mật khẩu hiện tại').fill(oldPassword);
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(newPassword);
  await page.getByLabel('Xác nhận mật khẩu mới').fill(newPassword);
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page.getByText('Đã đổi mật khẩu thành công.').first()).toBeVisible();

  await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
  await page.getByRole('button', { name: 'Đăng xuất' }).last().click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(newPassword);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL('/');
});
```

- [ ] **Step 2: Run full verification suite**

Run:
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:unit`
- `pnpm test:integration` (with PostgreSQL running & migrated)
- `pnpm build`

- [ ] **Step 3: Commit**

```powershell
git add tests/e2e/settings.spec.ts
git commit -m "test(settings): add E2E tests for user management and personalization"
```
