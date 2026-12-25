import type { CategoryDto } from '@/features/categories/schema';
import type { LastUsedCategoryIds, TransactionType } from './schema';

export const EMPTY_LAST_USED_CATEGORY_IDS: LastUsedCategoryIds = {
  expense: null,
  income: null,
};

export function resolveDefaultCategoryId({
  categories,
  type,
  defaultCategoryIds,
  editing,
}: {
  categories: readonly (Pick<CategoryDto, 'id' | 'kind'> & { archivedAt?: Date | string | null })[];
  type: TransactionType;
  defaultCategoryIds?: LastUsedCategoryIds | null;
  editing?: { type: TransactionType; categoryId: string | null } | null;
}): string {
  if (type === 'transfer') return '';

  if (editing?.categoryId && editing.type === type) {
    return editing.categoryId;
  }

  const matching = categories.filter((c) => c.kind === type && !c.archivedAt);
  const preferredId = defaultCategoryIds?.[type] ?? null;
  if (preferredId && matching.some((c) => c.id === preferredId)) {
    return preferredId;
  }

  return matching[0]?.id ?? '';
}
