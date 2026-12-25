import { redirect } from 'next/navigation';
import { WalletsView } from '@/features/wallets/components/wallets-view';
import { listWallets } from '@/features/wallets/service';
import { getHolidaySeason } from '@/lib/holiday-season';
import { getSessionUserId } from '@/lib/session';

export default async function WalletsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const wallets = await listWallets(userId, true);
  return <WalletsView wallets={wallets} holidaySeason={getHolidaySeason()} />;
}
