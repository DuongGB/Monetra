import { describe, expect, it } from 'vitest';
import { isForeignKeyViolation, isUniqueViolation } from '@/db/errors';
import { reportFilterSchema } from '@/features/reports/schema';
import {
  escapeLikePattern,
  normalizeSearchQuery,
  parseAmountSearchParam,
} from '@/features/transactions/filters';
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

describe('transaction search & amount filter helpers', () => {
  it('escapes SQL LIKE wildcards and backslashes', () => {
    expect(escapeLikePattern('50% off_item\\test')).toBe('50\\% off\\_item\\\\test');
  });

  it('normalizes search query strings from URL params', () => {
    expect(normalizeSearchQuery(undefined)).toBeUndefined();
    expect(normalizeSearchQuery('   ')).toBeUndefined();
    expect(normalizeSearchQuery('\0')).toBeUndefined();
    expect(normalizeSearchQuery('  cà\0 phê  ')).toBe('cà phê');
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
    expect(listTransactionsQuerySchema.safeParse({ q: 'ca\0phe' }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ q: 'a'.repeat(256) }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ minAmount: 0 }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ maxAmount: -10 }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ minAmount: 100.5 }).success).toBe(false);
  });
});
