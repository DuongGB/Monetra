import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendGmail } from '@/features/auth/gmail-mail';
const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail: send }) } }));
afterEach(() => { vi.unstubAllEnvs(); send.mockReset(); });
describe('mail provider outcome classification', () => {
  it.each([[450, 'temporary'], [550, 'rejected']])('classifies SMTP %s without exposing provider text', async (responseCode, expected) => {
    vi.stubEnv('GMAIL_USER', 'sender@example.com'); vi.stubEnv('GMAIL_APP_PASSWORD', 'abcdefghijklmnop');
    send.mockRejectedValue({ responseCode, message: 'private provider text' });
    expect(await sendGmail({ to: 'user@example.com', subject: 'Code', text: 'synthetic code' })).toBe(expected);
  });
});
