export function isPgErrorCode(error: unknown, code: string): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  return err.code === code || err.cause?.code === code;
}

export function isUniqueViolation(error: unknown): boolean {
  return isPgErrorCode(error, '23505');
}

export function isForeignKeyViolation(error: unknown): boolean {
  return isPgErrorCode(error, '23503');
}
