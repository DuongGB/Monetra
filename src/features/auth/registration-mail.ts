import nodemailer from 'nodemailer';

export type RegistrationDelivery = { email: string; code: string; id: string };
export type DeliveryResult = 'accepted' | 'rejected' | 'unknown';

export async function sendRegistrationEmail({
  email,
  code,
  id,
}: RegistrationDelivery): Promise<DeliveryResult> {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '');
  if (!user || pass?.length !== 16) return 'rejected';

  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass },
    dnsTimeout: 5_000,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 12_000,
  });

  try {
    const result = await transport.sendMail({
      from: { name: 'Monetra', address: user },
      to: email,
      messageId: `<monetra-registration-${id}@smtp.gmail.com>`,
      subject: 'Mã xác thực đăng ký Monetra',
      text: `Mã xác thực Monetra của bạn là ${code}. Mã có hiệu lực trong 5 phút. Nếu bạn đã có tài khoản, bạn có thể đăng nhập như bình thường. Nếu bạn không yêu cầu đăng ký, hãy bỏ qua email này.`,
    });
    return result.accepted.length > 0 ? 'accepted' : 'rejected';
  } catch (error) {
    const smtpError = error as { code?: string; responseCode?: number } | null | undefined;
    const code = smtpError?.code;
    if (smtpError?.responseCode && smtpError.responseCode >= 400) return 'rejected';
    if (code === 'EAUTH' || code === 'ENOAUTH' || code === 'EDNS' || code === 'EENVELOPE') {
      return 'rejected';
    }
    return 'unknown';
  }
}
