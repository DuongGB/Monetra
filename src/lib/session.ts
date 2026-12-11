import { headers } from 'next/headers';
import { cache } from 'react';
import { auth } from '@/lib/auth';
import { AppError } from '@/lib/result';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  twoFactorEnabled?: boolean;
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!session?.user) {
    return null;
  }
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    twoFactorEnabled: Boolean(session.user.twoFactorEnabled),
  };
});

export const getSessionUserId = cache(async (): Promise<string | null> => {
  const user = await getSessionUser();
  return user?.id ?? null;
});

export async function requireSessionUserId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) {
    throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
  }
  return userId;
}
