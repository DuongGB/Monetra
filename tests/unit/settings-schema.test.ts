import { describe, expect, it } from 'vitest';
import {
  ACCENT_COLORS,
  DEFAULT_TRANSACTION_TYPES,
  DEFAULT_USER_PREFERENCES,
  THEME_PREFERENCES,
  changePasswordSchema,
  parseAccentColor,
  updatePreferencesSchema,
  updateProfileSchema,
} from '@/features/settings/schema';

describe('settings schema', () => {
  describe('constants & defaults', () => {
    it('defines expected enum constants and default preferences', () => {
      expect(THEME_PREFERENCES).toEqual(['light', 'dark', 'system']);
      expect(ACCENT_COLORS).toEqual(['emerald', 'blue', 'violet', 'amber', 'rose']);
      expect(DEFAULT_TRANSACTION_TYPES).toEqual(['expense', 'income']);
      expect(DEFAULT_USER_PREFERENCES).toEqual({
        theme: 'system',
        accentColor: 'emerald',
        hideBalancesByDefault: false,
        defaultWalletId: null,
        defaultTransactionType: 'expense',
      });
    });
  });

  describe('updateProfileSchema', () => {
    it('trims valid names', () => {
      const parsed = updateProfileSchema.parse({ name: '  Nguyễn Văn A  ' });
      expect(parsed).toEqual({ name: 'Nguyễn Văn A' });
    });

    it('rejects whitespace-only, too short, and too long names', () => {
      expect(updateProfileSchema.safeParse({ name: '   ' }).success).toBe(false);
      expect(updateProfileSchema.safeParse({ name: 'A' }).success).toBe(false);
      expect(updateProfileSchema.safeParse({ name: 'A'.repeat(51) }).success).toBe(false);
    });

    it('accepts boundary lengths (2 and 50 chars)', () => {
      expect(updateProfileSchema.safeParse({ name: 'An' }).success).toBe(true);
      expect(updateProfileSchema.safeParse({ name: 'A'.repeat(50) }).success).toBe(true);
    });
  });

  describe('changePasswordSchema', () => {
    it('rejects a replacement that normalizes to the current credential', () => {
      expect(changePasswordSchema.safeParse({ currentPassword: 'A long unique phrase', newPassword: 'Ａ long unique phrase', confirmPassword: 'Ａ long unique phrase' }).success).toBe(false);
    });
    it('accepts valid password change and defaults revokeOtherSessions to true', () => {
      const parsed = changePasswordSchema.parse({
        currentPassword: 'old-password-123',
        newPassword: 'new-password-456',
        confirmPassword: 'new-password-456',
      });
      expect(parsed).toEqual({
        currentPassword: 'old-password-123',
        newPassword: 'new-password-456',
        confirmPassword: 'new-password-456',
        revokeOtherSessions: true,
      });
    });

    it('allows explicit revokeOtherSessions = false', () => {
      const parsed = changePasswordSchema.parse({
        currentPassword: 'old-password-123',
        newPassword: 'new-password-456',
        confirmPassword: 'new-password-456',
        revokeOtherSessions: false,
      });
      expect(parsed.revokeOtherSessions).toBe(false);
    });

    it('rejects empty currentPassword, newPassword < 8 chars, > 128 chars, mismatched confirmPassword, and newPassword === currentPassword', () => {
      expect(
        changePasswordSchema.safeParse({
          currentPassword: '',
          newPassword: 'new-password-456',
          confirmPassword: 'new-password-456',
        }).success,
      ).toBe(false);

      expect(
        changePasswordSchema.safeParse({
          currentPassword: 'old-password-123',
          newPassword: 'short',
          confirmPassword: 'short',
        }).success,
      ).toBe(false);

      expect(
        changePasswordSchema.safeParse({
          currentPassword: 'old-password-123',
          newPassword: 'a'.repeat(129),
          confirmPassword: 'a'.repeat(129),
        }).success,
      ).toBe(false);

      const mismatch = changePasswordSchema.safeParse({
        currentPassword: 'old-password-123',
        newPassword: 'new-password-456',
        confirmPassword: 'different-password',
      });
      expect(mismatch.success).toBe(false);
      if (!mismatch.success) {
        expect(mismatch.error.issues.some((i) => i.path.includes('confirmPassword'))).toBe(true);
      }

      const same = changePasswordSchema.safeParse({
        currentPassword: 'same-password-123',
        newPassword: 'same-password-123',
        confirmPassword: 'same-password-123',
      });
      expect(same.success).toBe(false);
      if (!same.success) {
        expect(same.error.issues.some((i) => i.path.includes('newPassword'))).toBe(true);
      }
    });
  });

  describe('updatePreferencesSchema', () => {
    it('accepts partial valid updates including defaultWalletId: null and empty object', () => {
      expect(updatePreferencesSchema.parse({})).toEqual({});
      expect(
        updatePreferencesSchema.parse({
          theme: 'dark',
          accentColor: 'violet',
          hideBalancesByDefault: true,
          defaultWalletId: null,
          defaultTransactionType: 'income',
        }),
      ).toEqual({
        theme: 'dark',
        accentColor: 'violet',
        hideBalancesByDefault: true,
        defaultWalletId: null,
        defaultTransactionType: 'income',
      });

      const validUuid = '550e8400-e29b-41d4-a716-446655440000';
      expect(updatePreferencesSchema.parse({ defaultWalletId: validUuid })).toEqual({
        defaultWalletId: validUuid,
      });
    });

    it('rejects invalid enum values and malformed UUIDs', () => {
      expect(updatePreferencesSchema.safeParse({ theme: 'solarized' }).success).toBe(false);
      expect(updatePreferencesSchema.safeParse({ accentColor: 'pink' }).success).toBe(false);
      expect(
        updatePreferencesSchema.safeParse({ defaultTransactionType: 'transfer' }).success,
      ).toBe(false);
      expect(updatePreferencesSchema.safeParse({ defaultWalletId: 'not-a-uuid' }).success).toBe(
        false,
      );
    });
  });

  describe('parseAccentColor', () => {
    it('returns valid accent colors and falls back to emerald for invalid or empty values', () => {
      expect(parseAccentColor('blue')).toBe('blue');
      expect(parseAccentColor('emerald')).toBe('emerald');
      expect(parseAccentColor('violet')).toBe('violet');
      expect(parseAccentColor('amber')).toBe('amber');
      expect(parseAccentColor('rose')).toBe('rose');
      expect(parseAccentColor('unknown')).toBe('emerald');
      expect(parseAccentColor('<script>')).toBe('emerald');
      expect(parseAccentColor(null)).toBe('emerald');
      expect(parseAccentColor(undefined)).toBe('emerald');
    });
  });
});
