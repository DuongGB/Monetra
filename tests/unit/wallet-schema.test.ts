import { describe, expect, it } from 'vitest';
import { createWalletSchema, updateWalletSchema } from '@/features/wallets/schema';

describe('wallet input compatibility', () => {
  it('defaults new wallets while keeping omitted updates absent', () => {
    expect(createWalletSchema.parse({ name: '  Cash  ', type: 'cash' })).toEqual({
      name: 'Cash',
      type: 'cash',
      openingBalance: 0,
    });
    expect(updateWalletSchema.parse({})).toEqual({});
    expect(updateWalletSchema.parse({ openingBalance: undefined })).toEqual({
      openingBalance: undefined,
    });
  });

  it.each([0, -999_999_999_999, 999_999_999_999])(
    'accepts balance %s for creation and update',
    (openingBalance) => {
      expect(
        createWalletSchema.parse({ name: 'Cash', type: 'cash', openingBalance }).openingBalance,
      ).toBe(openingBalance);
      expect(updateWalletSchema.parse({ openingBalance })).toEqual({ openingBalance });
    },
  );

  it.each([0.5, -1_000_000_000_000, 1_000_000_000_000])(
    'rejects balance %s for creation and update',
    (openingBalance) => {
      expect(
        createWalletSchema.safeParse({ name: 'Cash', type: 'cash', openingBalance }).success,
      ).toBe(false);
      expect(updateWalletSchema.safeParse({ openingBalance }).success).toBe(false);
    },
  );

  it.each([
    ['   ', 'Tên ví không được để trống'],
    ['a'.repeat(51), 'Tối đa 50 ký tự'],
  ])('keeps name validation for %j', (name, message) => {
    for (const schema of [createWalletSchema, updateWalletSchema]) {
      const result = schema.safeParse({ name, type: 'cash' });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues[0]?.message).toBe(message);
    }
  });
});
