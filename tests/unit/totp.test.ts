import { describe, expect, it } from 'vitest';
import { matchTotpStep } from '@/features/auth/totp';
describe('sensitive TOTP proof', () => {
  it('matches the RFC 6238 SHA-1 test vector at the intended window', () => {
    expect(matchTotpStep('12345678901234567890', '287082', 59_000)).toBe(1);
    expect(matchTotpStep('12345678901234567890', '287082', 180_000)).toBeNull();
  });
  it('rejects malformed codes and checks adjacent windows', () => {
    expect(matchTotpStep('12345678901234567890', '287082', 60_000)).toBe(1);
    expect(matchTotpStep('12345678901234567890', '28708x', 59_000)).toBeNull();
  });
});
