const REQUIRED = ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'BETTER_AUTH_URL', 'ALLOWED_EMAILS'];

/**
 * @param {Record<string, string | undefined>} env
 * @returns {string[]} list of problems; empty when valid
 */
export function validateDeployEnv(env) {
  const errors = [];
  const value = (key) => (env[key] ?? '').trim();

  for (const key of REQUIRED) {
    if (!value(key)) errors.push(`${key} is required`);
  }

  if (value('BETTER_AUTH_SECRET').length < 32) {
    errors.push('BETTER_AUTH_SECRET must be at least 32 characters');
  }

  const url = value('BETTER_AUTH_URL');
  if (url && !url.startsWith('https://')) {
    errors.push('BETTER_AUTH_URL must start with https://');
  }

  const emails = value('ALLOWED_EMAILS');
  if (emails && emails.split(',').every((e) => !e.trim())) {
    errors.push('ALLOWED_EMAILS must contain at least one email');
  }

  return errors;
}
