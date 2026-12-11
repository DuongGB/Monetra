import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { EmailVerificationForm } from '@/features/auth/components/email-verification-form';
export default function VerifyEmailPage() {
  return <AuthPageShell title="Xác thực email" description="Xác thực quyền sở hữu email trước khi đăng nhập." decoration={<HeroDecoration />}><EmailVerificationForm /></AuthPageShell>;
}
