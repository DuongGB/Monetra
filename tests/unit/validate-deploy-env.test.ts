import { describe, expect, it } from 'vitest';
import { validateDeployEnv } from '../../scripts/lib/validate-deploy-env.mjs';

const valid = {
  DATABASE_URL: 'postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/db',
  DATABASE_URL_UNPOOLED: 'postgresql://u:p@ep-x.ap-southeast-1.aws.neon.tech/db',
  BETTER_AUTH_SECRET: 'Y6eT9wP2cR7mN4kA8uV3zX5bD1fG0hJq',
  BETTER_AUTH_URL: 'https://monetra.vercel.app',
  GMAIL_USER: 'registration@gmail.com',
  GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
  AUTH_TRUSTED_ORIGINS: 'https://monetra.vercel.app',
  AUTH_EMAIL_KEY_VERSION: 'v1',
  AUTH_EMAIL_ENCRYPTION_KEY: 'pLQhEN2YBz4c7/XU9mSvaZ0gCnkJHroR6f1KOV8dWeI=',
  AUTH_EMAIL_DRAIN_SECRET: 'q9M4vY2cR7wX1sD6fG8nH3jK5pL0zAet',
};

describe('validateDeployEnv', () => {
  it('accepts a complete production configuration', () => {
    expect(validateDeployEnv(valid)).toEqual([]);
  });

  it.each([
    'DATABASE_URL',
    'DATABASE_URL_UNPOOLED',
    'BETTER_AUTH_URL',
    'GMAIL_USER',
    'GMAIL_APP_PASSWORD',
  ])('reports %s when missing or blank', (key) => {
    expect(validateDeployEnv({ ...valid, [key]: undefined })).toContain(`${key} is required`);
    expect(validateDeployEnv({ ...valid, [key]: '   ' })).toContain(`${key} is required`);
  });

  it('rejects a short BETTER_AUTH_SECRET', () => {
    expect(validateDeployEnv({ ...valid, BETTER_AUTH_SECRET: 'short' })).toContain(
      'BETTER_AUTH_SECRET must be at least 32 characters',
    );
  });

  it('rejects a non-https BETTER_AUTH_URL', () => {
    expect(validateDeployEnv({ ...valid, BETTER_AUTH_URL: 'http://monetra.vercel.app' })).toContain(
      'BETTER_AUTH_URL must start with https://',
    );
  });

  it('requires a bare sender email address', () => {
    expect(validateDeployEnv({ ...valid, GMAIL_USER: 'Monetra' })).toContain(
      'GMAIL_USER must be an email address',
    );
  });

  it('requires the 16-character App Password', () => {
    expect(validateDeployEnv({ ...valid, GMAIL_APP_PASSWORD: 'too short' })).toContain(
      'GMAIL_APP_PASSWORD must be 16 characters, ignoring spaces',
    );
  });

  it('reports every problem at once', () => {
    expect(validateDeployEnv({}).length).toBeGreaterThanOrEqual(5);
  });

  it.each([
    'https://', 'https://user:password@example.com', 'https://example.com/path',
    'https://example.com?token=secret', 'https://example.com#secret',
  ])('rejects an unsafe production auth URL: %s', (url) => {
    expect(validateDeployEnv({ ...valid, BETTER_AUTH_URL: url }).length).toBeGreaterThan(0);
  });

  it.each(['a'.repeat(32), 'replace-with-32-char-random-secret'])('rejects weak example secrets', (secret) => {
    expect(validateDeployEnv({ ...valid, BETTER_AUTH_SECRET: secret }).length).toBeGreaterThan(0);
  });

  it.each(['*', 'https://*.example.com', 'https://example.com/path', ''])('rejects broad or missing trusted origins', (origins) => {
    expect(validateDeployEnv({ ...valid, AUTH_TRUSTED_ORIGINS: origins }).length).toBeGreaterThan(0);
  });

  it.each(['AUTH_EMAIL_KEY_VERSION', 'AUTH_EMAIL_ENCRYPTION_KEY', 'AUTH_EMAIL_DRAIN_SECRET'])('requires %s for durable recovery', (key) => {
    expect(validateDeployEnv({ ...valid, [key]: '' }).length).toBeGreaterThan(0);
  });

  it('rejects malformed encryption material without returning its value', () => {
    const errors = validateDeployEnv({ ...valid, AUTH_EMAIL_ENCRYPTION_KEY: 'sensitive-invalid-key' });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join(' ')).not.toContain('sensitive-invalid-key');
  });

  it('matches auth origin even when AUTH_TRUSTED_ORIGINS includes a trailing slash', () => {
    expect(validateDeployEnv({ ...valid, AUTH_TRUSTED_ORIGINS: 'https://monetra.vercel.app/' })).toEqual([]);
  });

  it('validates optional AUTH_EMAIL_PREVIOUS_KEYS JSON and key material without echoing values', () => {
    expect(
      validateDeployEnv({
        ...valid,
        AUTH_EMAIL_PREVIOUS_KEYS: JSON.stringify({ v0: 'pLQhEN2YBz4c7/XU9mSvaZ0gCnkJHroR6f1KOV8dWeI=' }),
      }),
    ).toEqual([]);
    const invalidJson = validateDeployEnv({ ...valid, AUTH_EMAIL_PREVIOUS_KEYS: '{secret-broken-json' });
    expect(invalidJson.length).toBeGreaterThan(0);
    expect(invalidJson.join(' ')).not.toContain('secret-broken-json');
    const invalidKey = validateDeployEnv({
      ...valid,
      AUTH_EMAIL_PREVIOUS_KEYS: JSON.stringify({ v0: 'secret-bad-prev-key' }),
    });
    expect(invalidKey.length).toBeGreaterThan(0);
    expect(invalidKey.join(' ')).not.toContain('secret-bad-prev-key');
  });
});
