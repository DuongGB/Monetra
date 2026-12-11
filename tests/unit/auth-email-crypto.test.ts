import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { encryptAuthEmail, decryptAuthEmail } from '@/features/auth/email-crypto';
afterEach(() => vi.unstubAllEnvs());
describe('encrypted auth email payloads', () => {
  function configure() { vi.stubEnv('AUTH_EMAIL_KEY_VERSION', 'v1'); vi.stubEnv('AUTH_EMAIL_ENCRYPTION_KEY', randomBytes(32).toString('base64')); }
  it('round trips with authenticated job binding and no plaintext', () => {
    configure(); const encrypted = encryptAuthEmail('secret reset link', 'job-1');
    expect(encrypted).not.toContain('secret reset link');
    expect(decryptAuthEmail(encrypted, 'job-1')).toBe('secret reset link');
    expect(() => decryptAuthEmail(encrypted, 'job-2')).toThrow();
  });
  it('rejects modified payloads and wrong keys', () => {
    configure(); const encrypted = encryptAuthEmail('secret', 'job');
    expect(() => decryptAuthEmail(encrypted.replace(/.$/, 'x'), 'job')).toThrow();
    vi.stubEnv('AUTH_EMAIL_ENCRYPTION_KEY', randomBytes(32).toString('base64'));
    expect(() => decryptAuthEmail(encrypted, 'job')).toThrow();
  });
  it('uses unique nonces and rejects unavailable versions', () => {
    configure(); const a = encryptAuthEmail('same', 'job');
    expect(encryptAuthEmail('same', 'job')).not.toBe(a);
    vi.stubEnv('AUTH_EMAIL_KEY_VERSION', 'v2');
    expect(() => decryptAuthEmail(a, 'job')).toThrow();
  });
});
