import { db, type Db } from '@/db';
import { categories, wallets } from '@/db/schema';

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Ăn uống', icon: 'utensils', color: '#ef4444' },
  { name: 'Mua sắm', icon: 'shopping-bag', color: '#f97316' },
  { name: 'Thể thao', icon: 'dumbbell', color: '#10b981' },
  { name: 'Cá nhân', icon: 'user', color: '#8b5cf6' },
  { name: 'Di chuyển', icon: 'car', color: '#3b82f6' },
  { name: 'Nhà cửa', icon: 'home', color: '#06b6d4' },
  { name: 'Giải trí', icon: 'film', color: '#ec4899' },
  { name: 'Sức khỏe', icon: 'heart-pulse', color: '#14b8a6' },
  { name: 'Giáo dục', icon: 'graduation-cap', color: '#6366f1' },
  { name: 'Khác', icon: 'tag', color: '#64748b' },
] as const;

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Lương', icon: 'briefcase', color: '#16a34a' },
  { name: 'Freelance', icon: 'laptop', color: '#0ea5e9' },
  { name: 'Thưởng', icon: 'gift', color: '#eab308' },
  { name: 'Đầu tư', icon: 'trending-up', color: '#059669' },
  { name: 'Khác', icon: 'wallet', color: '#64748b' },
] as const;

export async function seedDefaultUserData(
  userId: string,
  transaction?: Pick<Db, 'insert'>,
): Promise<void> {
  if (!transaction) return db.transaction((tx) => seedDefaultUserData(userId, tx));

  await transaction
    .insert(wallets)
    .values({
      userId,
      name: 'Tiền mặt',
      type: 'cash',
      openingBalance: 0,
    })
    .onConflictDoNothing();

  await transaction
    .insert(categories)
    .values([
      ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c, userId, kind: 'expense' as const })),
      ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c, userId, kind: 'income' as const })),
    ])
    .onConflictDoNothing();
}
