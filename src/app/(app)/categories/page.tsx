import { redirect } from 'next/navigation';
import { CategoriesView } from '@/features/categories/components/categories-view';
import { listCategories } from '@/features/categories/service';
import { getSessionUserId } from '@/lib/session';

export default async function CategoriesPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const categories = await listCategories(userId, { includeArchived: true });
  return <CategoriesView categories={categories} />;
}
