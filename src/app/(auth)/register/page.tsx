import { HeroDecoration } from '@/components/hero-decoration';
import { AuthForm } from '@/features/auth/components/auth-form';
import { getHolidaySeason } from '@/lib/holiday-season';

export default function RegisterPage() {
  const season = getHolidaySeason();
  return (
    <AuthForm
      mode="register"
      season={season}
      decoration={<HeroDecoration season={season} variant="auth" />}
    />
  );
}
