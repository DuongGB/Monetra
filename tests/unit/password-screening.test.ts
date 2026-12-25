import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { screenNewPassword } from '@/features/auth/password-screening';
import { changePasswordSchema } from '@/features/settings/schema';

const phrase = 'monetra unique long passphrase';
const safeFetch: typeof fetch = async () => new Response(`${'A'.repeat(35)}:0\r\n`);

describe('new password screening', () => {
  it.each(['x'.repeat(14), 'x'.repeat(129), 'passwordpassword'])('rejects unsafe new credentials', async (password) => {
    await expect(screenNewPassword(password, safeFetch)).rejects.toThrow();
  });
  it.each(['a B c D e F g H', 'x'.repeat(128)])('accepts valid passphrases without trimming', async (password) => {
    await expect(screenNewPassword(password, safeFetch)).resolves.toBeUndefined();
  });
  it('rejects a matching breached hash suffix', async () => {
    const digest = createHash('sha1').update(phrase).digest('hex').toUpperCase();
    await expect(screenNewPassword(phrase, async () => new Response(`${digest.slice(5)}:12\r\n`))).rejects.toThrow();
  });
  it('sends only a prefix and requests padding', async () => {
    let requestUrl = ''; let padded = false;
    await screenNewPassword(phrase, async (input, init) => {
      requestUrl = String(input); padded = new Headers(init?.headers).get('Add-Padding') === 'true';
      return new Response(`${'A'.repeat(35)}:0\r\n`);
    });
    expect(requestUrl).toMatch(/^https:\/\/api\.pwnedpasswords\.com\/range\/[A-F0-9]{5}$/);
    expect(padded).toBe(true);
    expect(requestUrl).not.toContain(phrase);
  });
  it.each([new Response('unavailable', { status: 503 }), new Response('malformed'), new Response('A'.repeat(300_000))])('fails closed on unavailable or malformed lookup', async (response) => {
    await expect(screenNewPassword(phrase, async () => response)).rejects.toThrow();
  });
  it('returns a safe retryable failure on a network error', async () => {
    await expect(screenNewPassword(phrase, async () => { throw new Error('secret network detail'); })).rejects.toThrow('thử lại');
  });
  it('enforces stronger new passwords while accepting short current credentials', () => {
    expect(changePasswordSchema.safeParse({ currentPassword: 'oldpass8', newPassword: 'newpass8', confirmPassword: 'newpass8' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'oldpass8', newPassword: phrase, confirmPassword: phrase }).success).toBe(true);
  });
  it('screens the NFKC credential used by the password verifier', async () => {
    await expect(screenNewPassword('ｐａｓｓｗｏｒｄｐａｓｓｗｏｒｄ', safeFetch)).rejects.toThrow('phổ biến');
    const canonical = 'Ａ long unique phrase'.normalize('NFKC');
    const digest = createHash('sha1').update(canonical).digest('hex').toUpperCase();
    await expect(screenNewPassword('Ａ long unique phrase', async () => new Response(`${digest.slice(5)}:3\r\n`))).rejects.toThrow('bị lộ');
  });
  it('counts canonical Unicode code points rather than UTF-16 units', async () => {
    await expect(screenNewPassword('😀'.repeat(8), safeFetch)).rejects.toThrow();
    await expect(screenNewPassword('😀'.repeat(128), safeFetch)).resolves.toBeUndefined();
  });
});
