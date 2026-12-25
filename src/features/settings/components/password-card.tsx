'use client';
import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { changePasswordSchema } from '@/features/settings/schema';
import { changePasswordSecureAction } from '@/features/auth/security-actions';
import { FactorField } from '@/features/auth/components/factor-field';
import { PasswordField } from './password-field';
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from './settings-styles';

function mapChangePasswordError(error: {
  code?: string | null;
  status?: number | null;
  message?: string | null;
}): string {
  // Server actions return only safe, localized messages at this boundary.
  if (error.message) return error.message;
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
    return 'Mật khẩu mới phải có ít nhất 15 ký tự.';
  }

  if (code.includes('password_too_long') || message.includes('too long')) {
    return 'Mật khẩu mới tối đa 128 ký tự.';
  }

  return 'Không thể đổi mật khẩu. Vui lòng thử lại.';
}

interface PasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export function PasswordCard({ mfaEnabled = false }: { mfaEnabled?: boolean }) {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('monetra-password-changed') === '1') {
        sessionStorage.removeItem('monetra-password-changed');
        toast.success('Đã đổi mật khẩu thành công.');
      }
    } catch { /* Storage may be unavailable; session rotation still succeeds. */ }
  }, []);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState(''); const [recovery, setRecovery] = useState(false);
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
      revokeOtherSessions: true,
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
      const res = await changePasswordSecureAction({
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        confirmPassword: parsed.data.confirmPassword,
        revokeOtherSessions: true,
        ...(mfaEnabled ? { factor: { kind: recovery ? 'recovery' : 'totp', code } } : {}),
      });

      if (!res.ok) {
        const msg = mapChangePasswordError(res.error);
        setFormError(msg);
        toast.error(msg);
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setCode('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setFieldErrors({});
      setFormError(null);
      try { sessionStorage.setItem('monetra-password-changed', '1'); } catch { /* No credentials are stored. */ }
      // Session rotation changes the cookie. Start a fresh browser request so
      // layouts do not render with the server action's previous cookie header.
      window.location.replace('/settings');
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
              Sử dụng mật khẩu mạnh tối thiểu 15 ký tự để bảo vệ tài khoản.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        <PasswordField
          id="settings-current-password"
          label="Mật khẩu hiện tại"
          autoComplete="current-password"
          value={currentPassword}
          visible={showCurrent}
          onToggle={() => setShowCurrent((previous) => !previous)}
          onChange={(value) => {
            setCurrentPassword(value);
            if (fieldErrors.currentPassword) {
              setFieldErrors((previous) => ({ ...previous, currentPassword: undefined }));
            }
            if (formError) setFormError(null);
          }}
          error={fieldErrors.currentPassword}
          placeholder="Nhập mật khẩu hiện tại"
          showLabel="Hiện mật khẩu hiện tại"
          hideLabel="Ẩn mật khẩu hiện tại"
        />

        <PasswordField
          id="settings-new-password"
          label="Mật khẩu mới"
          autoComplete="new-password"
          value={newPassword}
          visible={showNew}
          onToggle={() => setShowNew((previous) => !previous)}
          onChange={(value) => {
            setNewPassword(value);
            if (fieldErrors.newPassword) {
              setFieldErrors((previous) => ({ ...previous, newPassword: undefined }));
            }
            if (formError) setFormError(null);
          }}
          error={fieldErrors.newPassword}
          placeholder="Ít nhất 15 ký tự"
          showLabel="Hiện mật khẩu mới"
          hideLabel="Ẩn mật khẩu mới"
        />

        <PasswordField
          id="settings-confirm-password"
          label="Xác nhận mật khẩu mới"
          autoComplete="new-password"
          value={confirmPassword}
          visible={showConfirm}
          onToggle={() => setShowConfirm((previous) => !previous)}
          onChange={(value) => {
            setConfirmPassword(value);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((previous) => ({ ...previous, confirmPassword: undefined }));
            }
            if (formError) setFormError(null);
          }}
          error={fieldErrors.confirmPassword}
          placeholder="Nhập lại mật khẩu mới"
          showLabel="Hiện xác nhận mật khẩu mới"
          hideLabel="Ẩn xác nhận mật khẩu mới"
        />

        {mfaEnabled && <FactorField code={code} onChange={setCode} recovery={recovery} onRecoveryChange={setRecovery} />}
        <p className="text-sm text-[var(--muted)]">Các thiết bị khác sẽ được đăng xuất sau khi đổi mật khẩu.</p>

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
