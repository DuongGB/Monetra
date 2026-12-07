import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { listCategories } from '@/features/categories/service';
import { getLastUsedWalletId } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { getSessionUserId } from '@/lib/session';

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [wallets, categories, defaultWalletId] = await Promise.all([
    listWallets(userId),
    listCategories(userId),
    getLastUsedWalletId(userId),
  ]);

  return (
    <AppShell wallets={wallets} categories={categories} defaultWalletId={defaultWalletId}>
      {children}
    </AppShell>
  );
}
