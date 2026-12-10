import { sendGmail } from './gmail-mail';

export const RESET_LINK_MINUTES = 30;

export async function sendPasswordResetEmail(email: string, url: string, token: string) {
  // A fragment keeps the token out of page requests and referrer headers.
  const link = new URL('/reset-password', process.env.BETTER_AUTH_URL ?? url);
  link.hash = new URLSearchParams({ token }).toString();

  const result = await sendGmail({
    to: email,
    subject: 'Đặt lại mật khẩu Monetra',
    text: [
      'Mở liên kết sau để đặt lại mật khẩu Monetra của bạn.',
      link.href,
      `Liên kết có hiệu lực trong ${RESET_LINK_MINUTES} phút và chỉ dùng được một lần.`,
      'Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.',
    ].join('\n\n'),
  });
  if (result !== 'accepted')
    console.warn('Monetra password reset email delivery was not confirmed.');
}
