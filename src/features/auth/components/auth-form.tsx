'use client';

import { Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { authClient } from '@/lib/auth-client';
import { MAX_PASSWORD_INPUT_LENGTH, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, passwordCharacterCount } from '@/lib/password-policy';
import type { RegistrationReply, RegistrationRequest } from '../registration-schema';
import { AuthPageShell } from './auth-page-shell';

interface AuthFormProps {
  mode: 'login' | 'register';
  decoration: ReactNode;
}

const INPUT_CLASS =
  'input-luxury mt-1.5 min-h-11 w-full rounded-xl px-3.5 py-2.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm';

function localizeAuthError(raw?: string | null): string {
  if (!raw) return 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.';
  const lower = raw.toLowerCase();
  if (lower.includes('invalid email or password')) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (lower.includes('already exists') || lower.includes('user already')) {
    return 'Email này đã được đăng ký. Vui lòng đăng nhập.';
  }
  return raw;
}

async function submitRegistration(body: RegistrationRequest): Promise<RegistrationReply> {
  const res = await fetch('/api/auth/registration', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

export function AuthForm({ mode, decoration }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [sendAgainAt, setSendAgainAt] = useState(0);
  const [clock, setClock] = useState(0);
  const registering = mode === 'register';
  const remaining = Math.max(0, Math.ceil((sendAgainAt - clock) / 1_000));
  const remainingLabel = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const countdown = remaining > 0 ? ` (${remainingLabel})` : '';

  useEffect(() => {
    if (remaining === 0) return;
    const timer = window.setTimeout(() => setClock(Date.now()), 1_000);
    return () => window.clearTimeout(timer);
  }, [clock, remaining]);

  useEffect(() => {
    if (codeSent) document.getElementById('registration-code')?.focus();
  }, [codeSent]);

  async function sendCode() {
    if (pending || remaining > 0) return;
    setPending(true);
    setError(null);
    try {
      const result = await submitRegistration({ action: 'send', email });
      if (result.status === 'code') {
        setCode('');
        setCodeSent(true);
        setClock(Date.now());
        setSendAgainAt(result.expiresAt);
        return;
      }
      if (result.status === 'cooldown') {
        setClock(Date.now());
        setSendAgainAt(result.availableAt);
        setError('Email này đã hết lượt gửi mã. Vui lòng thử lại sau thời gian chờ.');
        return;
      }
      if ((result.status === 'limited' || result.status === 'unavailable') && result.retryAt) {
        setClock(Date.now());
        setSendAgainAt(result.retryAt);
      }
      setError(
        result.status === 'invalid'
          ? 'Vui lòng nhập địa chỉ email hợp lệ.'
          : 'Chưa thể gửi mã xác thực. Vui lòng thử lại.',
      );
    } catch {
      setError('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setPending(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (registering && !codeSent) return sendCode();
    setError(null);
    if (registering && !name.trim()) {
      setError('Vui lòng nhập tên hiển thị.');
      return;
    }
    if (registering && (passwordCharacterCount(password) < MIN_PASSWORD_LENGTH || passwordCharacterCount(password) > MAX_PASSWORD_LENGTH)) {
      const msg = `Mật khẩu phải có từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự.`;
      setError(msg);
      toast.error(msg);
      return;
    }
    setPending(true);
    try {
      if (registering) {
        const result = await submitRegistration({
          action: 'complete',
          name,
          email,
          password,
          code,
        });
        if (result.status === 'password') { setError(result.message); return; }
        if (result.status !== 'completed') {
          setError(
            result.status === 'invalid'
              ? 'Mã xác thực không hợp lệ hoặc đã hết hạn. Kiểm tra mã hoặc yêu cầu mã mới.'
              : 'Chưa thể xác thực mã. Vui lòng thử lại.',
          );
          return;
        }
      }

      const res = await authClient.signIn
        .email({ email: email.trim(), password })
        .catch((error) => {
          if (!registering) throw error;
          return null;
        });
      if (res?.data && 'twoFactorRedirect' in res.data && res.data.twoFactorRedirect) { router.push('/two-factor'); return; }

      if (registering && (!res || res.error)) {
        toast.success('Đã tạo tài khoản. Vui lòng đăng nhập.');
        router.push('/login');
        return;
      }

      if (res?.error) {
        if (res.error.code === 'EMAIL_NOT_VERIFIED') { router.push('/verify-email'); return; }
        const msg = localizeAuthError(res.error.message);
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success(mode === 'register' ? 'Tạo tài khoản thành công.' : 'Đăng nhập thành công.');
      router.push('/');
      router.refresh();
    } catch {
      const msg = 'Không thể kết nối máy chủ. Vui lòng thử lại.';
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthPageShell
      title={registering ? 'Tạo tài khoản mới' : 'Chào mừng trở lại'}
      description={
        registering
          ? 'Bắt đầu theo dõi thu chi và quản lý ví cá nhân.'
          : 'Đăng nhập để tiếp tục quản lý tài chính của bạn.'
      }
      decoration={decoration}
    >
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-[var(--text-secondary)]">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            readOnly={registering && (codeSent || remaining > 0)}
            disabled={pending}
            maxLength={registering ? 254 : undefined}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
            placeholder="ban@example.com"
          />
          {registering && (codeSent || sendAgainAt > 0) && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setCodeSent(false);
                setCode('');
                setSendAgainAt(0);
                setError(null);
                document.getElementById('email')?.focus();
              }}
              className="mt-2 text-sm font-medium text-accent-800 underline underline-offset-4 dark:text-accent-400"
            >
              Đổi email
            </button>
          )}
        </div>

        {registering && codeSent && (
          <div>
            <label
              htmlFor="registration-code"
              className="block text-sm font-medium text-[var(--text-secondary)]"
            >
              Mã xác thực
            </label>
            <input
              id="registration-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              aria-describedby="registration-code-help"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className={`${INPUT_CLASS} tracking-[0.25em] font-semibold tabular-nums`}
            />
            <p id="registration-code-help" className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
              Đã yêu cầu email xác thực. Kiểm tra hộp thư để lấy mã hoặc hướng dẫn đăng nhập. Mã có hiệu lực trong 5 phút.
            </p>
            <button
              type="button"
              disabled={pending || remaining > 0}
              onClick={sendCode}
              className="mt-2 text-sm font-semibold text-accent-800 underline underline-offset-4 disabled:text-[var(--muted)] dark:text-accent-400"
            >
              Gửi lại mã{countdown}
            </button>
          </div>
        )}

        {registering && codeSent && (
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-[var(--text-secondary)]">
              Tên hiển thị
            </label>
            <input
              id="name"
              type="text"
              required
              autoComplete="name"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Nguyễn Văn A"
            />
          </div>
        )}

        {(!registering || codeSent) && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <label htmlFor="password" className="block text-sm font-medium text-[var(--text-secondary)]">
                Mật khẩu
              </label>
              {!registering && (
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400"
                >
                  Quên mật khẩu?
                </Link>
              )}
            </div>
            <div className="relative mt-1.5">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={1}
                maxLength={MAX_PASSWORD_INPUT_LENGTH}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-luxury min-h-11 w-full rounded-xl py-2.5 pr-11 pl-3.5 text-base placeholder:text-[var(--muted)]/70 sm:min-h-10 sm:py-2 sm:text-sm"
                placeholder={registering ? `Ít nhất ${MIN_PASSWORD_LENGTH} ký tự` : 'Nhập mật khẩu'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || (registering && !codeSent && remaining > 0)}
          className="btn-luxury-primary min-h-11 w-full touch-manipulation rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
        >
          {pending
            ? 'Đang xử lý...'
            : registering
              ? codeSent
                ? 'Xác thực và đăng ký'
                : `Gửi mã xác thực${countdown}`
              : 'Đăng nhập'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--muted)]">
        {mode === 'register' ? (
          <>
            Đã có tài khoản?{' '}
            <Link
              href="/login"
              className="font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400"
            >
              Đăng nhập
            </Link>
          </>
        ) : (
          <>
            Chưa có tài khoản?{' '}
            <Link
              href="/register"
              className="font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-400"
            >
              Đăng ký ngay
            </Link>
          </>
        )}
      </p>
    </AuthPageShell>
  );
}
