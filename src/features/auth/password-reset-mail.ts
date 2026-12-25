import { db } from '@/db';
import { enqueueAuthEmail } from './email-outbox';

export const RESET_LINK_MINUTES = 30;

export async function sendPasswordResetEmail(email: string, url: string, token: string) {
  // A fragment keeps the token out of page requests and referrer headers.
  const link = new URL('/reset-password', process.env.BETTER_AUTH_URL ?? url);
  link.hash = new URLSearchParams({ token }).toString();

  const { auth } = await import('@/lib/auth');
  const verification = await (await auth.$context).internalAdapter.findVerificationValue(`reset-password:${token}`);
  if (!verification) throw new Error('Reset proof unavailable');
  await enqueueAuthEmail(db, {
    kind: 'password-reset', idempotencyKey: `reset:${token}`, expiresAt: verification.expiresAt,
    to: email,
    subject: 'Đặt lại mật khẩu Monetra',
    text: [
      'Mở liên kết sau để đặt lại mật khẩu Monetra của bạn.',
      link.href,
      `Liên kết có hiệu lực trong ${RESET_LINK_MINUTES} phút và chỉ dùng được một lần.`,
      'Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.',
    ].join('\n\n'),
  });
}
