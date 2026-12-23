import { MAX_AMOUNT } from '@/lib/money';

export const MAX_SEARCH_QUERY_LENGTH = 255;

/**
 * Escapes SQL LIKE/ILIKE wildcard characters (`%`, `_`) and the escape backslash (`\`).
 */
export function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}

/**
 * Normalizes a raw note-search query parameter by stripping NUL bytes, trimming, and clamping to 255 chars.
 */
export function normalizeSearchQuery(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.replace(/\0/g, '').trim();
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, MAX_SEARCH_QUERY_LENGTH);
}

/**
 * Parses a positive integer amount search parameter within `[1, MAX_AMOUNT]`.
 */
export function parseAmountSearchParam(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_AMOUNT) {
    return undefined;
  }
  return parsed;
}
