import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { auth } from '@/lib/auth';
import {
  type DeliveryResult,
  type RegistrationDelivery,
  sendRegistrationEmail,
} from './registration-mail';
import {
  type Attempt,
  type RegistrationAttemptRepository,
  pruneRegistrationAttempts,
  withRegistrationAttempt,
} from './registration-repository';
import {
  type RegistrationCodeResult,
  registrationEmail,
  registrationInput,
} from './registration-schema';

const CODE_LIFETIME = 5 * 60_000;
const COOLDOWN = 2 * 60 * 60_000;
const DELIVERY_LEASE = 45_000;
const MAX_SENDS = 4;
const MAX_GUESSES = 5;

type Reservation = RegistrationCodeResult | { status: 'send'; id: string };

function keyedDigest(secret: string, purpose: string, value: string) {
  return createHmac('sha256', secret).update(purpose).update('\0').update(value).digest();
}

function codeFor(secret: string, id: string) {
  const number = keyedDigest(secret, 'monetra-registration-code', id).readUIntBE(0, 6);
  return String(number % 1_000_000).padStart(6, '0');
}

function digestCode(secret: string, emailKey: string, code: string) {
  return keyedDigest(secret, 'monetra-registration-code-check', `${emailKey}:${code}`);
}

function deliveryToken(secret: string, id: string) {
  return keyedDigest(secret, 'monetra-registration-delivery', id).toString('hex');
}

function deliveryPeriod(start: number) {
  const expiresAt = start + CODE_LIFETIME;
  return { expiresAt: new Date(expiresAt), retainUntil: new Date(expiresAt + COOLDOWN) };
}

const clearedReservation = { pendingId: null, reservedAt: null, retryAt: null };

function acceptedDelivery(attempt: Attempt, id: string, secret: string, acceptedAt: number) {
  return {
    deliveryId: deliveryToken(secret, id),
    codeDigest: digestCode(secret, attempt.emailKey, codeFor(secret, id)).toString('hex'),
    ...deliveryPeriod(acceptedAt),
    sends: attempt.sends + 1,
    guesses: 0,
    ...clearedReservation,
    previousExpiresAt: null,
  };
}

async function resolveExpiredDelivery(
  repository: RegistrationAttemptRepository,
  attempt: Attempt,
  secret: string,
  now: number,
): Promise<Attempt> {
  const { pendingId, reservedAt, retryAt } = attempt;
  if (!pendingId || !reservedAt || !retryAt) return attempt;
  if (now < retryAt.getTime()) return attempt;

  // The provider may have accepted the message even though we lost its response.
  const resolved = {
    ...acceptedDelivery(attempt, pendingId, secret, reservedAt.getTime()),
    previousExpiresAt: attempt.expiresAt,
  };
  await repository.update(resolved);
  return { ...attempt, ...resolved };
}

async function rejectDelivery(
  repository: RegistrationAttemptRepository,
  sends: number,
  expiresAt: Date | null,
) {
  if (sends === 0 || !expiresAt) {
    await repository.remove();
    return;
  }

  await repository.update({
    ...clearedReservation,
    deliveryId: null,
    codeDigest: null,
    previousExpiresAt: null,
    sends,
    expiresAt,
    retainUntil: new Date(expiresAt.getTime() + COOLDOWN),
  });
}

async function reserveDelivery(
  email: string,
  emailKey: string,
  secret: string,
  now: () => number,
): Promise<Reservation> {
  // Bounded cleanup skips rows being changed by other requests.
  await pruneRegistrationAttempts(new Date(now()));

  return withRegistrationAttempt(emailKey, async (repository) => {
    await repository.initialize(new Date(now() + COOLDOWN));
    const stored = await repository.lock();
    if (!stored) throw new Error('Registration reservation disappeared');
    if (await repository.accountExists(email)) {
      await repository.remove();
      return { status: 'existing' };
    }

    const time = now();
    const leaseUntil = time + DELIVERY_LEASE;
    const attempt = await resolveExpiredDelivery(repository, stored, secret, time);
    const { expiresAt, pendingId, retryAt } = attempt;

    if (pendingId && retryAt) return { status: 'unavailable', retryAt: retryAt.getTime() };

    const expiry = expiresAt?.getTime() ?? 0;
    if (time < expiry) return { status: 'code', expiresAt: expiry };
    const availableAt = expiry + COOLDOWN;
    if (attempt.sends >= MAX_SENDS && time < availableAt)
      return { status: 'cooldown', availableAt };

    const id = randomUUID();

    await repository.update({
      sends: time >= availableAt ? 0 : attempt.sends,
      pendingId: id,
      reservedAt: new Date(time),
      retryAt: new Date(leaseUntil),
      retainUntil: new Date(time + DELIVERY_LEASE + CODE_LIFETIME + COOLDOWN),
    });
    return { status: 'send', id };
  });
}

export function createRegistrationService({
  now,
  secret,
  send,
}: {
  now: () => number;
  secret: () => string;
  send: (delivery: RegistrationDelivery) => Promise<DeliveryResult>;
}) {
  return {
    async requestCode(rawEmail: string): Promise<RegistrationCodeResult> {
      const parsed = registrationEmail.safeParse(rawEmail);
      if (!parsed.success) return { status: 'invalid' };
      const email = parsed.data;
      const key = secret();
      const emailKey = keyedDigest(key, 'monetra-registration-email', email).toString('hex');
      const reservation = await reserveDelivery(email, emailKey, key, now);
      if (reservation.status !== 'send') return reservation;

      const { id } = reservation;
      const delivery = await send({ email, code: codeFor(key, id), id });
      const acknowledgedAt = now();
      return withRegistrationAttempt<RegistrationCodeResult>(emailKey, async (repository) => {
        const attempt = await repository.lock();
        if (!attempt) return { status: 'unavailable' };
        if (
          !attempt.pendingId &&
          attempt.deliveryId === deliveryToken(key, id) &&
          attempt.expiresAt
        ) {
          // Another request treated the expired lease as uncertain before SMTP responded.
          if (delivery === 'accepted') {
            const period = deliveryPeriod(acknowledgedAt);
            await repository.update({ ...period, previousExpiresAt: null });
            return { status: 'code', expiresAt: period.expiresAt.getTime() };
          }
          if (delivery === 'rejected') {
            await rejectDelivery(repository, attempt.sends - 1, attempt.previousExpiresAt);
            return { status: 'unavailable' };
          }
          return { status: 'code', expiresAt: attempt.expiresAt.getTime() };
        }
        if (attempt.pendingId !== id || !attempt.reservedAt) return { status: 'unavailable' };

        if (delivery === 'rejected') {
          await rejectDelivery(repository, attempt.sends, attempt.expiresAt);
          return { status: 'unavailable' };
        }

        // Gmail may have accepted the message before the connection timed out.
        const acceptedAt = delivery === 'unknown' ? attempt.reservedAt.getTime() : acknowledgedAt;
        const accepted = acceptedDelivery(attempt, id, key, acceptedAt);
        await repository.update(accepted);
        return { status: 'code', expiresAt: accepted.expiresAt.getTime() };
      });
    },

    async complete(input: unknown): Promise<'completed' | 'invalid' | 'existing'> {
      const parsed = registrationInput.safeParse(input);
      if (!parsed.success) return 'invalid';
      const { email, name, password, code } = parsed.data;
      const key = secret();
      const emailKey = keyedDigest(key, 'monetra-registration-email', email).toString('hex');

      return withRegistrationAttempt(emailKey, async (repository) => {
        const stored = await repository.lock();
        if (!stored) return 'invalid';
        const time = now();
        const attempt = await resolveExpiredDelivery(repository, stored, key, time);
        if (
          !attempt.deliveryId ||
          !attempt.expiresAt ||
          time >= attempt.expiresAt.getTime() ||
          attempt.guesses >= MAX_GUESSES
        )
          return 'invalid';

        // Codes sent before the digest migration remain usable until their original expiry.
        const expected = attempt.codeDigest
          ? Buffer.from(attempt.codeDigest, 'hex')
          : digestCode(key, emailKey, codeFor(key, attempt.deliveryId));
        if (!timingSafeEqual(digestCode(key, emailKey, code), expected)) {
          await repository.update({ guesses: attempt.guesses + 1 });
          return 'invalid';
        }

        const context = await auth.$context;
        const created = await repository.createAccount({
          email,
          name,
          hashPassword: () => context.password.hash(password),
        });
        await repository.remove();
        return created ? 'completed' : 'existing';
      });
    },
  };
}

export const registration = createRegistrationService({
  now: Date.now,
  secret: () => {
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!secret) throw new Error('Registration requires BETTER_AUTH_SECRET');
    return secret;
  },
  send: sendRegistrationEmail,
});
