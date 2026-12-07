import { headers } from 'next/headers';
import { cache } from 'react';
import { auth } from '@/lib/auth';
import { AppError } from '@/lib/result';

export const getSessionUserId = cache(async (): Promise<string | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session?.user?.id ?? null;
});

export async function requireSessionUserId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) {
    throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
  }
  return userId;
}
