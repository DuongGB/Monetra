import { describe, expect, it } from 'vitest';
import { isForeignKeyViolation, isUniqueViolation } from '@/db/errors';
import { reportFilterSchema } from '@/features/reports/schema';
import {
  listTransactionsQuerySchema,
  transactionInputSchema,
} from '@/features/transactions/schema';
import { formatLocalDateTimeVi, isValidYmd, parseMonthRange } from '@/lib/date';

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

  it.each([
    null,
    '',
    '   ',
    false,
    true,
    0,
    'not-a-date',
    '1899-12-31T00:00:00Z',
    '2101-01-01T00:00:00Z',
    '2026-02-31',
    '2026-02-31T10:00:00Z',
    '2026-04-31T00:00:00+07:00',
  ])(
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

describe('date helpers and reportFilterSchema calendar validation', () => {
  it('rejects calendar rollover dates in isValidYmd and reportFilterSchema', () => {
    expect(isValidYmd('2026-02-28')).toBe(true);
    expect(isValidYmd('2026-02-31')).toBe(false);
    expect(isValidYmd('2024-02-29')).toBe(true);
    expect(isValidYmd('2026-02-29')).toBe(false);

    expect(
      reportFilterSchema.safeParse({ preset: 'custom', from: '2026-02-01', to: '2026-02-31' })
        .success,
    ).toBe(false);
    expect(
      reportFilterSchema.safeParse({ preset: 'custom', from: '2026-02-01', to: '2026-02-28' })
        .success,
    ).toBe(true);
  });

  it('validates month range bounds and handles datetime-local with seconds', () => {
    expect(parseMonthRange('2026-04')?.month).toBe('2026-04');
    expect(parseMonthRange('1900-01')).toBeNull();
    expect(parseMonthRange('2200-01')).toBeNull();
    expect(parseMonthRange('2026-13')).toBeNull();
    expect(formatLocalDateTimeVi('2026-04-08T14:30:45')).toBe('08/04/2026 14:30');
  });
});
