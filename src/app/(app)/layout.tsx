import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { UserPreferencesProvider } from '@/components/user-preferences-provider';
import { listCategories } from '@/features/categories/service';
import { getUserPreferences } from '@/features/settings/service';
import { getLastUsedWalletId } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { getSessionUser } from '@/lib/session';

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const [wallets, categories, lastUsedWalletId, preferences] = await Promise.all([
    listWallets(user.id),
    listCategories(user.id),
    getLastUsedWalletId(user.id),
    getUserPreferences(user.id),
  ]);

  const effectiveDefaultWalletId = preferences.defaultWalletId ?? lastUsedWalletId;

  return (
    <UserPreferencesProvider initialPreferences={preferences}>
      <AppShell
        user={{ name: user.name, email: user.email }}
        wallets={wallets}
        categories={categories}
        defaultWalletId={effectiveDefaultWalletId}
        defaultTransactionType={preferences.defaultTransactionType}
      >
        {children}
      </AppShell>
    </UserPreferencesProvider>
  );
}
