export interface PostgresOptions {
  max: number;
  prepare?: boolean;
  idle_timeout?: number;
}

/**
 * Production runs on Vercel serverless against Neon's PgBouncer pooler
 * (transaction mode): keep pools tiny and disable prepared statements.
 */
export function getPostgresOptions(nodeEnv: string | undefined): PostgresOptions {
  if (nodeEnv === 'production') {
    return { max: 6, prepare: false, idle_timeout: 20 };
  }
  return { max: 10 };
}
