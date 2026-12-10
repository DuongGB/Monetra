import { sendGmail, type DeliveryResult } from './gmail-mail';

export type RegistrationDelivery = { email: string; code: string; id: string };
export type { DeliveryResult } from './gmail-mail';

export function sendRegistrationEmail({
  email,
  code,
  id,
}: RegistrationDelivery): Promise<DeliveryResult> {
  return sendGmail({
    to: email,
    messageId: `<monetra-registration-${id}@smtp.gmail.com>`,
    subject: 'Mã xác thực đăng ký Monetra',
    text: `Mã xác thực Monetra của bạn là ${code}. Mã có hiệu lực trong 5 phút. Nếu bạn đã có tài khoản, bạn có thể đăng nhập như bình thường. Nếu bạn không yêu cầu đăng ký, hãy bỏ qua email này.`,
  });
}
