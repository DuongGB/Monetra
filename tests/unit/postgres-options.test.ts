import { describe, expect, it } from 'vitest';
import { getPostgresOptions } from '@/db/postgres-options';

describe('getPostgresOptions', () => {
  it('uses a small pool without prepared statements in production (Neon pooler)', () => {
    expect(getPostgresOptions('production')).toEqual({ max: 3, prepare: false, idle_timeout: 20 });
  });

  it('keeps the existing local pool outside production', () => {
    expect(getPostgresOptions('development')).toEqual({ max: 10 });
    expect(getPostgresOptions('test')).toEqual({ max: 10 });
    expect(getPostgresOptions(undefined)).toEqual({ max: 10 });
  });
});
