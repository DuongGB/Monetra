import { createHmac } from 'node:crypto';
import { getAuthRequesterKey } from '@/lib/auth-requester';
import { reserveRequestQuota } from '@/lib/request-quota';

export type AuthAction =
  | 'login'
  | 'recovery'
  | 'reset'
  | 'sensitive'
  | 'mfa'
  | 'registration-send'
  | 'registration-complete'
  | 'auth-general';
export class AuthRateLimitError extends Error {
  constructor(readonly retryAfter: number) {
    super('Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.');
  }
}
export async function reserveAuthAttempt(input: {
  action: AuthAction;
  headers: Headers;
  email?: string;
  userId?: string;
  sessionId?: string;
}): Promise<void> {
  const { action, headers, email, userId } = input;
  const limits: Record<AuthAction, number> = {
    login: 5,
    recovery: 3,
    reset: 5,
    sensitive: 5,
    mfa: 5,
    'registration-send': 10,
    'registration-complete': 30,
    'auth-general': 100,
  };
  const requester = getAuthRequesterKey(headers);
  let retry = await reserveRequestQuota(`auth:${action}:ip:${requester}`, limits[action], 60_000);
  if (retry !== null) throw new AuthRateLimitError(retry);
  const target = email?.trim().toLowerCase() || userId;
  if (target) {
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!secret) throw new Error('Authentication is unavailable');
    const digest = createHmac('sha256', secret)
      .update(`auth-target:${action}\0`)
      .update(target)
      .digest('hex');
    const targetRetry = await reserveRequestQuota(
      `auth:${action}:target:${digest}`,
      action === 'recovery' ? 5 : 10,
      action === 'recovery' ? 3_600_000 : 900_000,
    );
    if (targetRetry !== null) retry = targetRetry;
  }
  if (action === 'sensitive' && input.sessionId) {
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!secret) throw new Error('Authentication is unavailable');
    const key = createHmac('sha256', secret)
      .update('auth-session-proof\0')
      .update(input.sessionId)
      .digest('hex');
    const sessionRetry = await reserveRequestQuota(`auth:sensitive:session:${key}`, 5, 900_000);
    if (sessionRetry !== null) retry = Math.max(retry || 0, sessionRetry);
  }
  if (retry !== null) throw new AuthRateLimitError(retry);
}
