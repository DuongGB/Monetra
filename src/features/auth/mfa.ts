import { timingSafeEqual } from 'node:crypto';
import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { twoFactor } from '@/db/schema';
import { AppError } from '@/lib/result';
import { matchTotpStep } from './totp';

export async function verifySensitiveFactor(input: {
  userId: string;
  code: string;
  kind: 'totp' | 'recovery';
}): Promise<void> {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new AppError('INTERNAL', 'Xác thực tạm thời không khả dụng.');
  const valid = await db.transaction(async (tx) => {
    const [factor] = await tx
      .select()
      .from(twoFactor)
      .where(eq(twoFactor.userId, input.userId))
      .for('update');
    if (!factor?.verified || (factor.lockedUntil && factor.lockedUntil.getTime() > Date.now()))
      return false;
    let accepted = false;
    const changes: Partial<typeof twoFactor.$inferInsert> = {};
    if (input.kind === 'recovery') {
      const codes: unknown = JSON.parse(
        await symmetricDecrypt({ key: secret, data: factor.backupCodes }),
      );
      if (!Array.isArray(codes) || codes.some((code) => typeof code !== 'string')) return false;
      const supplied = Buffer.from(input.code);
      const index = codes.findIndex((code) => {
        const expected = Buffer.from(code);
        return expected.length === supplied.length && timingSafeEqual(expected, supplied);
      });
      if (index >= 0) {
        codes.splice(index, 1);
        changes.backupCodes = await symmetricEncrypt({ key: secret, data: JSON.stringify(codes) });
        accepted = true;
      }
    } else {
      const key = await symmetricDecrypt({ key: secret, data: factor.secret });
      const step = matchTotpStep(key, input.code);
      if (step !== null && step > (factor.lastUsedStep ?? -1)) {
        changes.lastUsedStep = step;
        accepted = true;
      }
    }
    if (accepted) {
      changes.failedVerificationCount = 0;
      changes.lockedUntil = null;
    } else {
      const expiredLock = Boolean(
        factor.lockedUntil && factor.lockedUntil.getTime() <= Date.now(),
      );
      changes.failedVerificationCount = expiredLock
        ? 1
        : (factor.failedVerificationCount || 0) + 1;
      if (expiredLock) changes.lockedUntil = null;
      if (changes.failedVerificationCount >= 10)
        changes.lockedUntil = new Date(Date.now() + 900_000);
    }
    await tx.update(twoFactor).set(changes).where(eq(twoFactor.id, factor.id));
    return accepted;
  });
  if (!valid)
    throw new AppError(
      'UNAUTHORIZED',
      'Mã xác thực không hợp lệ, đã được dùng hoặc tạm thời bị khóa.',
    );
}
