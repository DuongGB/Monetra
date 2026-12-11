import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { after } from 'next/server';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { RESET_LINK_MINUTES, sendPasswordResetEmail } from '@/features/auth/password-reset-mail';
import { resolveDevTrustedOrigins } from '@/lib/dev-origins';
import { MAX_PASSWORD_INPUT_LENGTH } from '@/lib/password-policy';
import { readAuthSecurityConfig } from '@/lib/auth-security-config';
import { createAuthSecurityHooks } from '@/features/auth/auth-hooks';
import { drainAuthEmails } from '@/features/auth/email-worker';
import { twoFactor } from 'better-auth/plugins';
import { authSecurityPlugin } from '@/features/auth/security-plugin';

const security = readAuthSecurityConfig();

export const auth = betterAuth({
  hooks: createAuthSecurityHooks(),
  baseURL: security.origin,
  session: { expiresIn: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
    transaction: true,
  }),
  ...(process.env.NODE_ENV !== 'production'
    ? {
        trustedOrigins: (request) => resolveDevTrustedOrigins(request, { isProduction: false }),
      }
    : { trustedOrigins: security.trustedOrigins }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    requireEmailVerification: true,
    // Canonical code-point policy is enforced by the shared screening hook.
    minPasswordLength: 1,
    maxPasswordLength: MAX_PASSWORD_INPUT_LENGTH,
    resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      try { await sendPasswordResetEmail(user.email, url, token); }
      catch { console.warn('[auth-email-enqueue-failed]'); return; }
      after(() => drainAuthEmails().then(() => {}));
    },
  },
  verification: {
    storeIdentifier: { default: 'plain', overrides: { 'reset-password:': 'hashed' } },
  },
  rateLimit: {
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/change-password': { window: 60, max: 5 },
      '/request-password-reset': { window: 60, max: 3 },
      '/reset-password': { window: 60, max: 5 },
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === 'production',
    defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' },
    ipAddress: {
      ipAddressHeaders: ['x-vercel-forwarded-for'],
    },
  },
  plugins: [twoFactor({ issuer: 'Monetra', backupCodeOptions: { storeBackupCodes: 'encrypted' } }), authSecurityPlugin(), nextCookies()],
});
