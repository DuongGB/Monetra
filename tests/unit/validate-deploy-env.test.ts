import { describe, expect, it } from 'vitest';
import { validateDeployEnv } from '../../scripts/lib/validate-deploy-env.mjs';

const valid = {
  DATABASE_URL: 'postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/db',
  DATABASE_URL_UNPOOLED: 'postgresql://u:p@ep-x.ap-southeast-1.aws.neon.tech/db',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  BETTER_AUTH_URL: 'https://monetra.vercel.app',
  GMAIL_USER: 'registration@gmail.com',
  GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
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
});
