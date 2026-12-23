import { randomUUID } from 'node:crypto';
import { and, eq, gt, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { authEmail, registrationAttempt } from '@/db/schema';
import { decryptAuthEmail } from './email-crypto';
import type { AuthEmailJob } from './email-outbox';
import { sendGmail } from './gmail-mail';

export async function drainAuthEmails(now = new Date()) {
  const result = { accepted: 0, retried: 0, failed: 0, expired: 0 };
  const jobs = await db.transaction(async tx => {
    const rows = await tx.select().from(authEmail).where(and(eq(authEmail.status, 'queued'),
      or(lte(authEmail.expiresAt, now), lte(authEmail.availableAt, now)),
      or(isNull(authEmail.leaseUntil), lte(authEmail.leaseUntil, now)),
    )).orderBy(authEmail.availableAt).limit(10).for('update', { skipLocked: true });
    const claimed = [];
    for (const row of rows) {
      const token = randomUUID();
      await tx.update(authEmail).set({ leaseToken: token, leaseUntil: new Date(now.getTime() + 60_000) }).where(eq(authEmail.id, row.id));
      claimed.push({ ...row, leaseToken: token });
    }
    return claimed;
  });
  for (const job of jobs) {
    if (job.attempts >= 5) {
      const exhausted = await db.update(authEmail).set({ status: 'failed', payload: null, leaseToken: null, leaseUntil: null })
        .where(and(eq(authEmail.id, job.id), eq(authEmail.leaseToken, job.leaseToken))).returning({ id: authEmail.id });
      if (exhausted.length) result.failed++;
      continue;
    }
    // A batch can wait behind a slow SMTP attempt. Renew only a still-owned,
    // unexpired lease before sending; a reclaimed worker must not send again.
    const owned = await db.update(authEmail).set({ leaseUntil: new Date(Date.now() + 60_000), attempts: sql`${authEmail.attempts} + 1` }).where(and(
      eq(authEmail.id, job.id), eq(authEmail.leaseToken, job.leaseToken), gt(authEmail.leaseUntil, new Date()),
    )).returning({ id: authEmail.id });
    if (!owned.length) continue;
    const attempts = job.attempts + 1;
    let status = 'expired'; let retry = false;
    if (job.expiresAt > new Date() && job.expiresAt > now && job.payload) {
      let mail: AuthEmailJob | null = null;
      try {
        mail = JSON.parse(decryptAuthEmail(job.payload, job.id)) as AuthEmailJob;
      } catch {
        status = 'failed';
        retry = false;
        console.warn('[auth-email-permanent-failure]', { reason: 'decrypt_failed' });
      }
      if (mail) {
        try {
          let current = true;
          if (mail.registrationEmailKey) {
            const [attempt] = await db.select().from(registrationAttempt).where(eq(registrationAttempt.emailKey, mail.registrationEmailKey));
            current = Boolean(attempt && attempt.deliveryId === mail.registrationDeliveryId && attempt.expiresAt && attempt.expiresAt > new Date());
          }
          if (current) {
            const outcome = await sendGmail({ to: mail.to, subject: mail.subject, text: mail.text, messageId: `<monetra-auth-${job.id}@smtp.gmail.com>` });
            status = outcome === 'accepted' ? 'sent' : outcome === 'rejected' ? 'failed' : 'queued';
            retry = status === 'queued' && attempts < 5;
            if (!retry && status === 'queued') status = 'failed';
            if (status === 'failed') {
              console.warn('[auth-email-permanent-failure]', {
                reason: outcome === 'rejected' ? 'smtp_rejected' : 'attempts_exhausted',
              });
            }
          }
        } catch {
          status = attempts < 5 ? 'queued' : 'failed';
          retry = status === 'queued';
          if (status === 'failed') {
            console.warn('[auth-email-permanent-failure]', { reason: 'attempts_exhausted' });
          }
        }
      }
    }
    const nextAttempt = new Date(Date.now() + [15_000, 30_000, 60_000, 120_000][Math.min(attempts - 1, 3)]!);
    if (retry && nextAttempt >= job.expiresAt) { retry = false; status = 'expired'; }
    const updated = await db.update(authEmail).set({ status, attempts, availableAt: nextAttempt,
      payload: retry ? job.payload : null, leaseToken: null, leaseUntil: null,
    }).where(and(eq(authEmail.id, job.id), eq(authEmail.leaseToken, job.leaseToken))).returning({ id: authEmail.id });
    if (updated.length) {
      if (status === 'sent') result.accepted++; else if (status === 'expired') result.expired++; else if (retry) result.retried++; else result.failed++;
    }
  }
  await db.execute(sql`delete from ${authEmail} where id in (select id from ${authEmail} where status <> 'queued' and created_at < now() - interval '7 days' limit 100)`);
  const [backlog] = await db.select({ age: sql<number>`coalesce(greatest(0, extract(epoch from (now() - min(${authEmail.availableAt})))), 0)`.mapWith(Number) }).from(authEmail).where(and(eq(authEmail.status, 'queued'), lte(authEmail.availableAt, new Date()), or(isNull(authEmail.leaseUntil), lte(authEmail.leaseUntil, new Date()))));
  const metrics = { ...result, oldestQueuedAgeSeconds: Math.floor(backlog?.age || 0) };
  console.info('[auth-email-drain]', metrics);
  return metrics;
}
