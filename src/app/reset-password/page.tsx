import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { ResetPasswordForm } from '@/features/auth/components/password-recovery-forms';
import { getHolidaySeason } from '@/lib/holiday-season';
import { MIN_PASSWORD_LENGTH } from '@/lib/password-policy';

export const dynamic = 'force-dynamic';

export default function ResetPasswordPage() {
  const season = getHolidaySeason();
  return (
    <AuthPageShell
      title="Đặt lại mật khẩu"
      description={`Chọn mật khẩu mới có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`}
      season={season}
      decoration={<HeroDecoration season={season} variant="auth" />}
    >
      <ResetPasswordForm />
    </AuthPageShell>
  );
}
