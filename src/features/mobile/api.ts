import { z } from 'zod';
import { listCategories } from '@/features/categories/service';
import { getUserPreferences } from '@/features/settings/service';
import type { TransactionDto } from '@/features/transactions/schema';
import {
  getLastUsedCategoryIds,
  getLastUsedWalletId,
  listTransactions,
} from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { auth } from '@/lib/auth';
import { parseMonthRange } from '@/lib/date';
import { AppError, toActionError, type ErrorCode } from '@/lib/result';
import type { Overview, Transaction, TransactionPage } from './contract';

const responseHeaders = { 'Cache-Control': 'private, no-store' };
const statusCodes: Record<ErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL: 500,
};

export async function mobileRoute(
  request: Request,
  handler: (userId: string) => Promise<Response>,
) {
  try {
    if (request.method !== 'GET') {
      const origin = request.headers.get('origin');
      const authUrl = process.env.BETTER_AUTH_URL;
      const authOrigin = authUrl ? URL.parse(authUrl)?.origin : undefined;
      if (origin !== null && origin !== authOrigin && origin !== new URL(request.url).origin) {
        return mobileJson({ error: { code: 'FORBIDDEN', message: 'Yêu cầu không hợp lệ.' } }, 403);
      }
    }

    const session = await auth.api.getSession({
      headers: request.headers,
      query: { disableCookieCache: true, disableRefresh: true },
    });
    if (!session) throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
    return await handler(session.user.id);
  } catch (error) {
    const result = toActionError(error);
    if (!result.ok) return mobileJson({ error: result.error }, statusCodes[result.error.code]);
    throw error;
  }
}

export function mobileJson(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: responseHeaders });
}

export function mobileNoContent(): Response {
  return new Response(null, { status: 204, headers: responseHeaders });
}

export async function readMobileJson(request: Request): Promise<unknown> {
  if (
    request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json'
  ) {
    throw new AppError('VALIDATION', 'Yêu cầu phải dùng định dạng JSON.');
  }
  try {
    return await request.json();
  } catch {
    throw new AppError('VALIDATION', 'Dữ liệu JSON không hợp lệ.');
  }
}

export function readRevision(request: Request) {
  const value = /^"([1-9]\d*)"$/.exec(request.headers.get('if-match') ?? '')?.[1];
  return z.coerce.number().int().min(1).max(2_147_483_647).parse(value);
}

export function serializeTransaction(row: TransactionDto): Transaction {
  const {
    id,
    type,
    amount,
    walletId,
    walletName,
    toWalletId,
    toWalletName,
    categoryId,
    categoryName,
    categoryColor,
    occurredAt,
    note,
  } = row;
  return {
    id,
    type,
    amount,
    walletId,
    walletName,
    toWalletId,
    toWalletName,
    categoryId,
    categoryName,
    categoryColor,
    occurredAt: occurredAt.toISOString(),
    note,
  };
}

const transactionFilters = z.object({
  month: z.string().optional(),
  walletId: z.uuid().optional(),
  type: z.enum(['expense', 'income', 'transfer']).optional(),
  cursor: z.string().max(128).optional(),
});

export async function getMobileTransactions(
  userId: string,
  params: URLSearchParams,
): Promise<TransactionPage> {
  const { month, ...filters } = transactionFilters.parse(Object.fromEntries(params));
  const range = parseMonthRange(month);
  if (month !== undefined && !range) {
    throw new AppError('VALIDATION', 'Tháng không hợp lệ.', { month: ['Dùng định dạng YYYY-MM.'] });
  }
  const { items, nextCursor } = await listTransactions(userId, {
    ...filters,
    start: range?.start,
    end: range?.end,
    limit: 50,
  });
  return { items: items.map(serializeTransaction), nextCursor };
}

export async function getMobileOverview(userId: string): Promise<Overview> {
  const [wallets, categories, preferences, lastUsedWalletId, lastUsedCategoryIds, recent] =
    await Promise.all([
      listWallets(userId, true),
      listCategories(userId, { includeArchived: true }),
      getUserPreferences(userId),
      getLastUsedWalletId(userId),
      getLastUsedCategoryIds(userId),
      listTransactions(userId, { limit: 5 }),
    ]);
  return {
    totalBalance: wallets.reduce(
      (total, wallet) => total + (wallet.archivedAt ? 0 : wallet.balance),
      0,
    ),
    wallets: wallets.map(({ id, name, type, balance, archivedAt }) => ({
      id,
      name,
      type,
      balance,
      archivedAt: archivedAt?.toISOString() ?? null,
    })),
    categories: categories.map(({ id, name, kind, color, archivedAt }) => ({
      id,
      name,
      kind,
      color,
      archivedAt: archivedAt?.toISOString() ?? null,
    })),
    preferences,
    lastUsedWalletId,
    lastUsedCategoryIds,
    recent: recent.items.map(serializeTransaction),
  };
}
