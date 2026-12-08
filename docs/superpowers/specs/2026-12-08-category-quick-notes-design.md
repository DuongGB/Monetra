# Design Spec: Category Quick Notes

**Date:** 2026-12-08
**Status:** Draft for Review

## 1. Goal & Scope

Allow users to customize a list of **Quick Notes** per **Category** and tap them to insert into the transaction `note` field when creating or editing an expense or income transaction.

### Agreed Requirements
- **Scope:** Quick notes belong to each `category` (`expense` and `income`). When a user selects a category in `TransactionFormSheet`, quick notes for that category appear under the `Ghi chú` input. Transfer transactions have no category, so category quick notes are not shown on the `transfer` tab.
- **Management locations:**
  1. **Inside `TransactionFormSheet`:** Tap chips to insert; add a new quick note inline via a `+ Thêm` button; toggle `Sửa`/`Xong` to delete chips safely without accidental taps on mobile.
  2. **Inside `/categories` (`CategoriesView`):** Full quick-notes editor inside the Create/Edit Category modal, plus a subtle count indicator on category cards that have quick notes.
- **Tap behavior (Append):**
  - If `note` is empty → set `note` to the chip text.
  - If `note` already has text → append `", <chip>"`.
  - If the chip already exists as a comma-separated segment (trimmed, case-insensitive) → do not duplicate (no-op).
  - If appending would exceed the `255`-character transaction note limit → do not mutate `note` and show a subtle error toast.
- **Seed behavior:** Default seeded categories start with an empty `quickNotes` array (`[]`).
- **Git constraint:** Do not run `git add` or `git commit`.

---

## 2. Architecture & Data Model

### Database Schema (`src/db/schema/monetra.ts`)
Add a `quick_notes` JSONB column directly on `categories`:

```ts
quickNotes: jsonb('quick_notes')
  .$type<string[]>()
  .notNull()
  .default(sql`'[]'::jsonb`),
```

- Generate a Drizzle migration file via `pnpm db:generate`.
- Because `listCategories()` is already fetched in `(app)/layout.tsx` and passed down to `AppShell`, `TransactionsView`, `TransactionFormSheet`, and `CategoriesView`, no additional database queries or joins are introduced.
- Deleting a category automatically removes its quick notes with no extra foreign key or cleanup logic.

### Validation & Pure Helpers (`src/features/categories/schema.ts` & `src/features/categories/quick-notes.ts`)
Constants:
- `MAX_QUICK_NOTES_PER_CATEGORY = 20`
- `MAX_QUICK_NOTE_LENGTH = 60`
- `MAX_TRANSACTION_NOTE_LENGTH = 255`

Zod schemas in `src/features/categories/schema.ts`:
- `quickNoteItemSchema`: `z.string().trim().min(1, 'Ghi chú nhanh không được để trống').max(60, 'Mỗi ghi chú nhanh tối đa 60 ký tự')`
- `quickNotesArraySchema`: array of `quickNoteItemSchema` transformed to deduplicate case-insensitively (preserving first-seen order), then refined to max `20` items (`Tối đa 20 ghi chú nhanh cho mỗi danh mục`).
- `createCategorySchema`: add `quickNotes: quickNotesArraySchema.optional()` (defaults to `[]`).
- `updateCategorySchema`: add `quickNotes: quickNotesArraySchema.optional()`.
- `CategoryDto`: add `quickNotes: string[]`.

Pure helper module `src/features/categories/quick-notes.ts`:
- `normalizeQuickNotes(notes: string[]): string[]` — trims, drops empty strings, deduplicates case-insensitively while preserving order.
- `hasQuickNote(notes: string[], candidate: string): boolean` — case-insensitive trimmed membership check.
- `isQuickNoteInTransactionNote(currentNote: string, chip: string): boolean` — splits `currentNote` on `,`, trims each segment, and checks case-insensitive equality with `chip.trim()`.
- `appendQuickNote(currentNote: string, chip: string, maxLength = 255): { next: string; status: 'added' | 'duplicate' | 'too_long' }`:
  - Trims `currentNote` and `chip`.
  - If `chip` is empty → `{ next: currentNote, status: 'duplicate' }`.
  - If `isQuickNoteInTransactionNote(currentNote, chip)` → `{ next: currentNote, status: 'duplicate' }`.
  - If `currentNote.trim() === ''` → `{ next: chip, status: 'added' }` (if `chip.length <= maxLength`, else `too_long`).
  - Otherwise `candidate = "${trimmedCurrent}, ${trimmedChip}"`: if `candidate.length <= maxLength` → `{ next: candidate, status: 'added' }`, else `{ next: currentNote, status: 'too_long' }`.

---

## 3. Backend Layer (`src/features/categories/`)

Follow existing separation: `actions.ts` (auth + revalidation) → `service.ts` (validation + business rules) → `repository.ts` (Drizzle queries).

### Repository (`src/features/categories/repository.ts`)
- Update `toCategoryDto` to map `quickNotes: Array.isArray(row.quickNotes) ? row.quickNotes : []`.
- Update `insertCategory` and `updateCategoryRow` to accept `quickNotes?: string[]`.

### Service (`src/features/categories/service.ts`)
- `createCategory` / `updateCategory`: pass validated `quickNotes` through to repository.
- `addCategoryQuickNote(userId: string, categoryId: string, rawNote: unknown): Promise<CategoryDto>`:
  - Validate `categoryId` (UUID) and `rawNote` (`quickNoteItemSchema`).
  - Fetch category via `findCategoryById(userId, categoryId)`; throw `NOT_FOUND` if missing.
  - Reject archived categories with `CONFLICT` (`Không thể chỉnh sửa ghi chú nhanh của danh mục đã lưu trữ.`).
  - Check `hasQuickNote(existing, note)` → throw `CONFLICT` (`Ghi chú nhanh này đã tồn tại trong danh mục.`).
  - Check `existing.length >= 20` → throw `VALIDATION` (`Mỗi danh mục chỉ được tối đa 20 ghi chú nhanh.`).
  - Persist `[...existing, note]` via `updateCategoryRow` and return updated `CategoryDto`.
- `removeCategoryQuickNote(userId: string, categoryId: string, rawNote: unknown): Promise<CategoryDto>`:
  - Validate `categoryId` and `rawNote` (non-empty trimmed string).
  - Fetch category via `findCategoryById(userId, categoryId)`; throw `NOT_FOUND` if missing.
  - Reject archived categories with `CONFLICT`.
  - Filter out matching item (case-insensitive trimmed). If unchanged, return current DTO (idempotent).
  - Persist filtered array via `updateCategoryRow` and return updated `CategoryDto`.

### Server Actions (`src/features/categories/actions.ts`)
- `addCategoryQuickNoteAction(categoryId: string, note: string): Promise<ActionResult<CategoryDto>>`
- `removeCategoryQuickNoteAction(categoryId: string, note: string): Promise<ActionResult<CategoryDto>>`
- Both call `requireSessionUserId()`, invoke the corresponding service method, call `revalidateCategoryPaths()` (`revalidatePath('/', 'layout')`), and wrap errors via `toActionError(error)`.

---

## 4. Frontend UI / UX

### Shared/Dedicated Components
1. **`src/features/transactions/components/transaction-quick-notes.tsx`** (`TransactionQuickNotes`):
   - Props:
     - `categoryId: string`
     - `quickNotes: string[]`
     - `currentNote: string`
     - `disabled?: boolean` (true while form is submitting)
     - `readOnly?: boolean` (true if editing a transaction with an archived category)
     - `onApplyNote: (nextNote: string) => void`
     - `onQuickNotesChange: (categoryId: string, nextQuickNotes: string[]) => void`
   - Behavior:
     - Renders chips in a compact `flex-wrap` container under the `Ghi chú` input.
     - Clicking a chip runs `appendQuickNote(currentNote, chip)`:
       - `'added'` → calls `onApplyNote(next)`.
       - `'too_long'` → shows `toast.error('Ghi chú đã đạt giới hạn 255 ký tự.')`.
       - `'duplicate'` → no-op.
     - Active visual state: chips already present in `currentNote` (via `isQuickNoteInTransactionNote`) show subtle accent styling (`border-accent-500/60 bg-accent-50 text-accent-800 dark:...`).
     - Inline Add: when `!readOnly`, renders a compact `+ Thêm` button (or `+ Thêm ghi chú nhanh` when list is empty). Clicking reveals an inline text input (max 60 chars, Enter to submit, Escape to cancel) + confirm/cancel icon buttons. Submits via `addCategoryQuickNoteAction`, updates local state immediately via `onQuickNotesChange`, shows toast on error.
     - Safe Delete: when `!readOnly && quickNotes.length > 0`, renders a small `Sửa` / `Xong` toggle button. In edit mode, each chip shows a `×` button calling `removeCategoryQuickNoteAction` with per-item loading state.
     - Uses `type="button"` on all buttons and handles `Enter` inside the inline input with `e.preventDefault()` so it never accidentally submits the parent transaction form.

2. **Integration in `src/features/transactions/components/transaction-form-sheet.tsx`**:
   - Maintain a local map `quickNotesOverrides: Record<string, string[]>` so quick notes added/removed inside the open sheet reflect immediately without waiting for RSC refresh or losing form inputs.
   - Render `<TransactionQuickNotes />` directly below the `Ghi chú` input when `type !== 'transfer'` and `effectiveCategoryId` is non-empty.
   - If the selected category is an archived category (`archivedCategoryOption && effectiveCategoryId === archivedCategoryOption.id`), hide `TransactionQuickNotes` (archived categories are not in the active `categories` list and cannot be edited).

3. **`src/features/categories/components/category-quick-notes-editor.tsx`** (`CategoryQuickNotesEditor`):
   - Controlled component (`value: string[]`, `onChange: (next: string[]) => void`, `disabled?: boolean`, `error?: string`).
   - Used inside the Create/Edit Category modal in `src/features/categories/components/categories-view.tsx`.
   - Shows header `Ghi chú nhanh` + counter `X/20`, inline input + `Thêm` button (supports `Enter` with `e.preventDefault()`), inline validation message for empty/duplicate/limit, and removable chips (`×` always visible).
   - On category cards in `CategoriesView`, show a subtle pill/text `${c.quickNotes.length} ghi chú nhanh` when `c.quickNotes.length > 0`.

---

## 5. Error Handling & Edge Cases

- **Form submission isolation:** Pressing `Enter` in the quick-note input inside `TransactionFormSheet` or `CategoriesView` modal must add the quick note and `preventDefault()` so it does not submit the outer form.
- **Loading & double-submit protection:** Disable add/delete buttons while their Server Action is in flight.
- **Archived category on edit:** Do not allow adding/removing quick notes on an archived category (guarded on both UI and backend).
- **Transfer tab:** Hide `TransactionQuickNotes` when `type === 'transfer'`.
- **Accessibility:** All icon-only buttons have Vietnamese `aria-label` attributes; chips use `<button type="button">` with focus-visible rings; error messages use `role="alert"`.

---

## 6. Verification & Testing Plan

1. **Unit tests (`tests/unit/category-quick-notes.test.ts`):**
   - `quickNotesArraySchema`: trims whitespace, rejects empty/too-long (>60) items, deduplicates case-insensitively preserving order, enforces max 20 items.
   - `appendQuickNote` & `isQuickNoteInTransactionNote`: empty note, append with comma, duplicate detection (case-insensitive & whitespace), 255-char boundary.
2. **Integration tests (`tests/integration/categories.integration.test.ts`):**
   - Create category with `quickNotes`, verify persistence and deduplication.
   - Update category `quickNotes`.
   - `addCategoryQuickNote` & `removeCategoryQuickNote`: happy paths, duplicate `CONFLICT`, max-20 `VALIDATION`, archived category `CONFLICT`, cross-user / missing category `NOT_FOUND`.
3. **Static & build checks:**
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test:unit`
   - `pnpm test:integration` (if local test database is available; otherwise report clearly).
