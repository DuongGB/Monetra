import { APIError, createAuthMiddleware, getAuthoritativeSessionFromCtx } from 'better-auth/api';
import { AppError } from '@/lib/result';
import { screenNewPassword } from './password-screening';
import { AuthRateLimitError, reserveAuthAttempt, type AuthAction } from './abuse';
import { AuthRequesterUnavailableError } from '@/lib/auth-requester';
import { isSecurityMutationAuthorized } from './security-context';
import { db } from '@/db';
import { session, user } from '@/db/schema';
import { and, eq, ne } from 'drizzle-orm';
import { authEmail } from '@/db/schema';
import { encryptAuthEmail } from './email-crypto';

const enrolling = new WeakMap<object, string>();

export function createAuthSecurityHooks() {
  return {
    before: createAuthMiddleware(async (ctx) => {
      const path = ctx.path;
      let authorized = false;
      let sensitiveViewer: { userId: string; sessionId: string } | undefined;
      const sensitive = ['/change-password', '/two-factor/disable', '/two-factor/generate-backup-codes'].includes(path);
      if (sensitive) {
        const viewer = await getAuthoritativeSessionFromCtx(ctx);
        if (!viewer) throw new APIError('UNAUTHORIZED', { message: 'Vui lòng đăng nhập.' });
        sensitiveViewer = { userId: viewer.user.id, sessionId: viewer.session.id };
        const enabled = (viewer.user as { twoFactorEnabled?: boolean }).twoFactorEnabled;
        authorized = isSecurityMutationAuthorized(viewer.user.id, path);
        if ((enabled || path !== '/change-password') && !authorized) {
          throw new APIError('FORBIDDEN', { message: 'Vui lòng xác thực lại trong phần Bảo mật.' });
        }
      }
      if (['/set-password', '/delete-user', '/two-factor/send-otp', '/two-factor/verify-otp', '/two-factor/view-backup-codes', '/two-factor/get-totp-uri', '/totp/generate'].includes(path)) throw new APIError('FORBIDDEN', { message: 'Yêu cầu không được hỗ trợ.' });
      if (path.startsWith('/two-factor/') && ctx.body) {
        ctx.body.trustDevice = false;
        if (path === '/two-factor/enable') {
          if (process.env.AUTH_MFA_ENROLLMENT_ENABLED !== 'true' || (ctx.body.method && ctx.body.method !== 'totp')) throw new APIError('FORBIDDEN', { message: 'Chưa thể bật xác thực hai bước.' });
          ctx.body.method = 'totp';
        }
        if (path === '/two-factor/verify-totp') {
          const viewer = await getAuthoritativeSessionFromCtx(ctx);
          if (viewer && !(viewer.user as { twoFactorEnabled?: boolean }).twoFactorEnabled) enrolling.set(ctx.context, viewer.user.id);
        }
      }
      if (typeof ctx.body?.email === 'string') ctx.body.email = ctx.body.email.trim().toLowerCase();
      const action: AuthAction | undefined = path === '/sign-in/email' ? 'login'
        : path === '/request-password-reset' ? 'recovery'
        : path === '/reset-password' ? 'reset'
        : path === '/change-password' ? 'sensitive'
        : path.startsWith('/two-factor/') ? 'mfa' : undefined;
      if (action && !authorized) {
        try { await reserveAuthAttempt({ action, headers: ctx.headers || new Headers(), email: ctx.body?.email, ...sensitiveViewer }); }
        catch (error) {
          if (error instanceof AuthRateLimitError) throw new APIError('TOO_MANY_REQUESTS', { message: error.message }, { 'Retry-After': String(error.retryAfter) });
          if (error instanceof AuthRequesterUnavailableError) throw new APIError('SERVICE_UNAVAILABLE', { message: error.message });
          throw new APIError('SERVICE_UNAVAILABLE', { message: 'Vui lòng thử lại sau.' });
        }
      }
      if (path === '/request-password-reset') {
        try {
          if (process.env.NODE_ENV === 'production' && process.env.AUTH_EMAIL_OUTBOX_ENABLED !== 'true') throw new Error('Disabled');
          encryptAuthEmail('{}', 'readiness');
          await db.select({ id: authEmail.id }).from(authEmail).limit(1);
        } catch { throw new APIError('SERVICE_UNAVAILABLE', { message: 'Chưa thể gửi yêu cầu. Vui lòng thử lại sau.' }); }
      }
      const password = path === '/sign-up/email' ? ctx.body?.password
        : ['/change-password', '/reset-password', '/set-password'].includes(path) ? ctx.body?.newPassword : undefined;
      if (typeof password === 'string') {
        try { await screenNewPassword(password); }
        catch (error) {
          if (error instanceof AppError) throw new APIError(error.code === 'VALIDATION' ? 'BAD_REQUEST' : 'SERVICE_UNAVAILABLE', { message: error.message });
          throw new APIError('SERVICE_UNAVAILABLE', { message: 'Vui lòng thử lại sau.' });
        }
      }
      if (path === '/change-password' && ctx.body) ctx.body.revokeOtherSessions = true;
    }),
    after: createAuthMiddleware(async ctx => {
      const userId = enrolling.get(ctx.context);
      if (!userId) return;
      const [stored] = await db.select({ enabled: user.twoFactorEnabled }).from(user).where(eq(user.id, userId));
      if (stored?.enabled) {
        const retained = ctx.context.newSession?.session.id || ctx.context.session?.session.id;
        await db.delete(session).where(and(eq(session.userId, userId), retained ? ne(session.id, retained) : undefined));
      }
    }),
  };
}
