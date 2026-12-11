import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { TwoFactorForm } from '@/features/auth/components/two-factor-form';
export default function TwoFactorPage() { return <AuthPageShell title="Xác thực hai bước" description="Nhập mã ứng dụng xác thực hoặc mã khôi phục một lần." decoration={<HeroDecoration />}><TwoFactorForm /></AuthPageShell>; }
