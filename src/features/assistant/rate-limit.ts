import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { rateLimit } from '@/db/schema';

const MAX_REQUESTS = 20;
const WINDOW_MS = 60_000;

export async function reserveAssistantRequest(userId: string): Promise<number | null> {
  const { db } = await import('@/db');
  const key = `monetra:assistant:provider:${userId}`;
  const requestTime = sql`floor(extract(epoch from statement_timestamp()) * 1000)::bigint`;
  const expired = sql`${rateLimit.lastRequest} <= excluded.last_request - ${WINDOW_MS}`;

  // In this namespace lastRequest tracks the start of the current window.
  const [reservation] = await db
    .insert(rateLimit)
    .values({ id: randomUUID(), key, count: 1, lastRequest: requestTime })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else least(${rateLimit.count} + 1, ${MAX_REQUESTS + 1}) end`,
        lastRequest: sql`case when ${expired} then excluded.last_request else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({
      count: rateLimit.count,
      retryAfter: sql`
        greatest(1, ceil((${rateLimit.lastRequest} + ${WINDOW_MS} - ${requestTime}) / 1000.0))
      `.mapWith(Number),
    });

  if (!reservation) throw new Error('Assistant request quota could not be reserved');
  return reservation.count > MAX_REQUESTS ? reservation.retryAfter : null;
}
