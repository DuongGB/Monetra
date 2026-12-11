import { describe, expect, it } from 'vitest';
import { assertIsolatedTestDatabase } from '../helpers/database-safety';

describe('destructive fixture safety', () => {
  it('rejects absent test database configuration', () => {
    expect(() => assertIsolatedTestDatabase({})).toThrow();
  });
  it('rejects the runtime database even with different credentials', () => {
    expect(() => assertIsolatedTestDatabase({ TEST_DATABASE_URL: 'postgres://test:secret@localhost/app', DATABASE_URL: 'postgres://prod:other@localhost:5432/app' })).toThrow();
  });
  it('rejects a migration target and an ambiguous remote target', () => {
    expect(() => assertIsolatedTestDatabase({ TEST_DATABASE_URL: 'postgres://u:p@db.example.com/app_test', DATABASE_URL_UNPOOLED: 'postgres://u:p@db.example.com/app_test' })).toThrow();
  });
  it('accepts an explicitly separate local test database', () => {
    expect(() => assertIsolatedTestDatabase({ TEST_DATABASE_URL: 'postgres://u:p@localhost/app_test', DATABASE_URL: 'postgres://u:p@localhost/app' })).not.toThrow();
  });
  it.each(['development', 'production', undefined])('rejects destructive integration fixtures in %s even with a separate test URL', (NODE_ENV) => {
    expect(() => assertIsolatedTestDatabase({ NODE_ENV, TEST_DATABASE_URL: 'postgres://u:p@localhost/app_test', DATABASE_URL: 'postgres://u:p@localhost/app' }, true)).toThrow();
  });
});
