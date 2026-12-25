import nodemailer from 'nodemailer';

export type DeliveryResult = 'accepted' | 'rejected' | 'temporary' | 'unknown';

export async function sendGmail(message: {
  to: string;
  subject: string;
  text: string;
  messageId?: string;
}): Promise<DeliveryResult> {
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
      ...message,
      from: { name: 'Monetra', address: user },
    });
    return result.accepted.length > 0 ? 'accepted' : 'rejected';
  } catch (error) {
    const smtpError = error as { code?: string; responseCode?: number } | null | undefined;
    const code = smtpError?.code;
    if (smtpError?.responseCode && smtpError.responseCode >= 500) return 'rejected';
    if (smtpError?.responseCode && smtpError.responseCode >= 400) return 'temporary';
    if (code === 'EDNS') return 'temporary';
    if (code === 'EAUTH' || code === 'ENOAUTH' || code === 'EENVELOPE') {
      return 'rejected';
    }
    return 'unknown';
  }
}
