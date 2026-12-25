import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

export class AuthRequesterUnavailableError extends Error {
  constructor() { super('Authentication is temporarily unavailable.'); }
}

export function getAuthRequesterKey(headers: Headers): string {
  const production = process.env.NODE_ENV === 'production';
  if (process.env.VERCEL !== '1') {
    if (!production) return 'development';
    throw new AuthRequesterUnavailableError();
  }
  const raw = headers.get('x-vercel-forwarded-for')?.trim() || '';
  const family = isIP(raw);
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!family || !secret) {
    if (!production) return 'development';
    throw new AuthRequesterUnavailableError();
  }
  // URL canonicalization collapses alternative IPv6 spellings, including mapped IPv4.
  const address = family === 6 ? new URL(`http://[${raw}]`).hostname : raw;
  return createHmac('sha256', secret).update('monetra-auth-ip\0').update(address).digest('hex');
}
