import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/db';
import { categories, transactions } from '@/db/schema';
import type { CategoryDto, CategoryKind } from './schema';

function toCategoryDto(row: typeof categories.$inferSelect): CategoryDto {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    icon: row.icon,
    color: row.color,
    quickNotes: Array.isArray(row.quickNotes) ? row.quickNotes : [],
    archivedAt: row.archivedAt,
  };
}

export async function listCategoryRows(
  userId: string,
  options?: { kind?: CategoryKind; includeArchived?: boolean },
): Promise<CategoryDto[]> {
  const conditions = [eq(categories.userId, userId)];
  if (options?.kind) conditions.push(eq(categories.kind, options.kind));
  if (!options?.includeArchived) conditions.push(isNull(categories.archivedAt));

  const rows = await db
    .select()
    .from(categories)
    .where(and(...conditions))
    .orderBy(asc(categories.createdAt));

  return rows.map(toCategoryDto);
}

export async function findCategoryById(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .limit(1);
  return row ?? null;
}

export async function insertCategory(
  userId: string,
  data: { name: string; kind: CategoryKind; icon: string; color: string; quickNotes?: string[] },
): Promise<CategoryDto> {
  const [row] = await db
    .insert(categories)
    .values({ userId, ...data, quickNotes: data.quickNotes ?? [] })
    .returning();
  return toCategoryDto(row!);
}

export async function updateCategoryRow(
  userId: string,
  id: string,
  data: Partial<{
    name: string;
    icon: string;
    color: string;
    quickNotes: string[];
    archivedAt: Date | null;
  }>,
): Promise<CategoryDto | null> {
  const [row] = await db
    .update(categories)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .returning();
  if (!row) return null;
  return toCategoryDto(row);
}

export async function hasCategoryTransactions(
  userId: string,
  categoryId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ one: sql<number>`1` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.categoryId, categoryId)))
    .limit(1);
  return Boolean(row);
}

export async function countCategoryTransactions(userId: string, categoryId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<string>`COUNT(*)` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.categoryId, categoryId)));
  return Number(row?.count ?? 0);
}

export async function deleteCategoryRow(userId: string, id: string): Promise<boolean> {
  const deleted = await db
    .delete(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .returning({ id: categories.id });
  return deleted.length > 0;
}
