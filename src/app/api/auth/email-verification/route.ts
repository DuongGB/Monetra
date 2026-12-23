import { emailVerification } from '@/features/auth/registration';
import { reserveAuthAttempt, AuthRateLimitError } from '@/features/auth/abuse';
import { registrationEmail } from '@/features/auth/registration-schema';
import { readBoundedJson } from '@/lib/bounded-json';
import { z } from 'zod';
import { after } from 'next/server';
import { drainAuthEmails } from '@/features/auth/email-worker';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('send'), email: registrationEmail }),
  z.object({
    action: z.literal('complete'),
    email: registrationEmail,
    code: z.string().regex(/^\d{6}$/),
  }),
]);

export async function POST(request: Request): Promise<Response> {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  const url = new URL(request.url);
  // Next.js can put the dev server's bind hostname in request.url.
  const host = request.headers.get('host') ?? url.host;
  if (request.headers.get('origin') !== `${url.protocol}//${host}`) {
    return Response.json({ status: 'invalid' }, { status: 403, headers });
  }
  const parsed = schema.safeParse(await readBoundedJson(request, 4096));
  if (!parsed.success) return Response.json({ status: 'invalid' }, { status: 400, headers });

  try {
    await reserveAuthAttempt({
      action: parsed.data.action === 'send' ? 'registration-send' : 'registration-complete',
      headers: request.headers,
    });
    const result =
      parsed.data.action === 'send'
        ? await emailVerification.requestCode(parsed.data.email)
        : { status: await emailVerification.completeVerification(parsed.data) };
    if (parsed.data.action === 'send') after(() => drainAuthEmails().then(() => {}));
    return Response.json(result, { headers });
  } catch (error) {
    if (error instanceof AuthRateLimitError) {
      headers.set('Retry-After', String(error.retryAfter));
      return Response.json({ status: 'unavailable' }, { status: 429, headers });
    }
    return Response.json({ status: 'unavailable' }, { status: 503, headers });
  }
}
