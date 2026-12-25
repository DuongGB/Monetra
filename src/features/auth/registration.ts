import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { enqueueAuthEmail, type AuthEmailJob } from './email-outbox';
import { screenNewPassword } from './password-screening';
import { withRegistrationAttempt, pruneRegistrationAttempts, type RegistrationAttemptRepository } from './registration-repository';
import { registrationEmail, registrationInput, type RegistrationCodeResult } from './registration-schema';

const LIFETIME = 300_000;
const COOLDOWN = 7_200_000;
type Options = { now: () => number; secret: () => string; enqueue?: typeof enqueueAuthEmail; purpose?: 'registration' | 'verify-email' };
function digest(secret: string, purpose: string, value: string) {
  return createHmac('sha256', secret).update(purpose).update('\0').update(value).digest();
}
export function createRegistrationService({ now, secret, enqueue = enqueueAuthEmail, purpose = 'registration' }: Options) {
  const emailKey = (email: string) => digest(secret(), `monetra-${purpose}-email`, email).toString('hex');
  const codeDigest = (key: string, code: string) => digest(secret(), `monetra-${purpose}-code-check`, `${key}:${code}`);
  async function consume(email: string, code: string, complete: (repository: RegistrationAttemptRepository) => Promise<boolean>): Promise<'completed' | 'invalid'> {
    const key = emailKey(email);
    return withRegistrationAttempt(key, async repository => {
      const attempt = await repository.lock();
      if (!attempt?.codeDigest || !attempt.expiresAt || attempt.expiresAt.getTime() <= now() || attempt.guesses >= 5) return 'invalid';
      const expected = Buffer.from(attempt.codeDigest, 'hex'); const actual = codeDigest(key, code);
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        await repository.update({ guesses: attempt.guesses + 1 }); return 'invalid';
      }
      const completed = await complete(repository);
      await repository.remove();
      return completed ? 'completed' : 'invalid';
    });
  }
  return {
    async requestCode(rawEmail: string): Promise<RegistrationCodeResult> {
      const parsed = registrationEmail.safeParse(rawEmail);
      if (!parsed.success) return { status: 'invalid' };
      const email = parsed.data; const key = emailKey(email);
      await pruneRegistrationAttempts(new Date(now()));
      return withRegistrationAttempt(key, async repository => {
        const time = now();
        await repository.initialize(new Date(time + COOLDOWN));
        const attempt = await repository.lock();
        if (!attempt) throw new Error('Email proof unavailable');
        const expiry = attempt.expiresAt?.getTime() || 0;
        if (time < expiry) return { status: 'code', expiresAt: expiry };
        const availableAt = expiry + COOLDOWN;
        if (attempt.sends >= 4 && time < availableAt) return { status: 'cooldown', availableAt };
        const code = String(randomInt(1_000_000)).padStart(6, '0');
        const deliveryId = randomUUID(); const expiresAt = new Date(time + LIFETIME);
        const existing = purpose === 'registration' && await repository.accountExists(email);
        const mail: AuthEmailJob = {
          kind: existing ? 'existing-account' : purpose === 'registration' ? 'registration' : 'email-verification',
          to: email, subject: existing ? 'Đăng nhập Monetra' : 'Mã xác thực Monetra',
          text: existing ? 'Email này đã có tài khoản Monetra. Vui lòng đăng nhập hoặc dùng Quên mật khẩu để lấy lại quyền truy cập.'
            : `Mã xác thực Monetra của bạn là ${code}. Mã có hiệu lực trong 5 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
          idempotencyKey: deliveryId, expiresAt, registrationEmailKey: key, registrationDeliveryId: deliveryId,
        };
        await repository.update({ deliveryId, codeDigest: codeDigest(key, code).toString('hex'), expiresAt,
          sends: (time >= availableAt ? 0 : attempt.sends) + 1, guesses: 0, retainUntil: new Date(time + LIFETIME + COOLDOWN),
          pendingId: null, reservedAt: null, retryAt: null, previousExpiresAt: null,
        });
        try {
          await enqueue(repository.database, mail);
        } catch (error) {
          console.warn('[auth-email-enqueue-failed]', { purpose });
          throw error;
        }
        return { status: 'code', expiresAt: expiresAt.getTime() };
      });
    },
    async complete(input: unknown): Promise<'completed' | 'invalid'> {
      const parsed = registrationInput.safeParse(input);
      if (!parsed.success || purpose !== 'registration') return 'invalid';
      const { email, name, password, code } = parsed.data;
      await screenNewPassword(password);
      return consume(email, code, async repository => {
        const context = await auth.$context;
        return repository.createAccount({ email, name, hashPassword: () => context.password.hash(password) });
      });
    },
    async completeVerification(input: unknown): Promise<'completed' | 'invalid'> {
      const parsed = z.object({ email: registrationEmail, code: z.string().regex(/^\d{6}$/) }).safeParse(input);
      if (!parsed.success || purpose !== 'verify-email') return 'invalid';
      return consume(parsed.data.email, parsed.data.code, repository => repository.verifyEmail(parsed.data.email));
    },
  };
}
const secret = () => {
  const value = process.env.BETTER_AUTH_SECRET;
  if (!value) throw new Error('Authentication unavailable');
  return value;
};
export const registration = createRegistrationService({ now: Date.now, secret });
export const emailVerification = createRegistrationService({ now: Date.now, secret, purpose: 'verify-email' });
