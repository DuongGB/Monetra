import { z } from 'zod';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@/lib/password-policy';

export const registrationEmail = z.string().trim().max(254).toLowerCase().pipe(z.email());

export const registrationInput = z.object({
  email: registrationEmail,
  name: z.string().trim().min(1).max(100),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
  code: z.string().regex(/^\d{6}$/),
});

export const registrationRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('send'), email: registrationEmail }),
  registrationInput.extend({ action: z.literal('complete') }),
]);

export type RegistrationCodeResult =
  | { status: 'code'; expiresAt: number }
  | { status: 'cooldown'; availableAt: number }
  | { status: 'unavailable'; retryAt?: number }
  | { status: 'existing' }
  | { status: 'invalid' };

export type RegistrationRequest = z.input<typeof registrationRequest>;

export type RegistrationReply =
  | RegistrationCodeResult
  | { status: 'completed' }
  | { status: 'limited'; retryAt: number };
