import { timingSafeEqual } from 'node:crypto';
import { runDailySummaryBatch } from '@/features/notifications/worker';
export const runtime = 'nodejs';
export const maxDuration = 60;
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  if (!secret || Buffer.byteLength(header) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(header), Buffer.from(expected))) return new Response('Unauthorized', { status: 401 });
  try { return Response.json(await runDailySummaryBatch(), { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'Daily summary job failed' }, { status: 500, headers: { 'Cache-Control': 'no-store' } }); }
}
export const GET = handle;
export const POST = handle;
