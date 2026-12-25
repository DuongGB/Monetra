import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function currentKey(version: string): Buffer {
  const active = process.env.AUTH_EMAIL_KEY_VERSION;
  const raw = version === active ? process.env.AUTH_EMAIL_ENCRYPTION_KEY
    : JSON.parse(process.env.AUTH_EMAIL_PREVIOUS_KEYS || '{}')[version];
  if (typeof raw !== 'string' || !/^[A-Za-z0-9+/]{43}=$/.test(raw)) throw new Error('Auth email key unavailable');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('Auth email key unavailable');
  return key;
}
export function encryptAuthEmail(plaintext: string, jobId: string): string {
  const version = process.env.AUTH_EMAIL_KEY_VERSION;
  if (!version) throw new Error('Auth email key unavailable');
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', currentKey(version), nonce);
  cipher.setAAD(Buffer.from(`${version}:${jobId}`));
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return JSON.stringify({ v: version, iv: nonce.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: ciphertext.toString('base64') });
}
export function decryptAuthEmail(envelope: string, jobId: string): string {
  const { v, iv, tag, data } = JSON.parse(envelope);
  if ([v, iv, tag, data].some(value => typeof value !== 'string')) throw new Error('Invalid auth email envelope');
  const decipher = createDecipheriv('aes-256-gcm', currentKey(v), Buffer.from(iv, 'base64'));
  decipher.setAAD(Buffer.from(`${v}:${jobId}`));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
