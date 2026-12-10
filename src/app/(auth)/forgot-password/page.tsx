import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { ForgotPasswordForm } from '@/features/auth/components/password-recovery-forms';

export default function ForgotPasswordPage() {
  return (
    <AuthPageShell
      title="Quên mật khẩu?"
      description="Nhập email tài khoản Monetra của bạn."
      decoration={<HeroDecoration />}
    >
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
