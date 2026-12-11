'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { toast } from 'sonner';
import { authClient } from '@/lib/auth-client';
import { MAX_PASSWORD_INPUT_LENGTH } from '@/lib/password-policy';

const inputClass =
  'input-luxury mt-1.5 min-h-11 w-full rounded-xl px-3.5 py-2.5 text-base sm:min-h-10 sm:py-2 sm:text-sm';
const labelClass = 'block text-sm font-medium text-[var(--text-secondary)]';
const linkClass =
  'inline-block text-sm font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400';
const buttonClass =
  'btn-luxury-primary min-h-11 w-full touch-manipulation rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900';
const confirmation =
  'Nếu email này có tài khoản Monetra, bạn sẽ nhận được liên kết đặt lại mật khẩu.';
const invalidLink = 'Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng.';
const retryLater = 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.';
const connectionError = 'Không thể kết nối máy chủ. Vui lòng thử lại.';

function subscribeToHydration() {
  return () => {};
}

function FormError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
    >
      {message}
    </p>
  );
}

export function ForgotPasswordForm() {
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const email = String(new FormData(event.currentTarget).get('email')).trim().toLowerCase();
    setPending(true);
    setSent(false);
    setError('');
    try {
      const result = await authClient.requestPasswordReset({ email });
      if (result.error) {
        setError(
          result.error.status === 429 ? retryLater : 'Chưa thể gửi yêu cầu. Vui lòng thử lại.',
        );
      } else {
        setSent(true);
      }
    } catch {
      setError(connectionError);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      <form method="post" onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="recovery-email" className={labelClass}>
            Email
          </label>
          <input
            id="recovery-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            disabled={!hydrated || pending}
            className={inputClass}
          />
        </div>
        {error && <FormError message={error} />}
        <button type="submit" disabled={!hydrated || pending} className={buttonClass}>
          {pending ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}
        </button>
      </form>
      <p
        role="status"
        className={
          sent
            ? 'rounded-xl border border-accent-200/80 bg-accent-50/75 px-3.5 py-2.5 text-sm text-accent-950 dark:border-accent-800/50 dark:bg-accent-950/50 dark:text-accent-200'
            : 'sr-only'
        }
      >
        {sent ? confirmation : ''}
      </p>
      <Link href="/login" className={linkClass}>
        Quay lại đăng nhập
      </Link>
    </div>
  );
}

function subscribeToHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getResetToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
}

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSyncExternalStore(subscribeToHash, getResetToken, () => null);
  const [rejectedToken, setRejectedToken] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !token) return;

    const fields = new FormData(event.currentTarget);
    const newPassword = String(fields.get('new-password'));
    if (newPassword !== fields.get('confirm-password')) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setPending(true);
    setError('');
    try {
      const result = await authClient.resetPassword({ token, newPassword });
      if (result.error?.code === 'INVALID_TOKEN' || result.error?.code === 'USER_NOT_FOUND') {
        setRejectedToken(token);
      } else if (result.error) {
        setError(
          result.error.code === 'PASSWORD_POLICY' || result.error.code === 'PASSWORD_CHECK_UNAVAILABLE' ? result.error.message || 'Vui lòng kiểm tra mật khẩu hoặc thử lại sau.' : result.error.status === 429 ? retryLater : 'Chưa thể đặt lại mật khẩu. Vui lòng thử lại.',
        );
      } else {
        toast.success('Đã đặt lại mật khẩu. Vui lòng đăng nhập.');
        router.replace('/login');
        return;
      }
    } catch {
      setError(connectionError);
    }
    setPending(false);
  }

  if (token === null) return <p className="mt-6 text-sm text-[var(--muted)]">Đang mở liên kết…</p>;

  if (!token || token === rejectedToken) {
    return (
      <div className="mt-6 space-y-4">
        <FormError message={invalidLink} />
        <Link href="/forgot-password" className={linkClass}>
          Yêu cầu liên kết mới
        </Link>
      </div>
    );
  }

  return (
    <form key={token} method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
      <div>
        <label htmlFor="new-password" className={labelClass}>
          Mật khẩu mới
        </label>
        <input
          id="new-password"
          name="new-password"
          type="password"
          autoComplete="new-password"
          required
          minLength={1}
          maxLength={MAX_PASSWORD_INPUT_LENGTH}
          disabled={pending}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="confirm-password" className={labelClass}>
          Xác nhận mật khẩu mới
        </label>
        <input
          id="confirm-password"
          name="confirm-password"
          type="password"
          autoComplete="new-password"
          required
          minLength={1}
          maxLength={MAX_PASSWORD_INPUT_LENGTH}
          disabled={pending}
          className={inputClass}
        />
      </div>
      {error && <FormError message={error} />}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? 'Đang cập nhật…' : 'Đặt lại mật khẩu'}
      </button>
    </form>
  );
}
