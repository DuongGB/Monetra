const REQUIRED = [
  'DATABASE_URL',
  'DATABASE_URL_UNPOOLED',
  'BETTER_AUTH_URL',
  'GMAIL_USER',
  'GMAIL_APP_PASSWORD',
  'AUTH_TRUSTED_ORIGINS',
  'AUTH_EMAIL_KEY_VERSION',
  'AUTH_EMAIL_ENCRYPTION_KEY',
  'AUTH_EMAIL_DRAIN_SECRET',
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
  for (const key of ['BETTER_AUTH_SECRET', 'AUTH_EMAIL_DRAIN_SECRET']) {
    const secret = value(key);
    if (secret.length < 32 || new Set(secret).size < 8 || /replace|example|changeme|password/i.test(secret)) {
      errors.push(`${key} must be a generated secret of at least 32 characters`);
    }
  }

  const url = value('BETTER_AUTH_URL');
  if (url && !url.startsWith('https://')) {
    errors.push('BETTER_AUTH_URL must start with https://');
  }
  if (url && !isHttpsOrigin(url)) errors.push('BETTER_AUTH_URL must be a canonical HTTPS origin');
  const origins = value('AUTH_TRUSTED_ORIGINS').split(',').map((origin) => origin.trim());
  if (origins.some((origin) => !isHttpsOrigin(origin))) errors.push('AUTH_TRUSTED_ORIGINS must contain exact HTTPS origins');
  const normalizedOrigins = origins.map((origin) => origin.replace(/\/$/, ''));
  if (url && !normalizedOrigins.includes(url.replace(/\/$/, ''))) errors.push('AUTH_TRUSTED_ORIGINS must include the auth origin');
  const encryptionKey = value('AUTH_EMAIL_ENCRYPTION_KEY');
  if (!isValidAes256Key(encryptionKey)) {
    errors.push('AUTH_EMAIL_ENCRYPTION_KEY must be a generated 32-byte base64 key');
  }
  if (!/^[a-zA-Z0-9_-]{1,32}$/.test(value('AUTH_EMAIL_KEY_VERSION'))) errors.push('AUTH_EMAIL_KEY_VERSION must be a short key identifier');
  const previousKeysRaw = value('AUTH_EMAIL_PREVIOUS_KEYS');
  if (previousKeysRaw) {
    try {
      const parsed = JSON.parse(previousKeysRaw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        errors.push('AUTH_EMAIL_PREVIOUS_KEYS must be a JSON object of key versions to 32-byte base64 keys');
      } else {
        for (const [version, keyMaterial] of Object.entries(parsed)) {
          if (!/^[a-zA-Z0-9_-]{1,32}$/.test(version) || typeof keyMaterial !== 'string' || !isValidAes256Key(keyMaterial)) {
            errors.push('AUTH_EMAIL_PREVIOUS_KEYS must contain valid key versions and 32-byte base64 keys');
            break;
          }
        }
      }
    } catch {
      errors.push('AUTH_EMAIL_PREVIOUS_KEYS must be valid JSON');
    }
  }
  for (const key of ['AUTH_MFA_ENROLLMENT_ENABLED', 'AUTH_EMAIL_OUTBOX_ENABLED']) {
    if (value(key) && !['true', 'false'].includes(value(key))) errors.push(`${key} must be true or false`);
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

/** @param {string} raw */
function isValidAes256Key(raw) {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(raw)) return false;
  const bytes = Buffer.from(raw, 'base64');
  return bytes.length === 32 && new Set(bytes).size >= 8;
}

/** @param {string} raw */
function isHttpsOrigin(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password &&
      !parsed.search && !parsed.hash && parsed.pathname === '/' && !raw.includes('*') &&
      (raw === parsed.origin || raw === `${parsed.origin}/`);
  } catch { return false; }
}
