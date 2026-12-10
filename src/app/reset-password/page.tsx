import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { ResetPasswordForm } from '@/features/auth/components/password-recovery-forms';
import { MIN_PASSWORD_LENGTH } from '@/lib/password-policy';

export default function ResetPasswordPage() {
  return (
    <AuthPageShell
      title="Đặt lại mật khẩu"
      description={`Chọn mật khẩu mới có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`}
      decoration={<HeroDecoration />}
    >
      <ResetPasswordForm />
    </AuthPageShell>
  );
}
