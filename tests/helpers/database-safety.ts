export function assertIsolatedTestDatabase(env: Record<string, string | undefined> = process.env, requireTestEnvironment = false): void {
  if (requireTestEnvironment && env.NODE_ENV !== 'test') throw new Error('Destructive integration fixtures require NODE_ENV=test');
  const raw = env.TEST_DATABASE_URL;
  if (!raw) throw new Error('An isolated TEST_DATABASE_URL is required');
  function target(value: string) {
    const url = new URL(value);
    return `${url.hostname.toLowerCase()}:${url.port || '5432'}${decodeURIComponent(url.pathname)}`;
  }
  const test = new URL(raw);
  if (!/test/i.test(test.pathname)) throw new Error('Test database name must identify an isolated test database');
  for (const other of [env.DATABASE_URL, env.DATABASE_URL_UNPOOLED].filter((value): value is string => Boolean(value))) {
    if (target(other) === target(raw)) throw new Error('Test database must differ from application and migration databases');
  }
}
