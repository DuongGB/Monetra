import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { getPostgresOptions } from './postgres-options';
import * as schema from './schema';

const connectionString =
  process.env.NODE_ENV === 'test' && process.env.TEST_DATABASE_URL
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const globalForDb = globalThis as unknown as {
  monetraSql?: ReturnType<typeof postgres>;
};

const client = globalForDb.monetraSql ?? postgres(connectionString, getPostgresOptions(process.env.NODE_ENV));
if (process.env.NODE_ENV !== 'production') {
  globalForDb.monetraSql = client;
}

export const db = drizzle(client, { schema });
export type Db = typeof db;

export async function closeDb() {
  await client.end();
}
