import { HeroDecoration } from '@/components/hero-decoration';
import { AuthForm } from '@/features/auth/components/auth-form';
import { getHolidaySeason } from '@/lib/holiday-season';

export default function LoginPage() {
  const season = getHolidaySeason();
  return (
    <AuthForm
      mode="login"
      season={season}
      decoration={<HeroDecoration season={season} variant="auth" />}
    />
  );
}
