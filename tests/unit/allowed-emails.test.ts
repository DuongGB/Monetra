import { describe, expect, it } from 'vitest';
import { isEmailAllowed, parseAllowedEmails } from '@/lib/allowed-emails';

describe('parseAllowedEmails', () => {
  it('splits, trims, lowercases and drops empty entries', () => {
    expect(parseAllowedEmails(' A@x.com , ,b@Y.com,')).toEqual(new Set(['a@x.com', 'b@y.com']));
  });

  it('returns an empty set for undefined or blank input', () => {
    expect(parseAllowedEmails(undefined).size).toBe(0);
    expect(parseAllowedEmails('   ').size).toBe(0);
  });
});

describe('isEmailAllowed', () => {
  const raw = ' Vo@Gmail.com , me@example.com';

  it('allows listed emails regardless of case and surrounding spaces', () => {
    expect(isEmailAllowed('  vo@gmail.COM ', { raw, isProduction: true })).toBe(true);
  });

  it('rejects emails not in the list', () => {
    expect(isEmailAllowed('stranger@example.com', { raw, isProduction: true })).toBe(false);
    expect(isEmailAllowed('stranger@example.com', { raw, isProduction: false })).toBe(false);
  });

  it('denies everyone in production when the list is unset, blank, or only separators', () => {
    expect(isEmailAllowed('me@example.com', { raw: undefined, isProduction: true })).toBe(false);
    expect(isEmailAllowed('me@example.com', { raw: '', isProduction: true })).toBe(false);
    expect(isEmailAllowed('me@example.com', { raw: ', ,', isProduction: true })).toBe(false);
  });

  it('allows everyone outside production when the list is unset or blank', () => {
    expect(isEmailAllowed('anyone@example.com', { raw: undefined, isProduction: false })).toBe(true);
    expect(isEmailAllowed('anyone@example.com', { raw: '  ', isProduction: false })).toBe(true);
  });
});
