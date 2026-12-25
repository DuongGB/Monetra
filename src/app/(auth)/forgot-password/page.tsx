import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { ForgotPasswordForm } from '@/features/auth/components/password-recovery-forms';
import { getHolidaySeason } from '@/lib/holiday-season';

export default function ForgotPasswordPage() {
  const season = getHolidaySeason();
  return (
    <AuthPageShell
      title="Quên mật khẩu?"
      description="Nhập email tài khoản Monetra của bạn."
      season={season}
      decoration={<HeroDecoration season={season} variant="auth" />}
    >
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
