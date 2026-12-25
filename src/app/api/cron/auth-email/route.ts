import { timingSafeEqual } from 'node:crypto';
import { drainAuthEmails } from '@/features/auth/email-worker';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.AUTH_EMAIL_DRAIN_SECRET;
  const actual = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret || ''}`);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) return new Response(null, { status: 401 });
  try { return Response.json(await drainAuthEmails(), { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'Email delivery temporarily unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
}
