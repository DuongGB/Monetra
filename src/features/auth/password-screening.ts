import { createHash } from 'node:crypto';
import { AppError } from '@/lib/result';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, MAX_PASSWORD_INPUT_LENGTH, passwordCharacterCount } from '@/lib/password-policy';
import { commonPasswords } from './common-passwords';

export async function screenNewPassword(password: string, fetcher: typeof fetch = fetch): Promise<void> {
  const canonical = password.normalize('NFKC');
  const length = passwordCharacterCount(password);
  if (password.length > MAX_PASSWORD_INPUT_LENGTH || length < MIN_PASSWORD_LENGTH || length > MAX_PASSWORD_LENGTH) {
    throw new AppError('VALIDATION', `Mật khẩu phải có từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự.`);
  }
  if (commonPasswords.has(canonical.toLowerCase())) throw new AppError('VALIDATION', 'Mật khẩu quá phổ biến. Vui lòng chọn mật khẩu khác.');
  const digest = createHash('sha1').update(canonical).digest('hex').toUpperCase();
  let compromised = false;
  try {
    const response = await fetcher(`https://api.pwnedpasswords.com/range/${digest.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(3_000), cache: 'no-store', redirect: 'error',
    });
    if (!response.ok || !response.body) throw new Error('Lookup unavailable');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = ''; let bytes = 0;
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        if (bytes > 262_144) throw new Error('Oversized lookup');
        text += decoder.decode(part.value, { stream: true });
      }
      text += decoder.decode();
    } finally { await reader.cancel().catch(() => {}); }
    const lines = text.trim().split(/\r?\n/);
    if (!lines.length || lines.some((line) => !/^[A-F0-9]{35}:\d+$/.test(line))) throw new Error('Malformed lookup');
    compromised = lines.some((line) => line.slice(0, 35) === digest.slice(5) && Number(line.slice(36)) > 0);
  } catch {
    throw new AppError('INTERNAL', 'Chưa thể kiểm tra mật khẩu. Vui lòng thử lại sau.');
  }
  if (compromised) throw new AppError('VALIDATION', 'Mật khẩu đã xuất hiện trong dữ liệu bị lộ. Vui lòng chọn mật khẩu khác.');
}
