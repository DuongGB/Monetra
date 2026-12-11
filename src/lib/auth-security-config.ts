import { validateDeployEnv } from '../../scripts/lib/validate-deploy-env.mjs';

export function readAuthSecurityConfig(env: Record<string, string | undefined> = process.env) {
  if (env.NODE_ENV === 'production') {
    const errors = validateDeployEnv(env);
    if (errors.length) throw new Error(`Invalid authentication configuration: ${errors.join('; ')}`);
  }
  return {
    origin: new URL(env.BETTER_AUTH_URL || 'http://localhost:3000').origin,
    trustedOrigins: (env.AUTH_TRUSTED_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean),
    mfaEnrollmentEnabled: env.AUTH_MFA_ENROLLMENT_ENABLED === 'true',
    emailOutboxEnabled: env.AUTH_EMAIL_OUTBOX_ENABLED === 'true',
  };
}
