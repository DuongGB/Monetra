# Last-Used Default Category for New Transactions — Short Design

## Intent & Why

When adding a new transaction, Monetra automatically pre-selects the user's most recently used active wallet (`getLastUsedWalletId`), but **Category** always resets to the first item in the list (`categories.find(c => c.kind === initialType)`). Users who repeatedly log transactions under the same category have to re-select it on every entry.

## Scope & Size

**Small change** — pure server-derived automatic default mirroring `getLastUsedWalletId`, with zero database schema changes, zero migrations, and zero new Settings controls.

## Goals

- Automatically remember the most recently used active category **per transaction kind** (`expense` and `income` tracked independently), ordered by `createdAt DESC, id DESC`, skipping archived categories (`categories.archivedAt IS NULL`).
- Pre-select that category when opening the **Add Transaction** sheet (`TransactionFormSheet`) and when switching between **Chi tiêu** (`expense`) and **Thu nhập** (`income`) tabs.
- Fall back gracefully to the first active category of that kind when no prior active category exists (e.g., new user or all previously used categories were archived).
- Preserve existing editing behavior (`editing.categoryId` stays selected for `editing.type`).
- Expose `lastUsedCategoryIds` additively alongside `lastUsedWalletId` in `getMobileOverview` (`/api/mobile/v1/overview`) for mobile parity.

## Non-Goals & Anti-Goals

- **Non-goals:** No fixed default category dropdown in Settings (`PersonalizationCard`), no `user_preferences` DB columns/migrations, no `localStorage` cache.
- **Anti-goals:** Pre-selecting an archived category (would fail server validation on submit), overriding an edited transaction's original category, or breaking `transfer` transactions (which have `categoryId: null`).

## Constraints

- Reuse existing `transactions_user_created_idx (user_id, created_at desc)` — no new migration required.
- Strict separation between Repository (`findLastUsedCategoryIds`), Service (`getLastUsedCategoryIds`), pure UI helper (`resolveDefaultCategoryId`), and React component (`TransactionFormSheet`).

## Approaches Considered

- **Approach A (Selected) — Server-side DB lookup mirroring `getLastUsedWalletId`:** Add `findLastUsedCategoryIds(userId)` returning `{ expense: string | null; income: string | null }`, fetch inside `AuthenticatedLayout`'s existing `Promise.all`, pass through `AppShell` into `TransactionFormSheet`, and expose in `getMobileOverview`. Trade-off: 1 lightweight indexed DB read per layout load in exchange for cross-device consistency, immediate support for existing history, and automatic handling of archived categories.
- **Approach B (Rejected) — Client-only `localStorage`:** Zero DB read, but unsynced across web/mobile devices, blind to prior transaction history, and inconsistent with `lastUsedWalletId`.

## Concrete Design

1. **Types & Repository (`src/features/transactions/schema.ts`, `repository.ts`, `service.ts`):**
   - Export `LastUsedCategoryIds = { expense: string | null; income: string | null }`.
   - `findLastUsedCategoryIds(userId)` runs 2 parallel `limit(1)` queries (for `'expense'` and `'income'`), inner-joining `categories` with `isNull(categories.archivedAt)` and `eq(categories.kind, kind)`, ordered by `desc(transactions.createdAt), desc(transactions.id)`.
   - `getLastUsedCategoryIds(userId)` delegates to `repo.findLastUsedCategoryIds(userId)`.
2. **Layout, Shell & Form (`src/app/(app)/layout.tsx`, `src/components/app-shell.tsx`, `src/features/transactions/defaults.ts`, `src/features/transactions/components/transaction-form-sheet.tsx`):**
   - Pure helper `resolveDefaultCategoryId(categories, type, defaultCategoryIds, editing)` handles initial selection and tab switching (`expense` ↔ `income` ↔ `transfer`).
   - `AuthenticatedLayout` fetches `getLastUsedCategoryIds(userId)` in parallel with `getLastUsedWalletId(userId)` and passes `lastUsedCategoryIds` to `AppShell` -> `TransactionFormSheet` (`defaultCategoryIds`).
   - `createTransactionAction` already calls `revalidatePath('/', 'layout')`, keeping `lastUsedCategoryIds` fresh automatically after every save.
3. **Mobile Overview API (`src/features/mobile/contract.ts`, `src/features/mobile/api.ts`):**
   - Add `lastUsedCategoryIds: { expense: string | null; income: string | null }` to `Overview` and populate it in `getMobileOverview`.

## Verification

- **Unit tests:** `resolveDefaultCategoryId` covering new expense/income with last-used ID, archived/missing ID fallback, tab switching, transfer returning `''`, and edit mode preserving original category.
- **Integration tests (code-checked; run if isolated test DB available):** `getLastUsedCategoryIds` tracking `expense` and `income` independently, skipping archived categories, and ignoring `transfer` transactions.
- **Checks:** `pnpm test:unit`, `pnpm typecheck`, `pnpm lint`.
