# User Management & Personalization — Design Spec

**Date:** 2026-12-08
**Project:** Monetra
**Status:** Draft for review

---

## 1. Goal & Shared Understanding

Add a dedicated user account management and personalization subsystem (`/settings`) to Monetra so authenticated users can manage their profile/security and tailor the web app experience across devices.

### Confirmed Requirements
1. **Account Management**
   - Change **display name** (`user.name`).
   - Change **password** via Better Auth (requires current password, minimum 8 characters, optional sign-out of other sessions).
2. **Personalization (Synced to User Account)**
   - **Privacy Mode:** Quick toggle to mask/unmask balances (`•••••• ₫`) + account-level option to hide balances by default when opening the app. Scope is strictly **Total Balance and individual Wallet Balances** (Dashboard & Wallets views); Transactions and Reports continue showing amounts normally.
   - **Transaction Defaults:** Choose a default wallet (`auto` = last used wallet, or a specific active wallet) and default transaction type (`expense` | `income`) when opening the Add Transaction sheet.
   - **Theme & Accent Color Sync:** Persist `theme` (`light` | `dark` | `system`) and `accentColor` (`emerald` | `blue` | `violet` | `amber` | `rose`) in PostgreSQL so preferences follow the user across devices, with zero flash on initial render.

### Out of Scope (YAGNI)
- Email change / email verification flow.
- Password reset / forgot password via email.
- Avatar image upload / external object storage.
- Account deletion or data export.
- Custom budget cycle start day or compact currency formatting.

---

## 2. Architecture & Data Model

### 2.1 Database Schema (`src/db/schema/monetra.ts`)

Add three PostgreSQL enums and a dedicated `user_preferences` table (1-to-1 with Better Auth's `user` table), keeping authentication tables untouched:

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

- **Lazy initialization:** Existing and new users do not require an eagerly seeded row. When no row exists, `getUserPreferences(userId)` returns `DEFAULT_USER_PREFERENCES`. The first update performs an `INSERT ... ON CONFLICT (user_id) DO UPDATE`.
- **Migration:** Additive Drizzle migration (`drizzle/0002_*.sql`) generated via `pnpm db:generate`.

### 2.2 Backend Feature Module (`src/features/settings/`)

Follows Monetra's existing layered pattern (`schema.ts` -> `repository.ts` -> `service.ts` -> `actions.ts`):

- **`schema.ts`**
  - Constants & types: `THEME_PREFERENCES`, `ACCENT_COLORS`, `DEFAULT_TRANSACTION_TYPES`, `UserPreferencesDto`, `DEFAULT_USER_PREFERENCES`.
  - `updateProfileSchema`: `name` trimmed string, length `2..50`.
  - `changePasswordSchema`:
    - `currentPassword`: non-empty string.
    - `newPassword`: string, length `8..128`, refined to differ from `currentPassword`.
    - `confirmPassword`: refined to match `newPassword`.
    - `revokeOtherSessions`: boolean, default `true`.
  - `updatePreferencesSchema`: partial object allowing updates to any subset of `theme`, `accentColor`, `hideBalancesByDefault`, `defaultWalletId` (`uuid | null`), `defaultTransactionType`.
- **`repository.ts`**
  - `findUserPreferences(userId)`: returns raw DB row or `null`.
  - `upsertUserPreferences(userId, patch)`: inserts with defaults merged with `patch`, or updates changed fields + `updatedAt`.
- **`service.ts`**
  - `getUserPreferences(userId)`: loads row + checks if `defaultWalletId` references an active (non-archived) wallet owned by `userId`. If the wallet is archived or missing, resolves `defaultWalletId` to `null`.
  - `updateUserPreferences(userId, rawInput)`: validates via `updatePreferencesSchema`; when `defaultWalletId` is a non-null UUID, verifies the wallet exists, belongs to `userId`, and has `archivedAt IS NULL` (otherwise throws `AppError('NOT_FOUND', 'Ví mặc định không hợp lệ hoặc đã lưu trữ.')`). Persists via `upsertUserPreferences` and returns the normalized `UserPreferencesDto`.
- **`actions.ts`** (`'use server'`)
  - `updatePreferencesAction(input: unknown): Promise<ActionResult<UserPreferencesDto>>`: authenticates via `requireSessionUserId()`, delegates to `service.updateUserPreferences()`, calls `revalidatePath('/', 'layout')`, returns `ok(dto)` / `toActionError(error)`.

### 2.3 Authentication & Session Updates

- **`src/lib/auth.ts`**: Add rate-limiting rule for password changes under `rateLimit.customRules`:
  - `'/change-password': { window: 60, max: 5 }`
- **`src/lib/session.ts`**: Add `getSessionUser = cache(async () => ...)` returning `{ id: string; name: string; email: string } | null`, and have `getSessionUserId()` delegate to `getSessionUser()` to avoid duplicate session lookups per request.
- **Profile & Password mutations**:
  - **Display Name:** Client form validates with `updateProfileSchema`, calls `authClient.updateUser({ name })`, shows Vietnamese toast feedback, and calls `router.refresh()` so `AppShell` and Server Components immediately reflect the updated name.
  - **Password:** Client form validates with `changePasswordSchema`, calls `authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions })`, clears password fields on success, and maps Better Auth error codes (e.g., invalid password, rate-limited) to clear Vietnamese error messages without exposing internal details.

---

## 3. Personalization Runtime & UI Integration

### 3.1 `UserPreferencesProvider` & Zero-Flicker Theme/Accent Sync

- **`src/app/layout.tsx`**: Extend `THEME_INIT_SCRIPT` to also read `localStorage.getItem('monetra-accent')` and set `document.documentElement.dataset.accent` (validated against the 5 allowed values) before React hydration.
- **`src/components/user-preferences-provider.tsx`** (`'use client'`):
  - Mounted in `src/app/(app)/layout.tsx` with `initialPreferences: UserPreferencesDto` loaded from PostgreSQL.
  - Exposes context:
    - `preferences: UserPreferencesDto`
    - `balancesHidden: boolean` (initialized from `preferences.hideBalancesByDefault`; toggled in-session without mutating DB)
    - `toggleBalancesHidden: () => void`
    - `updatePreferences: (patch: UpdatePreferencesInput) => Promise<ActionResult<UserPreferencesDto>>`
  - **Theme & Accent sync:** On mount (and whenever `preferences` updates), syncs `preferences.theme` into `ThemeProvider` (`setTheme`) and `preferences.accentColor` into `document.documentElement.dataset.accent` + `localStorage('monetra-accent')`.
  - **`ThemeToggle` integration:** When mounted inside `UserPreferencesProvider`, changing theme from the sidebar or mobile top bar updates local UI immediately and persists `{ theme }` via `updatePreferences` in the background (outside `(app)`, e.g. on `/login`, `ThemeToggle` continues to work locally via `ThemeProvider`).

### 3.2 Semantic Accent Color Tokens (`src/app/globals.css`)

- Define an `@theme` `accent` color scale (`--color-accent-50` through `--color-accent-950`) plus Hero Card gradient tokens (`--hero-from`, `--hero-via`, `--hero-to`, `--selection-bg`) defaulting to the current `emerald` palette.
- Define attribute overrides for `html[data-accent="blue"]`, `html[data-accent="violet"]`, `html[data-accent="amber"]`, and `html[data-accent="rose"]` (for both light and `.dark` modes).
- Migrate brand/UI chrome elements from hardcoded `emerald-*` to `accent-*`:
  - Primary CTA buttons (`Thêm giao dịch`, primary form submit buttons)
  - Active navigation states & focus rings (`AppShell`, `ThemeToggle`)
  - `BrandLogo` mark
  - Dashboard Hero Balance Card gradient
  - `::selection` highlight
- **Financial semantic separation:** Income (`--income` / green) and Expense (`--expense` / rose) colors remain fixed and independent of `data-accent`.

### 3.3 Privacy Mode UI

- **`src/components/balance-amount.tsx`** (`'use client'`):
  - Props: `{ amount: number; className?: string }`.
  - Reads `balancesHidden` from `useUserPreferences()`.
  - Renders `•••••• ₫` with `aria-label="Số dư đang ẩn"` when hidden, or `formatVnd(amount)` when visible.
- **Scoped usage (exact match to approved scope):**
  - `src/app/(app)/page.tsx`: Dashboard Hero Total Balance and each wallet balance in the Wallets Quick List.
  - `src/features/wallets/components/wallets-view.tsx`: Total Balance summary and each wallet card's balance.
  - Transactions (`TransactionsView`) and Reports (`ReportsView`) are **not** masked.
- **Quick Toggle (`Eye` / `EyeOff`):**
  - Available in `AppShell` (desktop sidebar footer/header & compact bar, mobile top bar) and on the Dashboard Hero Card badge row for 1-click toggling.

### 3.4 Transaction Defaults Integration

- **`src/app/(app)/layout.tsx`**: Resolves `effectiveDefaultWalletId = preferences.defaultWalletId ?? lastUsedWalletId` and passes both `defaultWalletId` and `defaultTransactionType={preferences.defaultTransactionType}` to `AppShell` -> `TransactionFormSheet`.
- **`TransactionFormSheet`**: Accepts optional `defaultTransactionType?: 'expense' | 'income'` (defaults to `'expense'`). Used only when creating a new transaction (`!editing`); editing an existing transaction always preserves `editing.type` and `editing.walletId`.

### 3.5 `/settings` Page & `AppShell` Navigation

- **Route:** `src/app/(app)/settings/page.tsx` (+ `loading.tsx`)
  - Server Component fetches `user`, `preferences`, and active `wallets`, rendering `SettingsView` (`src/features/settings/components/settings-view.tsx`).
  - Organized into 3 responsive cards with accessible labels, loading states, inline field errors, and toast notifications:
    1. **Hồ sơ cá nhân:** Read-only Email display + Display Name input & Save button.
    2. **Bảo mật:** Change Password form (Current Password, New Password, Confirm New Password, checkbox *"Đăng xuất khỏi các thiết bị khác"* checked by default) with password visibility toggles.
    3. **Cá nhân hóa:**
       - Theme selector (`Sáng / Tối / Theo hệ thống`)
       - Accent Color swatch picker (5 presets with live preview and `aria-pressed`)
       - Privacy Mode switch (*"Ẩn số dư mặc định khi mở ứng dụng"*)
       - Default Wallet select (*"Tự động (ví dùng gần nhất)"* + active wallets)
       - Default Transaction Type segmented control (*"Chi tiêu"* / *"Thu nhập"*)
- **`AppShell` updates:**
  - Receives `user: { name: string; email: string }`.
  - Desktop sidebar: adds `Cài đặt` (`/settings`, `Settings` icon) to `DESKTOP_NAV_ITEMS`, and shows a compact user profile link (initials badge + `user.name` + `user.email`) linking to `/settings`.
  - Mobile top bar: adds a compact Privacy Mode eye toggle button and a Settings icon link (`/settings`) with 40x40 touch targets.

---

## 4. Error Handling & Edge Cases

| Scenario | Handling |
|---|---|
| User has no `user_preferences` row yet | `getUserPreferences` returns `DEFAULT_USER_PREFERENCES`; first write upserts cleanly. |
| Configured `defaultWalletId` is archived | `getUserPreferences` detects `archivedAt !== null` and returns `null`, falling back to last-used wallet. |
| Configured `defaultWalletId` is deleted | DB FK `ON DELETE SET NULL` clears the column automatically. |
| User submits another user's `defaultWalletId` | `updateUserPreferences` verifies ownership (`userId`) and throws `NOT_FOUND`. |
| Wrong current password / rate-limited | Better Auth returns error -> mapped to clear Vietnamese message; form stays interactive and never leaks raw stack/error details. |
| New password equals current password or < 8 chars | Blocked by Zod validation with inline field error before submission. |
| Theme changed while logged in on Device A, opened on Device B | Device B loads DB preference in `AuthenticatedLayout` and syncs `localStorage` + DOM immediately. |

---

## 5. Testing & Verification Strategy

1. **Unit Tests (`tests/unit/settings-schema.test.ts`)**
   - `updateProfileSchema`: trimming, min/max length, whitespace-only rejection.
   - `changePasswordSchema`: min length 8, mismatch confirm, same-as-current rejection, default `revokeOtherSessions = true`.
   - `updatePreferencesSchema`: valid enums, invalid enum rejection, nullable UUID `defaultWalletId`.
2. **Integration Tests (`tests/integration/settings.integration.test.ts`)**
   - Default preferences returned when no row exists.
   - Upsert creates row on first update and merges partial updates on subsequent calls.
   - Rejects `defaultWalletId` owned by another user or archived wallet.
   - Archiving or deleting the default wallet gracefully falls back to `null`.
3. **E2E Tests (`tests/e2e/settings.spec.ts`)**
   - Update display name -> persists across reload and updates sidebar.
   - Change password -> sign out -> sign in with new password succeeds.
   - Toggle Privacy Mode & default hide setting -> Dashboard & Wallets mask balances (`•••••• ₫`) while Transactions still display amounts.
   - Change Accent Color & Theme -> `data-accent` and `.dark` persist across reload.
   - Configure default wallet & default transaction type -> Add Transaction sheet opens pre-populated accordingly.
4. **Verification Gate**
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test:unit`
   - `pnpm test:integration` (when DB is running)
   - `pnpm build`
