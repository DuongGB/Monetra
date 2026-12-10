import { HeroDecoration } from '@/components/hero-decoration';
import { AuthForm } from '@/features/auth/components/auth-form';

export default function RegisterPage() {
  return <AuthForm mode="register" decoration={<HeroDecoration />} />;
}
