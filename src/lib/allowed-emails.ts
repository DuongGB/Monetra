export const EMAIL_NOT_ALLOWED_MESSAGE = 'Email này không được phép đăng ký.';

/** Parses a comma-separated email whitelist into trimmed, lowercase entries. */
export function parseAllowedEmails(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.length > 0),
  );
}

/** Checks whether an email is permitted under the configured whitelist and environment. */
export function isEmailAllowed(
  email: string,
  options: { raw: string | undefined; isProduction: boolean },
): boolean {
  const allowed = parseAllowedEmails(options.raw);
  if (allowed.size === 0) {
    return !options.isProduction;
  }
  return allowed.has(email.trim().toLowerCase());
}
