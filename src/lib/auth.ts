import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { seedDefaultUserData } from '@/db/seed-user';
import { EMAIL_NOT_ALLOWED_MESSAGE, isEmailAllowed } from '@/lib/allowed-emails';
import { resolveDevTrustedOrigins } from '@/lib/dev-origins';

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
  }),
  ...(process.env.NODE_ENV !== 'production'
    ? {
        trustedOrigins: (request) => resolveDevTrustedOrigins(request, { isProduction: false }),
      }
    : {}),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  rateLimit: {
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 3 },
      '/change-password': { window: 60, max: 5 },
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ['x-real-ip', 'x-vercel-forwarded-for'],
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (newUser) => {
          const allowed = isEmailAllowed(newUser.email, {
            raw: process.env.ALLOWED_EMAILS,
            isProduction: process.env.NODE_ENV === 'production',
          });
          if (!allowed) {
            throw new APIError('FORBIDDEN', { message: EMAIL_NOT_ALLOWED_MESSAGE });
          }
        },
        after: async (createdUser) => {
          await seedDefaultUserData(createdUser.id);
        },
      },
    },
  },
  plugins: [nextCookies()],
});
