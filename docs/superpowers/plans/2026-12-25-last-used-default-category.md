# Last-Used Default Category Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Automatically pre-select the user's most recently used active category (`expense` and `income` tracked independently) when adding a new transaction, mirroring `lastUsedWalletId`.

**Architecture:** Add `findLastUsedCategoryIds(userId)` / `getLastUsedCategoryIds(userId)` returning `{ expense: string | null; income: string | null }` ordered by `createdAt DESC, id DESC` while excluding archived categories; fetch it inside `AuthenticatedLayout`'s existing `Promise.all`; pass through `AppShell` into `TransactionFormSheet` using a pure `resolveDefaultCategoryId` helper; and expose `lastUsedCategoryIds` additively on `/api/mobile/v1/overview`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Drizzle ORM + PostgreSQL, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-25-last-used-default-category-design.md`

## Global Constraints

- Zero database schema changes or migrations; reuse existing `transactions_user_created_idx (user_id, created_at desc)`.
- Do not add Settings UI or `localStorage` state.
- Preserve existing editing behavior (`editing.categoryId` must never be overridden for `editing.type`) and `transfer` behavior (`categoryId: null`).
- Never pre-select an archived category for a new transaction.

## Review Focus

- **Archived last-used category fallback:** If the most recent expense/income transaction used a category that was later archived, `findLastUsedCategoryIds` must skip it and return the next most recently used active category (or `null`), and `resolveDefaultCategoryId` must also guard against stale/unlisted IDs by falling back to `filteredCategories[0]?.id ?? ''`.
- **Kind isolation (`expense` vs `income`):** Adding an income transaction must not overwrite the last-used expense category, and switching tabs (`Chi tiêu` ↔ `Thu nhập`) in `TransactionFormSheet` must select the last-used category for the target tab.
- **Edit mode preservation:** Opening an existing transaction for edit must always keep `editing.categoryId` selected (even if it differs from `lastUsedCategoryIds` or is archived).
- **Transfer transactions ignored:** `transfer` rows (`categoryId: null`) must never clear or pollute `lastUsedCategoryIds`.
- **Optional prop backward compatibility:** `TransactionFormSheet` in `TransactionsView` (edit-only) and any caller omitting `defaultCategoryIds` must continue working without error.

---

### Task 1: `LastUsedCategoryIds` Type & Pure `resolveDefaultCategoryId` Helper

**Files:**
- Modify: `src/features/transactions/schema.ts`
- Create: `src/features/transactions/defaults.ts`
- Test: `tests/unit/transaction-defaults.test.ts`

**Interfaces:**
- Produces:
  - `LastUsedCategoryIds` (`{ expense: string | null; income: string | null }`) in `src/features/transactions/schema.ts`
  - `EMPTY_LAST_USED_CATEGORY_IDS` & `resolveDefaultCategoryId(args)` in `src/features/transactions/defaults.ts`

- [ ] **Step 1: Write failing unit tests in `tests/unit/transaction-defaults.test.ts`**
- [ ] **Step 2: Run Vitest to confirm RED**
- [ ] **Step 3: Export `LastUsedCategoryIds` and implement `src/features/transactions/defaults.ts`**
- [ ] **Step 4: Run Vitest to confirm GREEN**

---

### Task 2: Repository, Service, Mobile Overview API & Integration Tests

**Files:**
- Modify: `src/features/transactions/repository.ts`
- Modify: `src/features/transactions/service.ts`
- Modify: `src/features/mobile/contract.ts`
- Modify: `src/features/mobile/api.ts`
- Modify: `tests/integration/transactions.integration.test.ts`

**Interfaces:**
- Consumes: `LastUsedCategoryIds` from `src/features/transactions/schema.ts`
- Produces:
  - `findLastUsedCategoryIds(userId: string): Promise<LastUsedCategoryIds>` in `src/features/transactions/repository.ts`
  - `getLastUsedCategoryIds(userId: string): Promise<LastUsedCategoryIds>` in `src/features/transactions/service.ts`
  - `Overview.lastUsedCategoryIds` in `src/features/mobile/contract.ts` and `src/features/mobile/api.ts`

- [ ] **Step 1: Add `findLastUsedCategoryIds` and `getLastUsedCategoryIds`**
- [ ] **Step 2: Wire `lastUsedCategoryIds` into `Overview` contract and `getMobileOverview`**
- [ ] **Step 3: Add integration tests in `tests/integration/transactions.integration.test.ts` covering per-kind tracking, archived-category skipping, and transfer immunity**

---

### Task 3: Wire `AuthenticatedLayout` → `AppShell` → `TransactionFormSheet` & Full Verification

**Files:**
- Modify: `src/app/(app)/layout.tsx`
- Modify: `src/components/app-shell.tsx`
- Modify: `src/features/transactions/components/transaction-form-sheet.tsx`

**Interfaces:**
- Consumes: `getLastUsedCategoryIds` from `src/features/transactions/service.ts`, `EMPTY_LAST_USED_CATEGORY_IDS` and `resolveDefaultCategoryId` from `src/features/transactions/defaults.ts`
- Produces: `AppShellProps.lastUsedCategoryIds` and `TransactionFormSheetProps.defaultCategoryIds`

- [ ] **Step 1: Fetch `getLastUsedCategoryIds(userId)` in `src/app/(app)/layout.tsx` and pass to `AppShell`**
- [ ] **Step 2: Forward `lastUsedCategoryIds` from `AppShell` to `TransactionFormSheet` as `defaultCategoryIds`**
- [ ] **Step 3: Use `resolveDefaultCategoryId` in `TransactionFormSheet` for initial category, tab switching, and fallback**
- [ ] **Step 4: Run `pnpm test:unit`, `pnpm typecheck`, `pnpm lint`, `pnpm build` and whole-diff code review**
