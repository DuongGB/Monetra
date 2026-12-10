import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { after } from 'next/server';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { RESET_LINK_MINUTES, sendPasswordResetEmail } from '@/features/auth/password-reset-mail';
import { resolveDevTrustedOrigins } from '@/lib/dev-origins';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@/lib/password-policy';

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
    transaction: true,
  }),
  ...(process.env.NODE_ENV !== 'production'
    ? {
        trustedOrigins: (request) => resolveDevTrustedOrigins(request, { isProduction: false }),
      }
    : {}),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      after(() => sendPasswordResetEmail(user.email, url, token));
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
    ipAddress: {
      ipAddressHeaders: ['x-real-ip', 'x-vercel-forwarded-for'],
    },
  },
  plugins: [nextCookies()],
});
