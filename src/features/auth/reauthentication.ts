import { auth } from '@/lib/auth';
import { AppError } from '@/lib/result';
import { reserveAuthAttempt, AuthRateLimitError } from './abuse';
import { verifySensitiveFactor } from './mfa';
import { MAX_PASSWORD_INPUT_LENGTH } from '@/lib/password-policy';

export interface SensitiveProof { password: string; factor?: { kind: 'totp' | 'recovery'; code: string } }
export async function reauthenticateSensitiveAction(input: SensitiveProof & { headers: Headers; expectedUserId: string }): Promise<void> {
  const viewer = await auth.api.getSession({ headers: input.headers, query: { disableCookieCache: true, disableRefresh: true } });
  if (!viewer || viewer.user.id !== input.expectedUserId) throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập lại.');
  try { await reserveAuthAttempt({ action: 'sensitive', headers: input.headers, userId: viewer.user.id, sessionId: viewer.session.id }); }
  catch (error) {
    if (error instanceof AuthRateLimitError) throw new AppError('UNAUTHORIZED', error.message);
    throw new AppError('INTERNAL', 'Xác thực tạm thời không khả dụng.');
  }
  if (typeof input.password !== 'string' || !input.password.length || input.password.length > MAX_PASSWORD_INPUT_LENGTH) throw new AppError('UNAUTHORIZED', 'Vui lòng nhập mật khẩu hiện tại.');
  try { await auth.api.verifyPassword({ headers: input.headers, body: { password: input.password } }); }
  catch { throw new AppError('UNAUTHORIZED', 'Mật khẩu hiện tại không đúng hoặc phiên đã hết hạn.'); }
  if (viewer.user.twoFactorEnabled) {
    if (!input.factor || input.factor.code.length > 64 || !['totp', 'recovery'].includes(input.factor.kind)) throw new AppError('UNAUTHORIZED', 'Vui lòng nhập mã xác thực hai bước.');
    await verifySensitiveFactor({ userId: viewer.user.id, ...input.factor });
  }
  const current = await auth.api.getSession({ headers: input.headers, query: { disableCookieCache: true, disableRefresh: true } });
  if (!current || current.user.id !== viewer.user.id) throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập lại.');
}
