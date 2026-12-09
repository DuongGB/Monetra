'use client';

import { BarChart3, Eye, EyeOff, Wallet, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { APP_META } from '@/lib/app-meta';
import { authClient } from '@/lib/auth-client';

interface AuthFormProps {
  mode: 'login' | 'register';
  decoration: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: 'Ghi chép siêu tốc',
    desc: 'Nhập nhanh số tiền dạng 50k, 1.2tr và tự động nhớ ví dùng gần nhất.',
  },
  {
    icon: Wallet,
    title: 'Quản lý đa ví & chuyển ví',
    desc: 'Theo dõi tiền mặt, ngân hàng, ví điện tử và thẻ tín dụng tại một nơi.',
  },
  {
    icon: BarChart3,
    title: 'Báo cáo dòng tiền trực quan',
    desc: 'Phân tích cơ cấu chi tiêu theo danh mục và tỉ lệ tiết kiệm từng kỳ.',
  },
];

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

export function AuthForm({ mode, decoration }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    if (password.length < 8) {
      const msg = 'Mật khẩu phải có ít nhất 8 ký tự.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setPending(true);
    try {
      const res =
        mode === 'register'
          ? await authClient.signUp.email({
              name: name.trim() || email.split('@')[0]!,
              email,
              password,
            })
          : await authClient.signIn.email({ email, password });

      if (res.error) {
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
    <main className="relative grid min-h-[100dvh] grid-cols-1 bg-[#f8f7f4] lg:grid-cols-2 dark:bg-[#0c0b0a]">
      {/* Desktop brand showcase panel */}
      <section
        style={{
          backgroundImage:
            'linear-gradient(to bottom right, var(--hero-from), var(--hero-via), var(--hero-to))',
        }}
        className="relative hidden overflow-hidden p-12 text-white [--holiday-art-size:min(23rem,38dvh)] [--holiday-art-top:19%] lg:flex lg:flex-col lg:justify-between"
      >
        {decoration}
        <div className="relative z-10">
          <BrandLogo inverted />
        </div>

        <div className="relative z-10 max-w-md space-y-8">
          <div>
            <h2 className="text-3xl leading-tight font-bold tracking-tight text-white">
              Kiểm soát dòng tiền rõ ràng, nhẹ nhàng mỗi ngày.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/85">
              Một không gian tài chính cá nhân tối giản, giúp bạn biết chính xác tiền đi đâu và số
              dư thực tế trên từng ví.
            </p>
          </div>

          <ul className="space-y-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white/90 ring-1 ring-white/15">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/75">{item.desc}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-4 text-xs text-white/70">
          <span>{APP_META.name} · Quản lý tài chính cá nhân</span>
          <span className="shrink-0 tabular-nums text-white/70">
            {APP_META.version} · {APP_META.author}
          </span>
        </div>
      </section>

      {/* Auth form panel */}
      <section className="relative flex flex-col items-center justify-center px-4 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-8">
        <div className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-4 z-10">
          <ThemeToggle variant="icon" />
        </div>

        <div className="card-surface w-full max-w-[420px] rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-8 dark:border-stone-800/90 dark:bg-stone-900">
          <div className="flex flex-col items-start">
            <div className="mb-5 lg:hidden">
              <BrandLogo />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              {mode === 'register' ? 'Tạo tài khoản mới' : 'Chào mừng trở lại'}
            </h1>
            <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
              {mode === 'register'
                ? 'Bắt đầu theo dõi thu chi và quản lý ví cá nhân.'
                : 'Đăng nhập để tiếp tục quản lý tài chính của bạn.'}
            </p>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-stone-700 dark:text-stone-300"
                >
                  Tên hiển thị
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-accent-400"
                  placeholder="Nguyễn Văn A"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-stone-700 dark:text-stone-300"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-accent-400"
                placeholder="ban@example.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-stone-700 dark:text-stone-300"
              >
                Mật khẩu
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-11 pl-3.5 text-base text-stone-900 placeholder:text-stone-400 transition-colors focus:border-accent-800 focus:outline-none focus:ring-2 focus:ring-accent-700/20 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-accent-400"
                  placeholder="Ít nhất 8 ký tự"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-stone-400 transition-colors hover:text-stone-700 dark:text-stone-500 dark:hover:text-stone-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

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
              disabled={pending}
              className="w-full rounded-xl bg-accent-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-accent-950/15 transition-all hover:bg-accent-950 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 disabled:opacity-60 dark:bg-accent-600 dark:hover:bg-accent-500 dark:focus-visible:ring-accent-400 dark:focus-visible:ring-offset-stone-900"
            >
              {pending ? 'Đang xử lý...' : mode === 'register' ? 'Đăng ký' : 'Đăng nhập'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-stone-600 dark:text-stone-400">
            {mode === 'register' ? (
              <>
                Đã có tài khoản?{' '}
                <Link
                  href="/login"
                  className="font-semibold text-accent-800 hover:underline dark:text-accent-400"
                >
                  Đăng nhập
                </Link>
              </>
            ) : (
              <>
                Chưa có tài khoản?{' '}
                <Link
                  href="/register"
                  className="font-semibold text-accent-800 hover:underline dark:text-accent-400"
                >
                  Đăng ký ngay
                </Link>
              </>
            )}
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-stone-500 lg:hidden dark:text-stone-400">
          {APP_META.name} <span className="tabular-nums">{APP_META.version}</span> ·{' '}
          {APP_META.author}
        </p>
      </section>
    </main>
  );
}
