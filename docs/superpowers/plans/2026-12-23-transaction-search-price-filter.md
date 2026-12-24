# Transaction Search & Price Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Vietnamese accent-insensitive note search (`q`) and inclusive amount range filtering (`minAmount` / `maxAmount`) to `/transactions`, preserving URL state, cursor pagination, and input focus.

**Architecture:** Extend the existing server-side URL `searchParams` filtering flow (`page.tsx` → `service.ts` → `repository.ts` + `loadMoreTransactionsAction`). Enable PostgreSQL's `unaccent` extension via a Drizzle migration so `unaccent(note) ILIKE unaccent(pattern) ESCAPE '\'` matches both accented and unaccented Vietnamese text, while `gte`/`lte` filter `transactions.amount`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Drizzle ORM, PostgreSQL 16 / Neon (`unaccent`), Zod 4, Tailwind CSS 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-transaction-search-price-filter-design.md`

## Global Constraints

- `transactions.note` is `varchar(255)` nullable; `transactions.amount` is positive integer `bigint` in `[1, MAX_AMOUNT]` (`MAX_AMOUNT = 999_999_999_999`).
- Follow existing layer boundaries: `page.tsx` / `actions.ts` → `service.ts` → `repository.ts`, with Zod schemas in `schema.ts`.
- Web `/transactions` only; do not change Mobile API (`/api/mobile/v1/transactions`).
- Support Vietnamese amount shorthand (`500k`, `1.5tr`, `500.000`, `500000`) via existing `parseVndInput` in `src/lib/money.ts`.
- Preserve input focus when URL `searchParams` update (do not remount `TransactionsView` on filter changes).
- Vietnamese UI copy matching existing Monetra conventions.

## Review Focus

1. **Vietnamese `đ`/`Đ` and tone marks without accents:** searching `dien` must match `Tiền điện` and `ca phe` / `cà phê` must match `Cà phê` (pinned in Task 2 integration test).
2. **SQL LIKE wildcard characters (`%`, `_`, `\`):** searching `50%` or `a_b` must match literally and not act as SQL wildcards (pinned in Task 1 unit test + Task 2 integration test).
3. **Null notes:** transactions with `note: null` must be excluded when `q` is active and included when `q` is empty/whitespace (pinned in Task 2 integration test).
4. **Malformed URL params & invalid/inverted price ranges:** URL `?minAmount=abc&maxAmount=-5` must not crash `/transactions`; UI must show inline validation when an amount input is invalid or `Từ > Đến`; repository must return `[]` if `minAmount > maxAmount` (pinned in Task 1 unit test, Task 2 integration test, and Task 3 UI validation).
5. **Cursor pagination ("Tải thêm") with active search & price filters:** loading the next page must preserve `q`, `minAmount`, and `maxAmount` and never leak non-matching rows (pinned in Task 2 integration test + Task 3 `onLoadMore`).

---

### Task 1: Query Schema & Filter Helpers

**Files:**
- Create: `src/features/transactions/filters.ts`
- Modify: `src/features/transactions/schema.ts:74-84`
- Test: `tests/unit/transaction-schema.test.ts`

**Interfaces:**
- Consumes: `MAX_AMOUNT` from `@/lib/money`
- Produces:
  - `escapeLikePattern(input: string): string` in `src/features/transactions/filters.ts`
  - `normalizeSearchQuery(raw: string | undefined): string | undefined` in `src/features/transactions/filters.ts`
  - `parseAmountSearchParam(raw: string | undefined): number | undefined` in `src/features/transactions/filters.ts`
  - Extended `listTransactionsQuerySchema` (`q?: string`, `minAmount?: number`, `maxAmount?: number`) and `ListTransactionsQuery` in `src/features/transactions/schema.ts`

- [ ] **Step 1: Write failing unit tests in `tests/unit/transaction-schema.test.ts`**

Add tests for `escapeLikePattern`, `normalizeSearchQuery`, `parseAmountSearchParam`, and the new `q` / `minAmount` / `maxAmount` fields on `listTransactionsQuerySchema`:

```ts
describe('transaction search & amount filter helpers', () => {
  it('escapes SQL LIKE wildcards and backslashes', () => {
    expect(escapeLikePattern('50% off_item\\test')).toBe('50\\% off\\_item\\\\test');
  });

  it('normalizes search query strings from URL params', () => {
    expect(normalizeSearchQuery(undefined)).toBeUndefined();
    expect(normalizeSearchQuery('   ')).toBeUndefined();
    expect(normalizeSearchQuery('  cà phê  ')).toBe('cà phê');
    expect(normalizeSearchQuery('a'.repeat(300))).toHaveLength(255);
  });

  it('parses valid positive integer amount URL params and ignores invalid ones', () => {
    expect(parseAmountSearchParam('500000')).toBe(500_000);
    expect(parseAmountSearchParam('1')).toBe(1);
    expect(parseAmountSearchParam(undefined)).toBeUndefined();
    expect(parseAmountSearchParam('')).toBeUndefined();
    expect(parseAmountSearchParam('0')).toBeUndefined();
    expect(parseAmountSearchParam('-500')).toBeUndefined();
    expect(parseAmountSearchParam('500.5')).toBeUndefined();
    expect(parseAmountSearchParam('abc')).toBeUndefined();
    expect(parseAmountSearchParam('9999999999999')).toBeUndefined();
  });

  it('validates q, minAmount, and maxAmount in listTransactionsQuerySchema', () => {
    expect(
      listTransactionsQuerySchema.parse({ q: '  ca phe  ', minAmount: 100_000, maxAmount: 500_000 }),
    ).toMatchObject({ q: 'ca phe', minAmount: 100_000, maxAmount: 500_000 });

    expect(listTransactionsQuerySchema.parse({ q: '   ' }).q).toBeUndefined();
    expect(listTransactionsQuerySchema.safeParse({ q: 'a'.repeat(256) }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ minAmount: 0 }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ maxAmount: -10 }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ minAmount: 100.5 }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run unit tests to verify they fail**

Run: `pnpm exec vitest run --project unit tests/unit/transaction-schema.test.ts`
Expected: FAIL because `src/features/transactions/filters.ts` does not exist and `listTransactionsQuerySchema` does not accept `q`, `minAmount`, `maxAmount`.

- [ ] **Step 3: Create `src/features/transactions/filters.ts`**

Implement:
- `export function escapeLikePattern(input: string): string` — replaces `\\`, `%`, `_` with `\\$&`.
- `export function normalizeSearchQuery(raw: string | undefined): string | undefined` — trims `raw`; returns `undefined` if empty; otherwise `trimmed.slice(0, 255)`.
- `export function parseAmountSearchParam(raw: string | undefined): number | undefined` — trims `raw`; requires `/^\d+$/`; converts to `Number`; returns value if `Number.isSafeInteger(n) && n >= 1 && n <= MAX_AMOUNT`, else `undefined`.

- [ ] **Step 4: Extend `listTransactionsQuerySchema` in `src/features/transactions/schema.ts`**

Add to `listTransactionsQuerySchema`:
- `q`: `z.preprocess((v) => (typeof v === 'string' ? v.trim() || undefined : v), z.string().max(255).optional())`
- `minAmount`: `z.number().int().min(1).max(MAX_AMOUNT).optional()`
- `maxAmount`: `z.number().int().min(1).max(MAX_AMOUNT).optional()`

- [ ] **Step 5: Run unit tests to verify they pass**

Run: `pnpm exec vitest run --project unit tests/unit/transaction-schema.test.ts`
Expected: PASS (all tests in file green).

- [ ] **Step 6: Commit**

```bash
git add src/features/transactions/filters.ts src/features/transactions/schema.ts tests/unit/transaction-schema.test.ts
git commit -m "feat(transactions): add query schema and helpers for note search and amount range"
```

---

### Task 2: PostgreSQL `unaccent` Migration & Repository Query

**Files:**
- Create: `drizzle/0014_enable_unaccent.sql`
- Modify: `drizzle/meta/_journal.json`
- Modify: `src/features/transactions/repository.ts:55-106`
- Test: `tests/integration/transactions.integration.test.ts`

**Interfaces:**
- Consumes: `escapeLikePattern` from `./filters`, `ListTransactionsQuery` fields from `./schema`
- Produces:
  - Drizzle migration `0014_enable_unaccent` enabling PostgreSQL `unaccent` extension
  - `listTransactionRows(userId, filters)` supporting `q?: string`, `minAmount?: number`, `maxAmount?: number`

- [ ] **Step 1: Add migration `drizzle/0014_enable_unaccent.sql` and register in `drizzle/meta/_journal.json`**

Create `drizzle/0014_enable_unaccent.sql`:
```sql
CREATE EXTENSION IF NOT EXISTS unaccent;
```
Append entry `{ "idx": 14, "version": "7", "when": 1798015600000, "tag": "0014_enable_unaccent", "breakpoints": true }` to `entries` in `drizzle/meta/_journal.json`.

- [ ] **Step 2: Write failing integration tests in `tests/integration/transactions.integration.test.ts`**

Add an integration test covering:
- Vietnamese accented & unaccented note search (`ca phe` and `cà phê` both match `Cà phê sữa đá`; `dien` matches `Tiền điện tháng 4`; case-insensitive)
- Transactions with `note: null` excluded when `q` is provided
- Literal wildcard matching (`50%` matches `Giảm 50% grab` and does NOT match `500k tiền nhà`; `a_b` matches `mã a_b` and does NOT match `axb`)
- `minAmount` only (`>= 500_000`), `maxAmount` only (`<= 100_000`), inclusive range (`minAmount: 100_000, maxAmount: 500_000`), exact amount (`minAmount: 500_000, maxAmount: 500_000`), inverted range (`minAmount: 600_000, maxAmount: 100_000` returns `[]`)
- Combined `q` + `minAmount` + cursor pagination (`limit: 1` followed by second call with `cursor`, returning only matching items without duplicates or leaks)

- [ ] **Step 3: Run migration on test DB and run integration test to verify it fails**

Run: `pnpm db:migrate` (against test/local DB per project setup) and `pnpm exec vitest run --project integration tests/integration/transactions.integration.test.ts`
Expected: FAIL on the new search/price filter assertions because `listTransactionRows` ignores `q`, `minAmount`, `maxAmount`.

- [ ] **Step 4: Implement `q`, `minAmount`, `maxAmount` filtering in `src/features/transactions/repository.ts`**

Import `lte` from `drizzle-orm` and `escapeLikePattern` from `./filters`.
Extend `listTransactionRows` `filters` parameter type with `q?: string; minAmount?: number; maxAmount?: number;`.
Add conditions:
- If `filters.q`:
  ```ts
  const pattern = `%${escapeLikePattern(filters.q)}%`;
  conditions.push(sql`unaccent(${transactions.note}) ILIKE unaccent(${pattern}) ESCAPE '\\'`);
  ```
- If `filters.minAmount !== undefined`: `conditions.push(gte(transactions.amount, filters.minAmount));`
- If `filters.maxAmount !== undefined`: `conditions.push(lte(transactions.amount, filters.maxAmount));`

- [ ] **Step 5: Run integration tests to verify they pass**

Run: `pnpm exec vitest run --project integration tests/integration/transactions.integration.test.ts`
Expected: PASS (all existing and new integration tests green).

- [ ] **Step 6: Commit**

```bash
git add drizzle/0014_enable_unaccent.sql drizzle/meta/_journal.json src/features/transactions/repository.ts tests/integration/transactions.integration.test.ts
git commit -m "feat(transactions): support unaccent note search and amount range in repository"
```

---

### Task 3: `/transactions` Page & Interactive Filter UI

**Files:**
- Modify: `src/app/(app)/transactions/page.tsx:11-80`
- Modify: `src/features/transactions/components/transactions-view.tsx:1-255`

**Interfaces:**
- Consumes:
  - `normalizeSearchQuery`, `parseAmountSearchParam` from `@/features/transactions/filters`
  - `parseVndInput` from `@/lib/money`
  - `listTransactions` (with `q`, `minAmount`, `maxAmount`) and `loadMoreTransactionsAction`
- Produces:
  - URL query params `q`, `minAmount`, `maxAmount` on `/transactions`
  - Search input + `Từ` / `Đến` amount range inputs in `TransactionsView`

- [ ] **Step 1: Update `src/app/(app)/transactions/page.tsx`**

- Add `q?: string | string[]`, `minAmount?: string | string[]`, `maxAmount?: string | string[]` to `PageProps['searchParams']`.
- Parse using `normalizeSearchQuery(firstParam(sp.q))`, `parseAmountSearchParam(firstParam(sp.minAmount))`, `parseAmountSearchParam(firstParam(sp.maxAmount))`.
- Include `q`, `minAmount`, `maxAmount` in `filters` and pass them to `listTransactions(userId, { ... })`.
- Remove `key={JSON.stringify(filters)}` from `<TransactionsView />` so typing in the search/amount inputs never remounts the component or drops focus.

- [ ] **Step 2: Update `src/features/transactions/components/transactions-view.tsx`**

- Extend `TransactionsViewProps['filters']` with `q?: string; minAmount?: number; maxAmount?: number;`.
- Add local input states (`searchInput`, `minInput`, `maxInput`) initialized from `filters` (format numeric `minAmount`/`maxAmount` using Vietnamese grouping e.g. `500.000` when syncing from URL) and sync them via `prevFilters` render-time comparison (matching the existing `prevInitialItems` pattern in this component) when URL filters change externally (e.g., "Xóa bộ lọc" or browser back/forward).
- Add helper `navigateWithFilters(nextFilters, mode: 'push' | 'replace')` that serializes `month`, `walletId`, `categoryId`, `type`, `q`, `minAmount`, `maxAmount` into `URLSearchParams` and calls `router.replace` (for text/amount typing) or `router.push` (for select dropdowns).
- Debounce `searchInput` (~300ms) to call `navigateWithFilters(..., 'replace')`, plus immediate apply on `Enter` and clear button (`X`) when non-empty.
- Parse `minInput` / `maxInput` via `parseVndInput`:
  - Empty string → `undefined`.
  - Non-empty invalid string → set inline error `"Số tiền không hợp lệ (vd: 500k, 1.5tr, 500.000)"` and do not push to URL.
  - Both valid and `min > max` → set inline error `"Số tiền 'Từ' không được lớn hơn 'Đến'"` and do not push to URL.
  - Valid → clear error and commit to URL via `router.replace` on `Enter`, `onBlur`, or after ~400ms debounce.
- Render the new top row inside the filter `<section>` above the 4 existing select controls:
  - Search input (`type="search"`, `aria-label="Tìm theo ghi chú"`, placeholder `"Tìm theo ghi chú..."`, leading `Search` icon, trailing clear `X` button).
  - Two amount inputs (`inputMode="text"`, `aria-label="Số tiền từ"`, placeholder `"Từ (vd: 500k)"` and `aria-label="Số tiền đến"`, placeholder `"Đến (vd: 2tr)"`).
  - Inline error message (`role="alert"`) below the row when `amountError` is set.
- Update `hasFilters` to include `filters.q`, `filters.minAmount`, `filters.maxAmount`.
- Update `onLoadMore` to pass `q: filters.q`, `minAmount: filters.minAmount`, `maxAmount: filters.maxAmount` to `loadMoreTransactionsAction`.

- [ ] **Step 3: Run typecheck, lint, unit tests, and integration tests**

Run:
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:unit`
- `pnpm test:integration`
Expected: All commands exit 0 with no errors.

- [ ] **Step 4: Commit**

```bash
git add src/app/(app)/transactions/page.tsx src/features/transactions/components/transactions-view.tsx
git commit -m "feat(transactions): add note search and amount range filter UI"
```
