# Category Quick Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow users to create, manage, and tap per-category quick notes to populate or append to transaction notes in both the transaction form and the `/categories` page.

**Architecture:** Store `quick_notes` as a `jsonb` `string[]` column directly on the existing `categories` table so `CategoryDto` carries `quickNotes` everywhere with zero extra queries. Add pure normalization/append helpers, Zod validation, two dedicated Server Actions (`addCategoryQuickNoteAction`, `removeCategoryQuickNoteAction`), a controlled editor for `/categories`, and an inline picker with safe delete mode inside `TransactionFormSheet`.

**Tech Stack:** Next.js 16 (App Router, Server Actions), React 19, TypeScript, Drizzle ORM (PostgreSQL), Zod v4, Tailwind CSS v4, Lucide React, Sonner, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-category-quick-notes-design.md`

## Global Constraints

- **No git staging/commits:** Do NOT run `git add` or `git commit` at any point.
- **No destructive DB migrations without approval:** Generate the Drizzle migration file with `pnpm db:generate`, but do NOT run `pnpm db:migrate` / `pnpm db:push` against a live database without explicit user approval.
- **Vietnamese UI copy:** All labels, placeholders, validation messages, toasts, and `aria-label`s must be in natural Vietnamese.
- **Limits:** Max `20` quick notes per category; max `60` characters per quick note; max `255` characters for transaction `note`.
- **Clean layer separation:** `actions.ts` (session + revalidate) → `service.ts` (validation + business logic) → `repository.ts` (Drizzle queries).

## Review Focus

1. **Trailing comma / whitespace in existing transaction `note`:** If `note` is `"Ăn sáng, "` and user taps `"Cà phê"`, result must be `"Ăn sáng, Cà phê"`, not `"Ăn sáng, , Cà phê"`. (Pinned in Task 1 unit tests.)
2. **Vietnamese Unicode case-insensitive dedup:** `"Cà Phê"` and `"cà phê"` must be treated as duplicates in both `normalizeQuickNotes` and `isQuickNoteInTransactionNote`. (Pinned in Task 1 unit tests.)
3. **Exact length boundaries:** Quick note length `60` passes, `61` fails; combined transaction note length `255` passes (`'added'`), `256` fails (`'too_long'`). (Pinned in Task 1 unit tests.)
4. **Partial category update preserves `quickNotes`:** Calling `updateCategory(userId, id, { name: 'New' })` without `quickNotes` must keep existing `quickNotes` intact. (Pinned in Task 2 integration tests.)
5. **Form Enter-key isolation:** Pressing `Enter` in quick-note inputs inside `TransactionQuickNotes` or `CategoryQuickNotesEditor` must call `e.preventDefault()` so the parent `<form>` does not submit prematurely. (Implemented and verified in Tasks 3 & 4.)

---

## File Structure

- Create: `src/features/categories/quick-notes.ts` — pure helpers (`MAX_QUICK_NOTES_PER_CATEGORY`, `MAX_QUICK_NOTE_LENGTH`, `MAX_TRANSACTION_NOTE_LENGTH`, `normalizeQuickNotes`, `hasQuickNote`, `isQuickNoteInTransactionNote`, `appendQuickNote`).
- Modify: `src/features/categories/schema.ts` — add `quickNoteItemSchema`, `quickNotesArraySchema`, extend `createCategorySchema`, `updateCategorySchema`, `CategoryDto`.
- Create: `tests/unit/category-quick-notes.test.ts` — unit tests for helpers and schemas.
- Modify: `src/db/schema/monetra.ts` — add `quickNotes` `jsonb` column on `categories`.
- Create (generated): `drizzle/0004_*.sql` + snapshot via `pnpm db:generate`.
- Modify: `src/features/categories/repository.ts` — map/insert/update `quickNotes`.
- Modify: `src/features/categories/service.ts` — support `quickNotes` in create/update + add `addCategoryQuickNote` and `removeCategoryQuickNote`.
- Modify: `src/features/categories/actions.ts` — add `addCategoryQuickNoteAction` and `removeCategoryQuickNoteAction`.
- Modify: `tests/integration/categories.integration.test.ts` — integration tests for quick notes CRUD and error cases.
- Create: `src/features/categories/components/category-quick-notes-editor.tsx` — controlled quick-notes editor for `/categories` modal.
- Modify: `src/features/categories/components/categories-view.tsx` — wire `CategoryQuickNotesEditor` into modal and show quick-note count on category cards.
- Create: `src/features/transactions/components/transaction-quick-notes.tsx` — chip picker + inline add + safe delete toggle for `TransactionFormSheet`.
- Modify: `src/features/transactions/components/transaction-form-sheet.tsx` — render `TransactionQuickNotes` below `Ghi chú` input with local override state.

---

### Task 1: Quick Notes Pure Helpers & Validation Schema (TDD)

**Files:**
- Create: `src/features/categories/quick-notes.ts`
- Modify: `src/features/categories/schema.ts`
- Test: `tests/unit/category-quick-notes.test.ts`

**Interfaces:**
- Consumes: `zod`
- Produces:
  - `MAX_QUICK_NOTES_PER_CATEGORY = 20`
  - `MAX_QUICK_NOTE_LENGTH = 60`
  - `MAX_TRANSACTION_NOTE_LENGTH = 255`
  - `normalizeQuickNotes(notes: readonly string[]): string[]`
  - `hasQuickNote(notes: readonly string[], candidate: string): boolean`
  - `isQuickNoteInTransactionNote(currentNote: string, chip: string): boolean`
  - `appendQuickNote(currentNote: string, chip: string, maxLength?: number): { next: string; status: 'added' | 'duplicate' | 'too_long' }`
  - `quickNoteItemSchema`, `quickNotesArraySchema`, updated `createCategorySchema`, `updateCategorySchema`, `CategoryDto` (with `quickNotes: string[]`).

- [ ] **Step 1: Write failing unit tests in `tests/unit/category-quick-notes.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import {
  MAX_QUICK_NOTES_PER_CATEGORY,
  MAX_QUICK_NOTE_LENGTH,
  MAX_TRANSACTION_NOTE_LENGTH,
  appendQuickNote,
  hasQuickNote,
  isQuickNoteInTransactionNote,
  normalizeQuickNotes,
} from '@/features/categories/quick-notes';
import {
  createCategorySchema,
  quickNoteItemSchema,
  quickNotesArraySchema,
  updateCategorySchema,
} from '@/features/categories/schema';

describe('category quick notes helpers', () => {
  it('normalizes by trimming, dropping blanks, and deduplicating case-insensitively with Unicode support', () => {
    expect(
      normalizeQuickNotes(['  Ăn sáng ', '', '   ', 'Cà Phê', 'cà phê', 'ĂN SÁNG', 'Trà sữa']),
    ).toEqual(['Ăn sáng', 'Cà Phê', 'Trà sữa']);
  });

  it('checks membership case-insensitively with trimming', () => {
    expect(hasQuickNote(['Cà phê', 'Ăn trưa'], '  cà Phê ')).toBe(true);
    expect(hasQuickNote(['Cà phê'], 'Trà đá')).toBe(false);
  });

  it('appends to empty, non-empty, and trailing-comma transaction notes cleanly', () => {
    expect(appendQuickNote('', 'Cà phê')).toEqual({ next: 'Cà phê', status: 'added' });
    expect(appendQuickNote('   ', 'Cà phê')).toEqual({ next: 'Cà phê', status: 'added' });
    expect(appendQuickNote('Ăn sáng', 'Cà phê')).toEqual({
      next: 'Ăn sáng, Cà phê',
      status: 'added',
    });
    expect(appendQuickNote('Ăn sáng, ', 'Cà phê')).toEqual({
      next: 'Ăn sáng, Cà phê',
      status: 'added',
    });
  });

  it('detects duplicates case-insensitively across comma-separated segments', () => {
    expect(isQuickNoteInTransactionNote('Ăn sáng, Cà Phê', 'cà phê')).toBe(true);
    expect(isQuickNoteInTransactionNote('Ăn sáng, Cà phê sữa', 'Cà phê')).toBe(false);
    expect(appendQuickNote('Ăn sáng, Cà Phê', 'cà phê')).toEqual({
      next: 'Ăn sáng, Cà Phê',
      status: 'duplicate',
    });
  });

  it('enforces exact 255-character transaction note boundary', () => {
    const base249 = 'a'.repeat(249);
    // 249 + ", " (2) + 4 = 255 -> allowed
    expect(appendQuickNote(base249, 'bbbb', MAX_TRANSACTION_NOTE_LENGTH)).toEqual({
      next: `${base249}, bbbb`,
      status: 'added',
    });
    // 249 + ", " (2) + 5 = 256 -> too_long
    expect(appendQuickNote(base249, 'bbbbb', MAX_TRANSACTION_NOTE_LENGTH)).toEqual({
      next: base249,
      status: 'too_long',
    });
  });
});

describe('category quick notes schemas', () => {
  it('validates single quick note item length boundaries', () => {
    expect(quickNoteItemSchema.parse('  Cà phê  ')).toBe('Cà phê');
    expect(quickNoteItemSchema.parse('x'.repeat(MAX_QUICK_NOTE_LENGTH))).toHaveLength(
      MAX_QUICK_NOTE_LENGTH,
    );
    expect(() => quickNoteItemSchema.parse('   ')).toThrow();
    expect(() => quickNoteItemSchema.parse('x'.repeat(MAX_QUICK_NOTE_LENGTH + 1))).toThrow();
  });

  it('deduplicates quickNotesArraySchema and enforces max 20 unique items', () => {
    expect(quickNotesArraySchema.parse(['Ăn sáng', 'ăn sáng', 'Cà phê'])).toEqual([
      'Ăn sáng',
      'Cà phê',
    ]);
    const twenty = Array.from({ length: MAX_QUICK_NOTES_PER_CATEGORY }, (_, i) => `Ghi chú ${i + 1}`);
    expect(quickNotesArraySchema.parse(twenty)).toHaveLength(MAX_QUICK_NOTES_PER_CATEGORY);

    const twentyOne = [...twenty, 'Ghi chú 21'];
    expect(() => quickNotesArraySchema.parse(twentyOne)).toThrow();
  });

  it('allows optional quickNotes in createCategorySchema and updateCategorySchema', () => {
    const created = createCategorySchema.parse({
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
      quickNotes: ['Ăn sáng', 'Cà phê'],
    });
    expect(created.quickNotes).toEqual(['Ăn sáng', 'Cà phê']);

    const updatedWithoutNotes = updateCategorySchema.parse({ name: 'Ăn uống 2' });
    expect(updatedWithoutNotes.quickNotes).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm test:unit tests/unit/category-quick-notes.test.ts`
Expected: FAIL (module `@/features/categories/quick-notes` not found).

- [ ] **Step 3: Create `src/features/categories/quick-notes.ts`**

```ts
export const MAX_QUICK_NOTES_PER_CATEGORY = 20;
export const MAX_QUICK_NOTE_LENGTH = 60;
export const MAX_TRANSACTION_NOTE_LENGTH = 255;

function normalizeKey(value: string): string {
  return value.trim().toLocaleLowerCase('vi');
}

export function normalizeQuickNotes(notes: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of notes) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeKey(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function hasQuickNote(notes: readonly string[], candidate: string): boolean {
  const key = normalizeKey(candidate);
  if (!key) return false;
  return notes.some((item) => normalizeKey(item) === key);
}

export function isQuickNoteInTransactionNote(currentNote: string, chip: string): boolean {
  const key = normalizeKey(chip);
  if (!key) return false;
  return currentNote
    .split(',')
    .map((segment) => normalizeKey(segment))
    .some((segment) => segment === key);
}

export type AppendQuickNoteResult = {
  next: string;
  status: 'added' | 'duplicate' | 'too_long';
};

export function appendQuickNote(
  currentNote: string,
  chip: string,
  maxLength = MAX_TRANSACTION_NOTE_LENGTH,
): AppendQuickNoteResult {
  const trimmedChip = chip.trim();
  if (!trimmedChip) {
    return { next: currentNote, status: 'duplicate' };
  }

  if (isQuickNoteInTransactionNote(currentNote, trimmedChip)) {
    return { next: currentNote, status: 'duplicate' };
  }

  const trimmedCurrent = currentNote.trim().replace(/,\s*$/, '').trim();
  if (!trimmedCurrent) {
    if (trimmedChip.length > maxLength) {
      return { next: currentNote, status: 'too_long' };
    }
    return { next: trimmedChip, status: 'added' };
  }

  const candidate = `${trimmedCurrent}, ${trimmedChip}`;
  if (candidate.length > maxLength) {
    return { next: currentNote, status: 'too_long' };
  }

  return { next: candidate, status: 'added' };
}
```

- [ ] **Step 4: Update `src/features/categories/schema.ts`**

Add `quickNoteItemSchema`, `quickNotesArraySchema`, and `quickNotes` to `createCategorySchema`, `updateCategorySchema`, and `CategoryDto`:

```ts
import { z } from 'zod';
import {
  MAX_QUICK_NOTES_PER_CATEGORY,
  MAX_QUICK_NOTE_LENGTH,
  normalizeQuickNotes,
} from './quick-notes';

export const categoryKindSchema = z.enum(['expense', 'income']);
export type CategoryKind = z.infer<typeof categoryKindSchema>;

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Mã màu không hợp lệ');

export const quickNoteItemSchema = z
  .string()
  .trim()
  .min(1, 'Ghi chú nhanh không được để trống')
  .max(MAX_QUICK_NOTE_LENGTH, `Mỗi ghi chú nhanh tối đa ${MAX_QUICK_NOTE_LENGTH} ký tự`);

export const quickNotesArraySchema = z
  .array(quickNoteItemSchema)
  .transform((items) => normalizeQuickNotes(items))
  .refine(
    (items) => items.length <= MAX_QUICK_NOTES_PER_CATEGORY,
    `Tối đa ${MAX_QUICK_NOTES_PER_CATEGORY} ghi chú nhanh cho mỗi danh mục`,
  );

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự'),
  kind: categoryKindSchema,
  icon: z.string().trim().min(1).max(50),
  color: hexColorSchema,
  quickNotes: quickNotesArraySchema.optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự').optional(),
  icon: z.string().trim().min(1).max(50).optional(),
  color: hexColorSchema.optional(),
  quickNotes: quickNotesArraySchema.optional(),
});

export interface CategoryDto {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  quickNotes: string[];
  archivedAt: Date | null;
}
```

- [ ] **Step 5: Run unit tests to verify they pass**

Run: `pnpm test:unit tests/unit/category-quick-notes.test.ts`
Expected: PASS (all tests green).

---

### Task 2: Database Schema, Migration, Repository, Service & Server Actions

**Files:**
- Modify: `src/db/schema/monetra.ts` (categories table)
- Generate: `drizzle/0004_*.sql` (via `pnpm db:generate`)
- Modify: `src/features/categories/repository.ts`
- Modify: `src/features/categories/service.ts`
- Modify: `src/features/categories/actions.ts`
- Test: `tests/integration/categories.integration.test.ts`

**Interfaces:**
- Consumes: `quickNoteItemSchema`, `quickNotesArraySchema`, `hasQuickNote`, `MAX_QUICK_NOTES_PER_CATEGORY`, `CategoryDto` from Task 1.
- Produces:
  - `categories.quickNotes` DB column (`jsonb`, default `'[]'::jsonb`)
  - `addCategoryQuickNote(userId: string, id: string, rawNote: unknown): Promise<CategoryDto>`
  - `removeCategoryQuickNote(userId: string, id: string, rawNote: unknown): Promise<CategoryDto>`
  - `addCategoryQuickNoteAction(categoryId: string, note: string): Promise<ActionResult<CategoryDto>>`
  - `removeCategoryQuickNoteAction(categoryId: string, note: string): Promise<ActionResult<CategoryDto>>`

- [ ] **Step 1: Add `quickNotes` column to `categories` in `src/db/schema/monetra.ts`**

Import `jsonb` from `drizzle-orm/pg-core` and add on `categories`:

```ts
quickNotes: jsonb('quick_notes')
  .$type<string[]>()
  .notNull()
  .default(sql`'[]'::jsonb`),
```

- [ ] **Step 2: Generate Drizzle migration file**

Run: `pnpm db:generate`
Verify the generated SQL contains `ALTER TABLE "categories" ADD COLUMN "quick_notes" jsonb DEFAULT '[]'::jsonb NOT NULL;` (and nothing destructive). Do NOT run `db:migrate` without user approval.

- [ ] **Step 3: Update `src/features/categories/repository.ts`**

Update `toCategoryDto`, `insertCategory`, and `updateCategoryRow`:
- In `toCategoryDto`: `quickNotes: Array.isArray(row.quickNotes) ? row.quickNotes : []`
- In `insertCategory`: accept `quickNotes?: string[]` in `data` and pass `quickNotes: data.quickNotes ?? []`
- In `updateCategoryRow`: accept `quickNotes?: string[]` in `Partial<{ name: string; icon: string; color: string; quickNotes: string[]; archivedAt: Date | null }>` (note: when `quickNotes` is `undefined`, do not overwrite existing value).

- [ ] **Step 4: Update `src/features/categories/service.ts`**

Add `addCategoryQuickNote` and `removeCategoryQuickNote`:

```ts
export async function addCategoryQuickNote(
  userId: string,
  id: string,
  rawNote: unknown,
): Promise<CategoryDto> {
  const categoryId = categoryIdSchema.parse(id);
  const note = quickNoteItemSchema.parse(rawNote);
  const existing = await repo.findCategoryById(userId, categoryId);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  if (existing.archivedAt !== null) {
    throw new AppError('CONFLICT', 'Không thể chỉnh sửa ghi chú nhanh của danh mục đã lưu trữ.');
  }
  const currentNotes = Array.isArray(existing.quickNotes) ? existing.quickNotes : [];
  if (hasQuickNote(currentNotes, note)) {
    throw new AppError('CONFLICT', 'Ghi chú nhanh này đã tồn tại trong danh mục.');
  }
  if (currentNotes.length >= MAX_QUICK_NOTES_PER_CATEGORY) {
    throw new AppError(
      'VALIDATION',
      `Mỗi danh mục chỉ được tối đa ${MAX_QUICK_NOTES_PER_CATEGORY} ghi chú nhanh.`,
    );
  }
  const updated = await repo.updateCategoryRow(userId, categoryId, {
    quickNotes: [...currentNotes, note],
  });
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  return updated;
}

export async function removeCategoryQuickNote(
  userId: string,
  id: string,
  rawNote: unknown,
): Promise<CategoryDto> {
  const categoryId = categoryIdSchema.parse(id);
  const note = z.string().trim().min(1, 'Ghi chú nhanh không hợp lệ').parse(rawNote);
  const existing = await repo.findCategoryById(userId, categoryId);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  if (existing.archivedAt !== null) {
    throw new AppError('CONFLICT', 'Không thể chỉnh sửa ghi chú nhanh của danh mục đã lưu trữ.');
  }
  const currentNotes = Array.isArray(existing.quickNotes) ? existing.quickNotes : [];
  const targetKey = note.toLocaleLowerCase('vi');
  const nextNotes = currentNotes.filter((item) => item.trim().toLocaleLowerCase('vi') !== targetKey);
  const updated = await repo.updateCategoryRow(userId, categoryId, {
    quickNotes: nextNotes,
  });
  if (!updated) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  return updated;
}
```

- [ ] **Step 5: Add Server Actions in `src/features/categories/actions.ts`**

```ts
export async function addCategoryQuickNoteAction(
  categoryId: string,
  note: string,
): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.addCategoryQuickNote(userId, categoryId, note);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeCategoryQuickNoteAction(
  categoryId: string,
  note: string,
): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.removeCategoryQuickNote(userId, categoryId, note);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}
```

- [ ] **Step 6: Add integration tests in `tests/integration/categories.integration.test.ts`**

Add a `it('manages category quickNotes via create, update, addCategoryQuickNote, and removeCategoryQuickNote', ...)` test covering:
- Creating category with `quickNotes: ['Ăn sáng', 'ăn sáng', 'Cà phê']` persists `['Ăn sáng', 'Cà phê']`.
- Updating category `name` without `quickNotes` preserves `['Ăn sáng', 'Cà phê']`.
- Updating category `quickNotes` replaces the list.
- `addCategoryQuickNote` appends new note, rejects duplicate (`CONFLICT`), rejects >20 (`VALIDATION`), rejects archived category (`CONFLICT`), rejects other user (`NOT_FOUND`).
- `removeCategoryQuickNote` removes case-insensitively, is idempotent when missing, rejects archived category (`CONFLICT`) and other user (`NOT_FOUND`).

---

### Task 3: Category Quick Notes Editor in `/categories`

**Files:**
- Create: `src/features/categories/components/category-quick-notes-editor.tsx`
- Modify: `src/features/categories/components/categories-view.tsx`

**Interfaces:**
- Consumes: `MAX_QUICK_NOTES_PER_CATEGORY`, `MAX_QUICK_NOTE_LENGTH`, `hasQuickNote` from `src/features/categories/quick-notes.ts`; `CategoryDto` (with `quickNotes`) from `src/features/categories/schema.ts`.
- Produces: `CategoryQuickNotesEditor` component (`{ value: string[]; onChange: (next: string[]) => void; disabled?: boolean; error?: string }`).

- [ ] **Step 1: Create `src/features/categories/components/category-quick-notes-editor.tsx`**

Implement a clean, accessible controlled component:
- Header row: label `Ghi chú nhanh` + counter `${value.length}/${MAX_QUICK_NOTES_PER_CATEGORY}`.
- Inline input (`maxLength={MAX_QUICK_NOTE_LENGTH}`, placeholder `"VD: Ăn sáng, Cà phê..."`) + `Thêm` button (`type="button"`).
- `onKeyDown`: when `e.key === 'Enter'`, call `e.preventDefault()` and trigger `handleAdd()` (never submits parent `<form>`).
- Validation before adding: empty → inline error; duplicate (`hasQuickNote`) → `'Ghi chú nhanh này đã tồn tại.'`; limit reached → `'Mỗi danh mục tối đa 20 ghi chú nhanh.'`.
- Chip list: `flex flex-wrap gap-1.5` showing each note with a `×` remove button (`type="button"`, `aria-label={`Xóa ghi chú nhanh ${item}`}`).
- Empty hint when `value.length === 0`: `"Chưa có ghi chú nhanh nào. Thêm để chọn nhanh khi ghi giao dịch."`

- [ ] **Step 2: Integrate into `src/features/categories/components/categories-view.tsx`**

- Add `quickNotes` state (`useState<string[]>([])`).
- In `openCreate`: `setQuickNotes([])`.
- In `openEdit(c)`: `setQuickNotes(c.quickNotes)`.
- In `onSubmit`: pass `quickNotes` to `updateCategoryAction(editing.id, { name, color, quickNotes })` and `createCategoryAction({ name, kind, icon: 'tag', color, quickNotes })`.
- Render `<CategoryQuickNotesEditor value={quickNotes} onChange={setQuickNotes} disabled={pending} error={fieldErrors.quickNotes?.[0]} />` inside the `<Dialog>` form after the color picker.
- On active category cards (`visible.map`), display a subtle sub-label `${c.quickNotes.length} ghi chú nhanh` below `c.name` when `c.quickNotes.length > 0`.

---

### Task 4: Transaction Quick Notes Picker in `TransactionFormSheet`

**Files:**
- Create: `src/features/transactions/components/transaction-quick-notes.tsx`
- Modify: `src/features/transactions/components/transaction-form-sheet.tsx`

**Interfaces:**
- Consumes:
  - `appendQuickNote`, `hasQuickNote`, `isQuickNoteInTransactionNote`, `MAX_QUICK_NOTES_PER_CATEGORY`, `MAX_QUICK_NOTE_LENGTH` from `@/features/categories/quick-notes`
  - `addCategoryQuickNoteAction`, `removeCategoryQuickNoteAction` from `@/features/categories/actions`
- Produces:
  - `TransactionQuickNotes` component integrated into `TransactionFormSheet`.

- [ ] **Step 1: Create `src/features/transactions/components/transaction-quick-notes.tsx`**

Implement:
- Props:
  ```ts
  interface TransactionQuickNotesProps {
    categoryId: string;
    quickNotes: string[];
    currentNote: string;
    disabled?: boolean;
    onApplyNote: (nextNote: string) => void;
    onQuickNotesChange: (categoryId: string, nextQuickNotes: string[]) => void;
  }
  ```
- Local state: `adding` (boolean), `draft` (string), `savingAdd` (boolean), `editMode` (boolean), `removingNote` (string | null), `inlineError` (string | null).
- Reset `adding`, `draft`, `editMode`, `inlineError` when `categoryId` changes (pass `key={effectiveCategoryId}` from parent or handle cleanly).
- Chip tap (`!editMode`):
  - Run `appendQuickNote(currentNote, chip)`.
  - If `'added'` → `onApplyNote(result.next)`.
  - If `'too_long'` → `toast.error('Ghi chú đã đạt giới hạn 255 ký tự.')`.
  - Active styling when `isQuickNoteInTransactionNote(currentNote, chip)`.
- Safe delete mode:
  - When `quickNotes.length > 0`, show compact `Sửa` / `Xong` button (`type="button"`).
  - In `editMode`, each chip displays a `×` remove button calling `removeCategoryQuickNoteAction(categoryId, chip)`; on success call `onQuickNotesChange(categoryId, res.data.quickNotes)` and `toast.success('Đã xóa ghi chú nhanh.')`; on error show `toast.error(res.error.message)`.
- Inline add:
  - Compact `+ Thêm` (or `+ Thêm ghi chú nhanh` when empty) button, disabled when `quickNotes.length >= MAX_QUICK_NOTES_PER_CATEGORY`.
  - When `adding` is true, render inline `<input>` (`maxLength={MAX_QUICK_NOTE_LENGTH}`, `autoFocus`) + confirm (`Check`) + cancel (`X`) buttons.
  - `onKeyDown`: `Enter` → `e.preventDefault(); void handleAdd();`; `Escape` → `e.preventDefault(); closeAdd();`.
  - Client-side pre-check for empty / duplicate before calling `addCategoryQuickNoteAction(categoryId, trimmed)`.
  - On success: `onQuickNotesChange(categoryId, res.data.quickNotes)`, close inline input, `toast.success('Đã thêm ghi chú nhanh.')`.

- [ ] **Step 2: Integrate into `src/features/transactions/components/transaction-form-sheet.tsx`**

- Add `const [quickNotesOverrides, setQuickNotesOverrides] = useState<Record<string, string[]>>({});`.
- Resolve selected active category:
  ```ts
  const selectedCategory =
    type !== 'transfer'
      ? filteredCategories.find((c) => c.id === effectiveCategoryId) ?? null
      : null;
  const activeQuickNotes = selectedCategory
    ? (quickNotesOverrides[selectedCategory.id] ?? selectedCategory.quickNotes)
    : [];
  ```
- Directly below the `#tx-note` input (and above its `fieldErrors.note`), render:
  ```tsx
  {selectedCategory && (
    <TransactionQuickNotes
      key={selectedCategory.id}
      categoryId={selectedCategory.id}
      quickNotes={activeQuickNotes}
      currentNote={note}
      disabled={pending}
      onApplyNote={setNote}
      onQuickNotesChange={(catId, next) =>
        setQuickNotesOverrides((prev) => ({ ...prev, [catId]: next }))
      }
    />
  )}
  ```

---

### Task 5: Verification & Diff Review

- [ ] **Step 1: Run unit tests**
  Run: `pnpm test:unit`
  Expected: All unit tests pass.

- [ ] **Step 2: Run typecheck and lint**
  Run: `pnpm typecheck; pnpm lint`
  Expected: Zero TypeScript errors, zero ESLint errors.

- [ ] **Step 3: Check integration tests (if DB already migrated & running, or note migration requirement)**
  Note: Since `db:migrate` is not run without explicit user approval, check whether test DB has the column or ask user before running `pnpm db:migrate` / `pnpm test:integration`.

- [ ] **Step 4: Review `git status` and `git diff`**
  Verify no unrelated files were modified and NO `git add` or `git commit` was performed.
