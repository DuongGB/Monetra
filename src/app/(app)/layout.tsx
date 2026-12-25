import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { UserPreferencesProvider } from '@/components/user-preferences-provider';
import { listCategories } from '@/features/categories/service';
import { getUserPreferences } from '@/features/settings/service';
import { getLastUsedCategoryIds, getLastUsedWalletId } from '@/features/transactions/service';
import { listWalletOptions } from '@/features/wallets/service';
import { getHolidaySeason } from '@/lib/holiday-season';
import { getSessionUserId } from '@/lib/session';

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const holidaySeason = getHolidaySeason();

  const [wallets, categories, lastUsedWalletId, lastUsedCategoryIds, preferences] =
    await Promise.all([
      listWalletOptions(userId),
      listCategories(userId),
      getLastUsedWalletId(userId),
      getLastUsedCategoryIds(userId),
      getUserPreferences(userId),
    ]);

  return (
    <UserPreferencesProvider initialPreferences={preferences}>
      <AppShell
        viewerId={userId}
        wallets={wallets}
        categories={categories}
        lastUsedWalletId={lastUsedWalletId}
        lastUsedCategoryIds={lastUsedCategoryIds}
        defaultTransactionType={preferences.defaultTransactionType}
        holidaySeason={holidaySeason}
      >
        {children}
      </AppShell>
    </UserPreferencesProvider>
  );
}
