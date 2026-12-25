import { createHmac, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { authEmail } from '@/db/schema';
import { encryptAuthEmail } from './email-crypto';

export interface AuthEmailJob {
  kind: 'registration' | 'existing-account' | 'email-verification' | 'password-reset';
  to: string; subject: string; text: string; idempotencyKey: string; expiresAt: Date;
  registrationEmailKey?: string; registrationDeliveryId?: string;
}
export async function enqueueAuthEmail(tx: Pick<Db, 'insert' | 'select'>, input: AuthEmailJob): Promise<string> {
  if (process.env.NODE_ENV === 'production' && process.env.AUTH_EMAIL_OUTBOX_ENABLED !== 'true') throw new Error('Auth email delivery is not enabled');
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('Authentication is unavailable');
  const id = randomUUID();
  const key = createHmac('sha256', secret).update('auth-mail-id\0').update(input.idempotencyKey).digest('hex');
  const [created] = await tx.insert(authEmail).values({ id, idempotencyKey: key, expiresAt: input.expiresAt, availableAt: new Date(),
    payload: encryptAuthEmail(JSON.stringify(input), id),
  }).onConflictDoNothing().returning({ id: authEmail.id });
  if (created) {
    console.info('[auth-email-enqueued]', { kind: input.kind });
    return created.id;
  }
  const [existing] = await tx.select({ id: authEmail.id }).from(authEmail).where(eq(authEmail.idempotencyKey, key));
  if (!existing) throw new Error('Auth email reservation unavailable');
  return existing.id;
}
