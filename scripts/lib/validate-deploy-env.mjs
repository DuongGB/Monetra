const REQUIRED = [
  'DATABASE_URL',
  'DATABASE_URL_UNPOOLED',
  'BETTER_AUTH_URL',
  'GMAIL_USER',
  'GMAIL_APP_PASSWORD',
];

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

  const sender = value('GMAIL_USER');
  if (sender && !/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(sender)) {
    errors.push('GMAIL_USER must be an email address');
  }

  const appPassword = value('GMAIL_APP_PASSWORD').replace(/\s/g, '');
  if (appPassword && appPassword.length !== 16) {
    errors.push('GMAIL_APP_PASSWORD must be 16 characters, ignoring spaces');
  }

  return errors;
}
