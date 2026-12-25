import { describe, expect, it } from 'vitest';
import type { CategoryDto } from '@/features/categories/schema';
import {
  EMPTY_LAST_USED_CATEGORY_IDS,
  resolveDefaultCategoryId,
} from '@/features/transactions/defaults';

const makeCategory = (id: string, kind: 'expense' | 'income', name: string): CategoryDto => ({
  id,
  name,
  kind,
  icon: 'tag',
  color: '#10b981',
  archivedAt: null,
  quickNotes: [],
});

const CATEGORIES: CategoryDto[] = [
  makeCategory('exp-food', 'expense', 'Ăn uống'),
  makeCategory('exp-coffee', 'expense', 'Cà phê'),
  makeCategory('inc-salary', 'income', 'Lương'),
  makeCategory('inc-freelance', 'income', 'Freelance'),
];

describe('resolveDefaultCategoryId', () => {
  it('picks the last-used active category matching the selected transaction type', () => {
    const lastUsed = { expense: 'exp-coffee', income: 'inc-freelance' };

    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'expense',
        defaultCategoryIds: lastUsed,
      }),
    ).toBe('exp-coffee');

    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'income',
        defaultCategoryIds: lastUsed,
      }),
    ).toBe('inc-freelance');
  });

  it('falls back to the first active category when no last-used ID exists or when it is archived/missing', () => {
    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'expense',
        defaultCategoryIds: EMPTY_LAST_USED_CATEGORY_IDS,
      }),
    ).toBe('exp-food');

    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'expense',
        defaultCategoryIds: { expense: 'exp-archived', income: 'inc-freelance' },
      }),
    ).toBe('exp-food');
  });

  it('never picks an archived category even when the caller passes an unfiltered categories list', () => {
    const unfiltered: CategoryDto[] = [
      { ...makeCategory('exp-archived-first', 'expense', 'Đã lưu trữ'), archivedAt: new Date('2026-01-01T00:00:00Z') },
      { ...makeCategory('exp-archived-last', 'expense', 'Gần nhất đã lưu trữ'), archivedAt: new Date('2026-02-01T00:00:00Z') },
      makeCategory('exp-active', 'expense', 'Ăn uống'),
    ];

    expect(
      resolveDefaultCategoryId({
        categories: unfiltered,
        type: 'expense',
        defaultCategoryIds: { expense: 'exp-archived-last', income: null },
      }),
    ).toBe('exp-active');
  });

  it('never picks a category of the wrong kind even if defaultCategoryIds is mismatched', () => {
    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'expense',
        defaultCategoryIds: { expense: 'inc-freelance', income: 'exp-coffee' },
      }),
    ).toBe('exp-food');
  });

  it('returns empty string for transfer transactions or when no categories exist for that kind', () => {
    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'transfer',
        defaultCategoryIds: { expense: 'exp-coffee', income: 'inc-freelance' },
      }),
    ).toBe('');

    expect(
      resolveDefaultCategoryId({
        categories: [],
        type: 'expense',
        defaultCategoryIds: { expense: 'exp-coffee', income: null },
      }),
    ).toBe('');
  });

  it('preserves the original category when editing an existing transaction of the same type, even if archived', () => {
    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'expense',
        defaultCategoryIds: { expense: 'exp-coffee', income: 'inc-freelance' },
        editing: { type: 'expense', categoryId: 'exp-archived-old' },
      }),
    ).toBe('exp-archived-old');

    // Switching type while editing uses the target type's last-used default
    expect(
      resolveDefaultCategoryId({
        categories: CATEGORIES,
        type: 'income',
        defaultCategoryIds: { expense: 'exp-coffee', income: 'inc-freelance' },
        editing: { type: 'expense', categoryId: 'exp-food' },
      }),
    ).toBe('inc-freelance');
  });
});
