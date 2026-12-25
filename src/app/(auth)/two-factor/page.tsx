import { HeroDecoration } from '@/components/hero-decoration';
import { AuthPageShell } from '@/features/auth/components/auth-page-shell';
import { TwoFactorForm } from '@/features/auth/components/two-factor-form';
import { getHolidaySeason } from '@/lib/holiday-season';

export default function TwoFactorPage() {
  const season = getHolidaySeason();
  return (
    <AuthPageShell
      title="Xác thực hai bước"
      description="Nhập mã ứng dụng xác thực hoặc mã khôi phục một lần."
      season={season}
      decoration={<HeroDecoration season={season} variant="auth" />}
    >
      <TwoFactorForm />
    </AuthPageShell>
  );
}
