import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { rateLimit } from '@/db/schema';

export async function reserveRequestQuota(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<number | null> {
  const { db } = await import('@/db');
  if (key.startsWith('auth:')) await db.execute(sql`delete from ${rateLimit} where id in (
    select id from ${rateLimit} where key like 'auth:%' and last_request < floor(extract(epoch from statement_timestamp()) * 1000)::bigint - 86400000
    limit 100 for update skip locked
  )`);
  const requestTime = sql`floor(extract(epoch from statement_timestamp()) * 1000)::bigint`;
  const expired = sql`${rateLimit.lastRequest} <= excluded.last_request - ${windowMs}`;

  // Monetra quota keys use lastRequest to track the start of the current window.
  const [reservation] = await db
    .insert(rateLimit)
    .values({ id: randomUUID(), key, count: 1, lastRequest: requestTime })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else least(${rateLimit.count} + 1, ${maxRequests + 1}) end`,
        lastRequest: sql`case when ${expired} then excluded.last_request else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({
      count: rateLimit.count,
      retryAfter: sql`
        greatest(1, ceil((${rateLimit.lastRequest} + ${windowMs} - ${requestTime}) / 1000.0))
      `.mapWith(Number),
    });

  if (!reservation) throw new Error('Request quota could not be reserved');
  return reservation.count > maxRequests ? reservation.retryAfter : null;
}
