import { sql } from 'drizzle-orm';
import type { db } from '@/db';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// At most four database statements follow configuration in these bounded
// transactions. Short lock waits cannot consume the scheduler request window.
export async function setNotificationDbBudget(tx: Transaction, deadline = Date.now() + 8000) {
  const remaining = deadline - Date.now();
  if (remaining < 100) throw new Error('Notification work budget exhausted');
  const timeout = Math.max(1, Math.min(2000, Math.floor(remaining / 4)));
  await tx.execute(sql`select set_config('statement_timeout', ${`${timeout}ms`}, true), set_config('lock_timeout', ${`${Math.min(timeout, 1000)}ms`}, true)`);
}
