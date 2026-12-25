import { createAuthEndpoint } from 'better-auth/api';
import { expireCookie } from 'better-auth/cookies';

export function authSecurityPlugin() {
  return { id: 'monetra-auth-security', endpoints: {
    cancelTwoFactor: createAuthEndpoint('/two-factor/cancel', { method: 'POST' }, async ctx => {
      // Public plugin cookie name, resolved through Better Auth's configured
      // prefix/attributes. Consuming the record also blocks replay of old cookies.
      const cookie = ctx.context.createAuthCookie('two_factor');
      const challenge = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
      if (challenge) await ctx.context.internalAdapter.consumeVerificationValue(challenge);
      expireCookie(ctx, cookie);
      return ctx.json({ status: true });
    }),
  } };
}
