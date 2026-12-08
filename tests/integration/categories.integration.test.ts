import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { closeDb, db } from '@/db';
import { transactions, wallets } from '@/db/schema';
import {
  addCategoryQuickNote,
  archiveCategory,
  createCategory,
  deleteCategory,
  listCategories,
  removeCategoryQuickNote,
  unarchiveCategory,
  updateCategory,
} from '@/features/categories/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('categories service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('allows same name across expense and income, blocks duplicate active name in same kind, and allows reuse after archive', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const exp = await createCategory(u1, {
      name: 'Khác',
      kind: 'expense',
      icon: 'tag',
      color: '#64748b',
    });
    const inc = await createCategory(u1, {
      name: 'Khác',
      kind: 'income',
      icon: 'wallet',
      color: '#64748b',
    });
    expect(exp.id).not.toBe(inc.id);

    await expect(
      createCategory(u1, { name: 'Khác', kind: 'expense', icon: 'tag', color: '#64748b' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    await expect(updateCategory(u2, exp.id, { name: 'Hack' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    const [wallet] = await db
      .insert(wallets)
      .values({ userId: u1, name: 'Tiền mặt', type: 'cash', openingBalance: 0 })
      .returning();
    await db.insert(transactions).values({
      userId: u1,
      type: 'expense',
      amount: 10_000,
      walletId: wallet!.id,
      categoryId: exp.id,
      occurredAt: new Date(),
    });

    await expect(deleteCategory(u1, exp.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    await archiveCategory(u1, exp.id);

    const recreated = await createCategory(u1, {
      name: 'Khác',
      kind: 'expense',
      icon: 'tag',
      color: '#64748b',
    });
    await deleteCategory(u1, recreated.id);

    const activeExpense = await listCategories(u1, { kind: 'expense' });
    expect(activeExpense).toHaveLength(0);

    const withArchivedExpense = await listCategories(u1, {
      kind: 'expense',
      includeArchived: true,
    });
    expect(withArchivedExpense).toHaveLength(1);
    expect(withArchivedExpense[0]!.id).toBe(exp.id);
    expect(withArchivedExpense[0]!.archivedAt).not.toBeNull();

    // User 2 cannot unarchive User 1's category
    await expect(unarchiveCategory(u2, exp.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Unarchiving fails with CONFLICT when an active category of same kind & name exists
    const blocker = await createCategory(u1, {
      name: 'Khác',
      kind: 'expense',
      icon: 'tag',
      color: '#64748b',
    });
    await expect(unarchiveCategory(u1, exp.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    await deleteCategory(u1, blocker.id);

    // Unarchiving succeeds once no active conflict exists
    await unarchiveCategory(u1, exp.id);
    const restoredExpense = await listCategories(u1, { kind: 'expense' });
    expect(restoredExpense).toHaveLength(1);
    expect(restoredExpense[0]!.id).toBe(exp.id);
    expect(restoredExpense[0]!.archivedAt).toBeNull();
  });

  it('supports updating fields, enforces update duplicate name conflict, respects includeArchived, and rejects non-UUID ids', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const c1 = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
    });
    const c2 = await createCategory(u1, {
      name: 'Di chuyển',
      kind: 'expense',
      icon: 'car',
      color: '#3b82f6',
    });
    const inc = await createCategory(u1, {
      name: 'Lương',
      kind: 'income',
      icon: 'briefcase',
      color: '#16a34a',
    });

    const updated = await updateCategory(u1, c1.id, {
      name: 'Ăn trưa',
      icon: 'coffee',
      color: '#f97316',
    });
    expect(updated.id).toBe(c1.id);
    expect(updated.name).toBe('Ăn trưa');
    expect(updated.kind).toBe('expense');
    expect(updated.icon).toBe('coffee');
    expect(updated.color).toBe('#f97316');

    await expect(updateCategory(u1, c1.id, { name: 'Di chuyển' })).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    await expect(archiveCategory(u2, c1.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(deleteCategory(u2, c1.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    await archiveCategory(u1, c2.id);

    const activeAll = await listCategories(u1);
    expect(activeAll.map((c) => c.id)).toEqual([c1.id, inc.id]);

    const withArchivedAll = await listCategories(u1, { includeArchived: true });
    expect(withArchivedAll).toHaveLength(3);
    const archivedC2 = withArchivedAll.find((c) => c.id === c2.id);
    expect(archivedC2?.archivedAt).not.toBeNull();

    await expect(updateCategory(u1, 'not-a-uuid', { name: 'X' })).rejects.toBeInstanceOf(ZodError);
    await expect(archiveCategory(u1, 'not-a-uuid')).rejects.toBeInstanceOf(ZodError);
    await expect(unarchiveCategory(u1, 'not-a-uuid')).rejects.toBeInstanceOf(ZodError);
    await expect(deleteCategory(u1, 'not-a-uuid')).rejects.toBeInstanceOf(ZodError);
  });

  it('manages category quickNotes via create, update, addCategoryQuickNote, and removeCategoryQuickNote', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const created = await createCategory(u1, {
      name: 'Ăn uống',
      kind: 'expense',
      icon: 'utensils',
      color: '#ef4444',
      quickNotes: ['  Ăn sáng ', 'ăn sáng', 'Cà phê'],
    });
    expect(created.quickNotes).toEqual(['Ăn sáng', 'Cà phê']);

    // Partial update without quickNotes preserves existing quickNotes
    const renamed = await updateCategory(u1, created.id, { name: 'Ăn uống & Cafe' });
    expect(renamed.quickNotes).toEqual(['Ăn sáng', 'Cà phê']);

    // Updating quickNotes replaces the list with deduplication
    const replaced = await updateCategory(u1, created.id, {
      quickNotes: ['Ăn trưa', 'Trà sữa', 'trà sữa'],
    });
    expect(replaced.quickNotes).toEqual(['Ăn trưa', 'Trà sữa']);

    // Add single quick note
    const afterAdd = await addCategoryQuickNote(u1, created.id, '  Ăn tối  ');
    expect(afterAdd.quickNotes).toEqual(['Ăn trưa', 'Trà sữa', 'Ăn tối']);

    // Reject duplicate (case-insensitive)
    await expect(addCategoryQuickNote(u1, created.id, 'ăn tối')).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    // Reject other user
    await expect(addCategoryQuickNote(u2, created.id, 'Hack')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    // Remove case-insensitively and verify idempotency
    const afterRemove = await removeCategoryQuickNote(u1, created.id, 'TRÀ SỮA');
    expect(afterRemove.quickNotes).toEqual(['Ăn trưa', 'Ăn tối']);
    const afterIdempotentRemove = await removeCategoryQuickNote(u1, created.id, 'Không tồn tại');
    expect(afterIdempotentRemove.quickNotes).toEqual(['Ăn trưa', 'Ăn tối']);

    // Enforce max 20 items
    const twenty = Array.from({ length: 20 }, (_, i) => `Mục ${i + 1}`);
    await updateCategory(u1, created.id, { quickNotes: twenty });
    await expect(addCategoryQuickNote(u1, created.id, 'Mục 21')).rejects.toMatchObject({
      code: 'VALIDATION',
    });

    // Reject edits on archived category
    await archiveCategory(u1, created.id);
    await expect(addCategoryQuickNote(u1, created.id, 'Mới')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await expect(removeCategoryQuickNote(u1, created.id, 'Mục 1')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
  });
});
