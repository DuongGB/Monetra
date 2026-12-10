import { z } from 'zod';

export const ACCOUNT_DELETION_CONFIRMATION = 'delete';

export const deleteAccountSchema = z.object({
  accountId: z.string().min(1),
  confirmation: z.literal(ACCOUNT_DELETION_CONFIRMATION),
});

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const ACCENT_COLORS = ['emerald', 'blue', 'violet', 'amber', 'rose'] as const;
export type AccentColor = (typeof ACCENT_COLORS)[number];

export const DEFAULT_TRANSACTION_TYPES = ['expense', 'income'] as const;
export type DefaultTransactionType = (typeof DEFAULT_TRANSACTION_TYPES)[number];

export interface UserPreferencesDto {
  theme: ThemePreference;
  accentColor: AccentColor;
  hideBalancesByDefault: boolean;
  defaultWalletId: string | null;
  defaultTransactionType: DefaultTransactionType;
}

export const DEFAULT_USER_PREFERENCES: UserPreferencesDto = {
  theme: 'system',
  accentColor: 'emerald',
  hideBalancesByDefault: false,
  defaultWalletId: null,
  defaultTransactionType: 'expense',
};

export function parseAccentColor(raw: string | null | undefined): AccentColor {
  if (raw && (ACCENT_COLORS as readonly string[]).includes(raw)) {
    return raw as AccentColor;
  }
  return 'emerald';
}

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Tên hiển thị phải có ít nhất 2 ký tự.')
    .max(50, 'Tên hiển thị tối đa 50 ký tự.'),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    newPassword: z
      .string()
      .min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự.')
      .max(128, 'Mật khẩu mới tối đa 128 ký tự.'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới.'),
    revokeOtherSessions: z.boolean().default(true),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
    path: ['newPassword'],
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Xác nhận mật khẩu không khớp.',
    path: ['confirmPassword'],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updatePreferencesSchema = z.object({
  theme: z.enum(THEME_PREFERENCES).optional(),
  accentColor: z.enum(ACCENT_COLORS).optional(),
  hideBalancesByDefault: z.boolean().optional(),
  defaultWalletId: z.uuid('Ví mặc định không hợp lệ.').nullable().optional(),
  defaultTransactionType: z.enum(DEFAULT_TRANSACTION_TYPES).optional(),
});

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
