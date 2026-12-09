import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { registration } from '@/features/auth/registration';
import { type RegistrationReply, registrationRequest } from '@/features/auth/registration-schema';
import { readBoundedJson } from '@/lib/bounded-json';
import { reserveRequestQuota } from '@/lib/request-quota';

const MAX_BODY_BYTES = 4_096;

function reply(body: RegistrationReply, status = 200, retryAfter?: number): Response {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (retryAfter !== undefined) headers.set('Retry-After', String(retryAfter));
  return Response.json(body, { status, headers });
}

function requesterKey(request: Request): string {
  const ip = process.env.VERCEL === '1' && request.headers.get('x-vercel-forwarded-for');
  if (!ip || !isIP(ip)) return 'unattributed';
  return createHash('sha256').update(ip).digest('hex');
}

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  // Next.js can put the dev server's bind hostname in request.url.
  const host = request.headers.get('host') ?? url.host;
  if (request.headers.get('origin') !== `${url.protocol}//${host}`) {
    return reply({ status: 'invalid' }, 403);
  }
  const input = registrationRequest.safeParse(await readBoundedJson(request, MAX_BODY_BYTES));
  if (!input.success) return reply({ status: 'invalid' }, 400);
  const action = input.data.action;

  try {
    const retryAfter = await reserveRequestQuota(
      `monetra:registration:${action}:${requesterKey(request)}`,
      action === 'send' ? 10 : 30,
      60_000,
    );
    if (retryAfter !== null) {
      return reply(
        { status: 'limited', retryAt: Date.now() + retryAfter * 1_000 },
        429,
        retryAfter,
      );
    }

    if (action === 'send') {
      const result = await registration.requestCode(input.data.email);
      return reply(result, result.status === 'unavailable' ? 503 : 200);
    }

    const status = await registration.complete(input.data);
    return reply({ status }, status === 'invalid' ? 400 : 200);
  } catch {
    return reply({ status: 'unavailable' }, 503);
  }
}
