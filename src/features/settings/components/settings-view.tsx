'use client';

import {
  Check,
  Eye,
  EyeOff,
  Lock,
  Monitor,
  Moon,
  Palette,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AlertDialog } from '@/components/ui/alert-dialog';
import { useUserPreferences } from '@/components/user-preferences-provider';
import { deleteAccountAction } from '@/features/settings/actions';
import {
  ACCENT_LABELS,
  AUTOMATIC_WALLET_LABEL,
  THEME_LABELS,
  TRANSACTION_TYPE_LABELS,
} from '@/features/settings/preference-labels';
import {
  ACCOUNT_DELETION_CONFIRMATION,
  ACCENT_COLORS,
  type AccentColor,
  type DefaultTransactionType,
  THEME_PREFERENCES,
  type ThemePreference,
  type UpdatePreferencesInput,
  changePasswordSchema,
  updateProfileSchema,
} from '@/features/settings/schema';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { APP_META } from '@/lib/app-meta';
import { authClient } from '@/lib/auth-client';
import type { SessionUser } from '@/lib/session';

const CARD_CLASS =
  'card-surface rounded-2xl border border-[var(--border)] p-5 sm:p-6';

const INPUT_CLASS =
  'input-luxury mt-1.5 min-h-11 w-full rounded-xl px-3.5 py-2.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm';

const PRIMARY_BUTTON_CLASS =
  'btn-luxury-primary inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:py-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900';

const THEME_META: Record<ThemePreference, { label: string; icon: typeof Sun }> = {
  light: { label: THEME_LABELS.light, icon: Sun },
  dark: { label: THEME_LABELS.dark, icon: Moon },
  system: { label: THEME_LABELS.system, icon: Monitor },
};

const ACCENT_META: Record<AccentColor, { label: string; hex: string }> = {
  emerald: { label: ACCENT_LABELS.emerald, hex: '#0f7a53' },
  blue: { label: ACCENT_LABELS.blue, hex: '#2359c8' },
  violet: { label: ACCENT_LABELS.violet, hex: '#663ec6' },
  amber: { label: ACCENT_LABELS.amber, hex: '#ab6214' },
  rose: { label: ACCENT_LABELS.rose, hex: '#b62a50' },
};

const DEFAULT_TX_OPTIONS: { value: DefaultTransactionType; label: string }[] = [
  { value: 'expense', label: TRANSACTION_TYPE_LABELS.expense },
  { value: 'income', label: TRANSACTION_TYPE_LABELS.income },
];

function mapChangePasswordError(error: {
  code?: string | null;
  status?: number | null;
  message?: string | null;
}): string {
  const code = (error.code ?? '').toLowerCase();
  const message = (error.message ?? '').toLowerCase();

  if (
    error.status === 429 ||
    code.includes('too_many_requests') ||
    code.includes('rate_limit') ||
    message.includes('too many') ||
    message.includes('rate limit')
  ) {
    return 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.';
  }

  if (
    code.includes('invalid_password') ||
    code.includes('wrong_password') ||
    message.includes('invalid password') ||
    message.includes('incorrect password') ||
    message.includes('wrong password')
  ) {
    return 'Mật khẩu hiện tại không đúng.';
  }

  if (code.includes('password_too_short') || message.includes('too short')) {
    return 'Mật khẩu mới phải có ít nhất 8 ký tự.';
  }

  if (code.includes('password_too_long') || message.includes('too long')) {
    return 'Mật khẩu mới tối đa 128 ký tự.';
  }

  return 'Không thể đổi mật khẩu. Vui lòng thử lại.';
}

function ProfileCard({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [savedName, setSavedName] = useState(user.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isUnchanged = name.trim() === savedName.trim();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setNameError(null);
    setFormError(null);

    const parsed = updateProfileSchema.safeParse({ name });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Tên hiển thị không hợp lệ.';
      setNameError(msg);
      return;
    }

    setPending(true);
    try {
      const res = await authClient.updateUser({ name: parsed.data.name });
      if (res.error) {
        const msg = 'Không thể cập nhật tên hiển thị. Vui lòng thử lại.';
        setFormError(msg);
        toast.error(msg);
        return;
      }
      setName(parsed.data.name);
      setSavedName(parsed.data.name);
      toast.success('Đã cập nhật tên hiển thị.');
      router.refresh();
    } catch {
      const msg = 'Không thể kết nối máy chủ. Vui lòng thử lại.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="settings-profile-heading" className={CARD_CLASS}>
      <div className="flex items-start gap-3.5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
          <UserIcon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="settings-profile-heading"
            className="text-base font-semibold tracking-tight text-[var(--text)]"
          >
            Hồ sơ cá nhân
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Cập nhật thông tin tài khoản hiển thị trên Monetra.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="settings-email"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Email
          </label>
          <input
            id="settings-email"
            type="email"
            value={user.email}
            readOnly
            disabled
            className="mt-1.5 min-h-11 w-full cursor-not-allowed rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/80 px-3.5 py-2.5 text-base text-[var(--muted)] sm:min-h-10 sm:py-2 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="settings-display-name"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Tên hiển thị
          </label>
          <input
            id="settings-display-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
              if (formError) setFormError(null);
            }}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'settings-display-name-error' : undefined}
            className={INPUT_CLASS}
            placeholder="Nhập tên hiển thị"
          />
          {nameError && (
            <p
              id="settings-display-name-error"
              role="alert"
              className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {nameError}
            </p>
          )}
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {formError}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <button type="submit" disabled={pending || isUnchanged} className={PRIMARY_BUTTON_CLASS}>
            {pending ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </section>
  );
}

interface PasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

function PasswordCard() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<PasswordFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setFieldErrors({});
    setFormError(null);

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
      revokeOtherSessions,
    });

    if (!parsed.success) {
      const nextErrors: PasswordFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'currentPassword' && !nextErrors.currentPassword) {
          nextErrors.currentPassword = issue.message;
        } else if (key === 'newPassword' && !nextErrors.newPassword) {
          nextErrors.newPassword = issue.message;
        } else if (key === 'confirmPassword' && !nextErrors.confirmPassword) {
          nextErrors.confirmPassword = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setPending(true);
    try {
      const res = await authClient.changePassword({
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: parsed.data.revokeOtherSessions,
      });

      if (res.error) {
        const msg = mapChangePasswordError(res.error);
        setFormError(msg);
        toast.error(msg);
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setFieldErrors({});
      setFormError(null);
      toast.success('Đã đổi mật khẩu thành công.');
    } catch {
      const msg = 'Không thể đổi mật khẩu. Vui lòng thử lại.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="settings-security-heading" className={CARD_CLASS}>
      <div className="flex items-start gap-3.5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="settings-security-heading"
            className="text-base font-semibold tracking-tight text-[var(--text)]"
          >
            Bảo mật — Đổi mật khẩu
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Sử dụng mật khẩu mạnh tối thiểu 8 ký tự để bảo vệ tài khoản.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="settings-current-password"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Mật khẩu hiện tại
          </label>
          <div className="relative mt-1.5">
            <input
              id="settings-current-password"
              type={showCurrent ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (fieldErrors.currentPassword) {
                  setFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
                }
                if (formError) setFormError(null);
              }}
              aria-invalid={Boolean(fieldErrors.currentPassword)}
              aria-describedby={
                fieldErrors.currentPassword ? 'settings-current-password-error' : undefined
              }
              className="input-luxury min-h-11 w-full rounded-xl py-2.5 pr-11 pl-3.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm"
              placeholder="Nhập mật khẩu hiện tại"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((prev) => !prev)}
              aria-label={showCurrent ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
              className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
            >
              {showCurrent ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.currentPassword && (
            <p
              id="settings-current-password-error"
              role="alert"
              className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.currentPassword}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="settings-new-password"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Mật khẩu mới
          </label>
          <div className="relative mt-1.5">
            <input
              id="settings-new-password"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
                if (formError) setFormError(null);
              }}
              aria-invalid={Boolean(fieldErrors.newPassword)}
              aria-describedby={fieldErrors.newPassword ? 'settings-new-password-error' : undefined}
              className="input-luxury min-h-11 w-full rounded-xl py-2.5 pr-11 pl-3.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm"
              placeholder="Ít nhất 8 ký tự"
            />
            <button
              type="button"
              onClick={() => setShowNew((prev) => !prev)}
              aria-label={showNew ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
              className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
            >
              {showNew ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.newPassword && (
            <p
              id="settings-new-password-error"
              role="alert"
              className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.newPassword}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="settings-confirm-password"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Xác nhận mật khẩu mới
          </label>
          <div className="relative mt-1.5">
            <input
              id="settings-confirm-password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
                if (formError) setFormError(null);
              }}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? 'settings-confirm-password-error' : undefined
              }
              className="input-luxury min-h-11 w-full rounded-xl py-2.5 pr-11 pl-3.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm"
              placeholder="Nhập lại mật khẩu mới"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Ẩn xác nhận mật khẩu mới' : 'Hiện xác nhận mật khẩu mới'}
              className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400"
            >
              {showConfirm ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p
              id="settings-confirm-password-error"
              role="alert"
              className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <label
          htmlFor="settings-revoke-sessions"
          className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--text-secondary)] select-none"
        >
          <input
            id="settings-revoke-sessions"
            type="checkbox"
            checked={revokeOtherSessions}
            onChange={(e) => setRevokeOtherSessions(e.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-strong)] accent-accent-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
          />
          <span>Đăng xuất khỏi các thiết bị khác</span>
        </label>

        {formError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {formError}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <button type="submit" disabled={pending} className={PRIMARY_BUTTON_CLASS}>
            {pending ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
          </button>
        </div>
      </form>
    </section>
  );
}

function PersonalizationCard({ wallets }: { wallets: WalletOptionDto[] }) {
  const { preferences, updatePreferences } = useUserPreferences();
  const activeWallets = wallets.filter((w) => !w.archivedAt);

  const selectedWalletValue =
    preferences.defaultWalletId && activeWallets.some((w) => w.id === preferences.defaultWalletId)
      ? preferences.defaultWalletId
      : '';

  async function applyPreference(patch: UpdatePreferencesInput) {
    const res = await updatePreferences(patch);
    if (!res.ok) {
      toast.error(res.error.message);
    }
  }

  return (
    <section aria-labelledby="settings-personalization-heading" className={CARD_CLASS}>
      <div className="flex items-start gap-3.5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-800 ring-1 ring-accent-200/70 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800/50">
          <Palette className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="settings-personalization-heading"
            className="text-base font-semibold tracking-tight text-[var(--text)]"
          >
            Cá nhân hóa
          </h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Tùy chỉnh giao diện, màu nhấn, quyền riêng tư và giá trị mặc định khi ghi chép.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        {/* Theme */}
        <div>
          <span className="block text-sm font-medium text-[var(--text-secondary)]">Giao diện</span>
          <div
            role="group"
            aria-label="Giao diện"
            className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-subtle)] p-1 ring-1 ring-[var(--border)]"
          >
            {THEME_PREFERENCES.map((value) => {
              const { label, icon: Icon } = THEME_META[value];
              const active = preferences.theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void applyPreference({ theme: value })}
                  className={`inline-flex min-h-10 touch-manipulation items-center justify-center gap-1.5 rounded-[9px] px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-xs ring-1 ring-[var(--border)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color */}
        <div>
          <span className="block text-sm font-medium text-[var(--text-secondary)]">Màu nhấn</span>
          <div
            role="group"
            aria-label="Màu nhấn"
            className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-5"
          >
            {ACCENT_COLORS.map((value) => {
              const { label, hex } = ACCENT_META[value];
              const active = preferences.accentColor === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void applyPreference({ accentColor: value })}
                  className={`flex min-h-11 touch-manipulation items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                    active
                      ? 'border-accent-700 bg-accent-50/80 text-[var(--text)] ring-1 ring-accent-700/25 dark:border-accent-400 dark:bg-accent-950/50 dark:ring-accent-400/30'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                  }`}
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white shadow-xs ring-2 ring-white/40 dark:ring-black/30"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  >
                    {active && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Privacy Mode — iOS-style tactile switch */}
        <div className="flex items-start justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/65 p-4">
          <div className="space-y-1">
            <p
              id="settings-privacy-label"
              className="text-sm font-medium text-[var(--text)]"
            >
              Ẩn số dư mặc định khi mở ứng dụng
            </p>
            <p id="settings-privacy-desc" className="text-xs leading-relaxed text-[var(--muted)]">
              Tự động che tổng số dư và số dư từng ví trên Tổng quan và trang Ví khi bạn mở ứng
              dụng.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.hideBalancesByDefault}
            aria-labelledby="settings-privacy-label"
            aria-describedby="settings-privacy-desc"
            onClick={() =>
              void applyPreference({
                hideBalancesByDefault: !preferences.hideBalancesByDefault,
              })
            }
            className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer touch-manipulation items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900 ${
              preferences.hideBalancesByDefault
                ? 'bg-accent-800 dark:bg-accent-500'
                : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                preferences.hideBalancesByDefault ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Default Wallet */}
        <div>
          <label
            htmlFor="settings-default-wallet"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Ví mặc định khi thêm giao dịch
          </label>
          <select
            id="settings-default-wallet"
            value={selectedWalletValue}
            onChange={(e) => {
              const val = e.target.value;
              void applyPreference({ defaultWalletId: val === '' ? null : val });
            }}
            className={INPUT_CLASS}
          >
            <option value="">{AUTOMATIC_WALLET_LABEL}</option>
            {activeWallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </select>
        </div>

        {/* Default Transaction Type */}
        <div>
          <span className="block text-sm font-medium text-[var(--text-secondary)]">
            Loại giao dịch mặc định
          </span>
          <div
            role="group"
            aria-label="Loại giao dịch mặc định"
            className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-subtle)] p-1 ring-1 ring-[var(--border)]"
          >
            {DEFAULT_TX_OPTIONS.map((opt) => {
              const active = preferences.defaultTransactionType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void applyPreference({ defaultTransactionType: opt.value })}
                  className={`min-h-10 touch-manipulation rounded-[9px] px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 dark:focus-visible:ring-accent-400 ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-xs ring-1 ring-[var(--border)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function AccountDeletionCard({ accountId }: { accountId: string }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canConfirm = confirmation === ACCOUNT_DELETION_CONFIRMATION;

  function closeDialog() {
    setOpen(false);
    setConfirmation('');
    setError(null);
  }

  function confirmDeletion() {
    if (!canConfirm || pending) return;

    setError(null);
    startTransition(async () => {
      try {
        const result = await deleteAccountAction({ accountId, confirmation });
        if (!result.ok) {
          setError(result.error.message);
          return;
        }
        window.location.replace('/login');
      } catch {
        setError('Không thể xóa tài khoản. Vui lòng thử lại.');
      }
    });
  }

  return (
    <section
      aria-labelledby="settings-delete-account-heading"
      className="card-surface rounded-2xl border border-rose-200/80 p-5 sm:p-6 dark:border-rose-900/50"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-600/15 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-400/20">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="settings-delete-account-heading"
              className="text-base font-semibold tracking-tight text-[var(--text)]"
            >
              Xóa tài khoản
            </h2>
            <p className="mt-0.5 text-sm text-[var(--muted)]">
              Xóa vĩnh viễn tài khoản và dữ liệu của bạn.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl border border-rose-200/90 bg-rose-50/70 px-4 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 sm:min-h-10 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
        >
          Xóa tài khoản
        </button>
      </div>

      <AlertDialog
        open={open}
        onClose={closeDialog}
        onConfirm={confirmDeletion}
        title="Xóa tài khoản vĩnh viễn?"
        description="Tài khoản, thông tin đăng nhập, toàn bộ giao dịch, ví, danh mục và tùy chọn của bạn sẽ bị xóa vĩnh viễn. Bạn sẽ được đăng xuất trên mọi thiết bị."
        confirmLabel="Xóa tài khoản"
        confirmDisabled={!canConfirm}
        pending={pending}
      >
        <div className="mt-4">
          <label
            htmlFor="settings-delete-account-confirmation"
            className="block text-sm font-medium text-[var(--text-secondary)]"
          >
            Nhập <code className="font-semibold text-[var(--text)]">{ACCOUNT_DELETION_CONFIRMATION}</code> để xác nhận
          </label>
          <input
            id="settings-delete-account-confirmation"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={pending}
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value);
              setError(null);
            }}
            className={INPUT_CLASS}
          />
          {error && (
            <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
        </div>
      </AlertDialog>
    </section>
  );
}

export function SettingsView({ user, wallets }: { user: SessionUser; wallets: WalletOptionDto[] }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6 lg:space-y-7">
      <header>
        <h1 className="font-editorial text-[1.875rem] leading-[1.12] font-medium text-[var(--text)] sm:text-[2.25rem]">
          Cài đặt
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Quản lý hồ sơ, bảo mật và tùy chỉnh trải nghiệm Monetra
        </p>
      </header>

      <div className="space-y-5">
        <ProfileCard user={user} />
        <PasswordCard />
        <PersonalizationCard wallets={wallets} />
        <AccountDeletionCard key={user.id} accountId={user.id} />
      </div>

      <footer className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-2 pb-4 text-xs text-[var(--muted)]">
        <span className="font-medium text-[var(--text-secondary)]">{APP_META.name}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{APP_META.version}</span>
        <span aria-hidden="true">·</span>
        <span>Phát triển bởi {APP_META.author}</span>
      </footer>
    </div>
  );
}
