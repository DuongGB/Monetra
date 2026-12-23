import { APIError, createAuthMiddleware, getAuthoritativeSessionFromCtx } from 'better-auth/api';
import { AppError } from '@/lib/result';
import { screenNewPassword } from './password-screening';
import { AuthRateLimitError, reserveAuthAttempt, type AuthAction } from './abuse';
import { AuthRequesterUnavailableError } from '@/lib/auth-requester';
import { isSecurityMutationAuthorized } from './security-context';
import { db } from '@/db';
import { session } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { authEmail } from '@/db/schema';
import { encryptAuthEmail } from './email-crypto';
import { hasSessionFactor, grantSessionFactor } from './session-factor';

const enrolling = new WeakMap<object, string>();

export function createAuthSecurityHooks() {
  return {
    before: createAuthMiddleware(async (ctx) => {
      const path = ctx.path;
      const publicPath = ['/get-session', '/sign-in/email', '/sign-up/email', '/request-password-reset', '/reset-password', '/sign-out', '/two-factor/verify-totp', '/two-factor/verify-backup-code', '/two-factor/cancel'].includes(path) || path.startsWith('/reset-password/');
      if (!publicPath) {
        const viewer = await getAuthoritativeSessionFromCtx(ctx);
        if (viewer && !await hasSessionFactor(viewer.session.id)) throw new APIError('UNAUTHORIZED', { message: 'Vui lòng đăng nhập và xác thực lại.' });
      }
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
      if (path === '/two-factor/verify-totp' || path === '/two-factor/verify-backup-code') {
        const viewer = await getAuthoritativeSessionFromCtx(ctx);
        if (viewer) {
          const enabled = (viewer.user as { twoFactorEnabled?: boolean }).twoFactorEnabled;
          // Already-enrolled sessions must never call verify endpoints: Better Auth
          // treats session-bearing requests as non-sign-in and skips attempt/lockout checks.
          if (enabled) throw new APIError('UNAUTHORIZED', { message: 'Vui lòng đăng nhập và xác thực lại.' });
          if (path === '/two-factor/verify-backup-code') throw new APIError('FORBIDDEN', { message: 'Vui lòng dùng mã ứng dụng xác thực để hoàn tất thiết lập.' });
          enrolling.set(ctx.context, viewer.user.id);
          sensitiveViewer = { userId: viewer.user.id, sessionId: viewer.session.id };
        }
      }
      if (path.startsWith('/two-factor/') && ctx.body) {
        ctx.body.trustDevice = false;
        if (path === '/two-factor/enable') {
          if (process.env.AUTH_MFA_ENROLLMENT_ENABLED !== 'true' || (ctx.body.method && ctx.body.method !== 'totp')) throw new APIError('FORBIDDEN', { message: 'Chưa thể bật xác thực hai bước.' });
          ctx.body.method = 'totp';
          const viewer = await getAuthoritativeSessionFromCtx(ctx);
          if (viewer) sensitiveViewer = { userId: viewer.user.id, sessionId: viewer.session.id };
        }
      }
      if (typeof ctx.body?.email === 'string') ctx.body.email = ctx.body.email.trim().toLowerCase();
      const action: AuthAction | undefined = path === '/sign-in/email' ? 'login'
        : path === '/request-password-reset' ? 'recovery'
        : path === '/reset-password' ? 'reset'
        : path === '/change-password' || path === '/two-factor/enable' ? 'sensitive'
        : path.startsWith('/two-factor/') && path !== '/two-factor/cancel' ? 'mfa'
        : ctx.method === 'POST' && path !== '/get-session' ? 'auth-general' : undefined;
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
        if (path === '/change-password' && typeof ctx.body?.currentPassword === 'string' && password.normalize('NFKC') === ctx.body.currentPassword.normalize('NFKC')) throw new APIError('BAD_REQUEST', { code: 'PASSWORD_POLICY', message: 'Mật khẩu mới phải khác mật khẩu hiện tại.' });
        try { await screenNewPassword(password); }
        catch (error) {
          if (error instanceof AppError) throw new APIError(error.code === 'VALIDATION' ? 'BAD_REQUEST' : 'SERVICE_UNAVAILABLE', { message: error.message, code: error.code === 'VALIDATION' ? 'PASSWORD_POLICY' : 'PASSWORD_CHECK_UNAVAILABLE' });
          throw new APIError('SERVICE_UNAVAILABLE', { message: 'Vui lòng thử lại sau.' });
        }
      }
      if (path === '/change-password' && ctx.body) ctx.body.revokeOtherSessions = true;
    }),
    after: createAuthMiddleware(async ctx => {
      const returned = ctx.context.returned as { token?: unknown; session?: { id?: string } } | null;
      if (ctx.path === '/get-session' && returned?.session?.id && !await hasSessionFactor(returned.session.id)) return ctx.json(null);
      const factorVerified = ['/two-factor/verify-totp', '/two-factor/verify-backup-code'].includes(ctx.path) && typeof returned?.token === 'string';
      const rotated = ctx.path === '/change-password' && ctx.context.newSession;
      if (factorVerified || (rotated && isSecurityMutationAuthorized(rotated.user.id, ctx.path))) {
        let active = ctx.context.newSession?.session;
        if (!active && typeof returned?.token === 'string') [active] = await db.select().from(session).where(eq(session.token, returned.token));
        if (active) await grantSessionFactor(active.id, active.userId, Boolean(enrolling.get(ctx.context)));
      }
    }),
  };
}
