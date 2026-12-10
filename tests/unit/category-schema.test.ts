import { describe, expect, it } from 'vitest';
import { createCategorySchema, updateCategorySchema } from '@/features/categories/schema';

describe('category update compatibility', () => {
  it('strips kind and leaves omitted quick notes absent', () => {
    expect(updateCategorySchema.parse({ kind: 'income' })).toEqual({});
    expect(updateCategorySchema.parse({})).not.toHaveProperty('quickNotes');
    expect(updateCategorySchema.parse({ quickNotes: undefined })).toEqual({
      quickNotes: undefined,
    });
  });

  it('normalizes shared fields consistently for creation and update', () => {
    const input = { name: '  Food  ', icon: '  circle  ' };
    expect(createCategorySchema.parse({ ...input, kind: 'expense', color: '#00aaFF' })).toEqual({
      name: 'Food',
      icon: 'circle',
      kind: 'expense',
      color: '#00aaFF',
    });
    expect(updateCategorySchema.parse(input)).toEqual({ name: 'Food', icon: 'circle' });
  });

  it.each(['', ' '.repeat(3), 'a'.repeat(51)])('rejects invalid shared field %j', (value) => {
    expect(
      createCategorySchema.safeParse({
        name: value,
        icon: value,
        kind: 'expense',
        color: '#000000',
      }).success,
    ).toBe(false);
    expect(updateCategorySchema.safeParse({ name: value }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ icon: value }).success).toBe(false);
  });
});
