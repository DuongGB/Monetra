import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { user } from '@/db/schema';
import { assertIsolatedTestDatabase } from './database-safety';

export async function resetTestDb() {
  assertIsolatedTestDatabase(process.env, true);
  await db.execute(
    sql`TRUNCATE TABLE auth_email, rate_limit, notification_runs, notification_deliveries, notification_snapshots, notification_registrations, notification_settings, registration_attempt, user_preferences, transactions, categories, wallets, session, account, verification, "user" RESTART IDENTITY CASCADE`,
  );
}

export async function createTestUser(id = 'user-1', email = `${id}@example.com`) {
  assertIsolatedTestDatabase(process.env, true);
  await db.insert(user).values({
    id,
    name: `Test ${id}`,
    email,
    emailVerified: true,
  });
  return id;
}
