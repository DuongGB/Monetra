import { registration } from '@/features/auth/registration';
import { type RegistrationReply, registrationRequest } from '@/features/auth/registration-schema';
import { readBoundedJson } from '@/lib/bounded-json';
import { reserveAuthAttempt, AuthRateLimitError } from '@/features/auth/abuse';
import { after } from 'next/server';
import { drainAuthEmails } from '@/features/auth/email-worker';
import { AppError } from '@/lib/result';

const MAX_BODY_BYTES = 4_096;

function reply(body: RegistrationReply, status = 200, retryAfter?: number): Response {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (retryAfter !== undefined) headers.set('Retry-After', String(retryAfter));
  return Response.json(body, { status, headers });
}

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  // Next.js can put the dev server's bind hostname in request.url.
  const host = request.headers.get('host') ?? url.host;
  if (request.headers.get('origin') !== `${url.protocol}//${host}`) {
    return reply({ status: 'invalid' }, 403);
  }
  const input = registrationRequest.safeParse(await readBoundedJson(request, MAX_BODY_BYTES));
  if (!input.success) return input.error.issues.some(issue => issue.path.includes('password'))
    ? reply({ status: 'password', message: 'Mật khẩu phải có từ 15 đến 128 ký tự.' }, 400)
    : reply({ status: 'invalid' }, 400);
  const action = input.data.action;

  try {
    await reserveAuthAttempt({ action: action === 'send' ? 'registration-send' : 'registration-complete', headers: request.headers });

    if (action === 'send') {
      const result = await registration.requestCode(input.data.email);
      after(() => drainAuthEmails().then(() => {}));
      return reply(result, result.status === 'unavailable' ? 503 : 200);
    }

    const status = await registration.complete(input.data);
    return reply({ status }, status === 'invalid' ? 400 : 200);
  } catch (error) {
    if (error instanceof AppError && error.code === 'VALIDATION') return reply({ status: 'password', message: error.message }, 400);
    if (error instanceof AuthRateLimitError) return reply({ status: 'limited', retryAt: Date.now() + error.retryAfter * 1_000 }, 429, error.retryAfter);
    return reply({ status: 'unavailable' }, 503);
  }
}
