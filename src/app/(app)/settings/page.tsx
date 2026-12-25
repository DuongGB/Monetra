import { redirect } from 'next/navigation';
import { SettingsView } from '@/features/settings/components/settings-view';
import { listWalletOptions } from '@/features/wallets/service';
import { getSessionUser } from '@/lib/session';

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const wallets = await listWalletOptions(user.id);

  return <SettingsView user={user} wallets={wallets} mfaEnrollmentAllowed={process.env.AUTH_MFA_ENROLLMENT_ENABLED === 'true'} />;
}
