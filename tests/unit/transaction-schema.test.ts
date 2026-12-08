import { describe, expect, it } from 'vitest';
import { isForeignKeyViolation, isUniqueViolation } from '@/db/errors';
import {
  listTransactionsQuerySchema,
  transactionInputSchema,
} from '@/features/transactions/schema';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';
const VALID_CAT_UUID = '22222222-2222-4222-8222-222222222222';

describe('transactionInputSchema occurredAt validation', () => {
  const baseExpense = {
    type: 'expense' as const,
    amount: 50_000,
    walletId: VALID_UUID,
    categoryId: VALID_CAT_UUID,
  };

  it('accepts valid ISO string and Date instances', () => {
    expect(
      transactionInputSchema.safeParse({
        ...baseExpense,
        occurredAt: '2026-04-08T10:30:00.000Z',
      }).success,
    ).toBe(true);

    expect(
      transactionInputSchema.safeParse({
        ...baseExpense,
        occurredAt: new Date('2026-04-08T10:30:00.000Z'),
      }).success,
    ).toBe(true);
  });

  it.each([null, '', '   ', false, true, 0, 'not-a-date', '1899-12-31T00:00:00Z', '2101-01-01T00:00:00Z'])(
    'rejects invalid occurredAt value: %p',
    (badValue) => {
      const result = transactionInputSchema.safeParse({
        ...baseExpense,
        occurredAt: badValue,
      });
      expect(result.success).toBe(false);
    },
  );

  it('rejects null/empty start and end in listTransactionsQuerySchema while allowing undefined', () => {
    expect(listTransactionsQuerySchema.safeParse({}).success).toBe(true);
    expect(listTransactionsQuerySchema.safeParse({ start: null }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ end: '' }).success).toBe(false);
  });
});

describe('db error helpers', () => {
  it('detects direct and wrapped PG error codes', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
    expect(isUniqueViolation({ cause: { code: '23505' } })).toBe(true);
    expect(isUniqueViolation({ code: '23503' })).toBe(false);
    expect(isForeignKeyViolation({ code: '23503' })).toBe(true);
    expect(isForeignKeyViolation({ cause: { code: '23503' } })).toBe(true);
    expect(isForeignKeyViolation(null)).toBe(false);
  });
});
