import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { EmailVerificationForm } from '@/features/auth/components/email-verification-form';
import { getHolidaySeason } from '@/lib/holiday-season';

export default function VerifyEmailPage() {
  const season = getHolidaySeason();
  return (
    <AuthPageShell
      title="Xác thực email"
      description="Xác thực quyền sở hữu email trước khi đăng nhập."
      season={season}
      decoration={<HeroDecoration season={season} variant="auth" />}
    >
      <EmailVerificationForm />
    </AuthPageShell>
  );
}
