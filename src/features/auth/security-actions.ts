'use server';
import { headers } from 'next/headers';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { requireSessionUserId } from '@/lib/session';
import { AppError, err, ok, toActionError } from '@/lib/result';
import { changePasswordSchema } from '@/features/settings/schema';
import { screenNewPassword } from './password-screening';
import { reauthenticateSensitiveAction } from './reauthentication';
import { withVerifiedSecurityMutation } from './security-context';
import { MAX_PASSWORD_INPUT_LENGTH } from '@/lib/password-policy';
import { APIError } from 'better-auth/api';

const proofSchema = z.object({
  password: z.string().min(1).max(MAX_PASSWORD_INPUT_LENGTH),
  factor: z
    .object({ kind: z.enum(['totp', 'recovery']), code: z.string().min(1).max(64) })
    .optional(),
});

async function withFreshProof<T>(
  input: unknown,
  operation: string,
  mutate: (requestHeaders: Headers, proof: z.infer<typeof proofSchema>) => Promise<T>,
): Promise<T> {
  const proof = proofSchema.parse(input);
  const userId = await requireSessionUserId();
  const requestHeaders = await headers();
  await reauthenticateSensitiveAction({
    ...proof,
    expectedUserId: userId,
    headers: requestHeaders,
  });
  return withVerifiedSecurityMutation(userId, operation, () => mutate(requestHeaders, proof));
}

function failure(error: unknown) {
  if (error instanceof AppError || error instanceof z.ZodError) return toActionError(error);
  if (
    error instanceof APIError &&
    ['PASSWORD_POLICY', 'PASSWORD_CHECK_UNAVAILABLE'].includes(error.body?.code || '')
  )
    return err(
      error.body?.code === 'PASSWORD_POLICY' ? 'VALIDATION' : 'INTERNAL',
      error.body?.message || 'Vui lòng thử lại.',
    );
  return err('INTERNAL', 'Chưa thể cập nhật bảo mật. Vui lòng thử lại hoặc đăng nhập lại.');
}
export async function changePasswordSecureAction(input: unknown) {
  try {
    await requireSessionUserId();
    const parsed = changePasswordSchema.parse(input);
    // Screen the candidate password before consuming a single-use recovery code.
    await screenNewPassword(parsed.newPassword);
    const proof = {
      ...(typeof input === 'object' && input ? input : {}),
      password: parsed.currentPassword,
    };
    await withFreshProof(proof, '/change-password', (requestHeaders) =>
      auth.api.changePassword({
        headers: requestHeaders,
        body: {
          currentPassword: parsed.currentPassword,
          newPassword: parsed.newPassword,
          revokeOtherSessions: true,
        },
      }),
    );
    return ok(null);
  } catch (error) {
    return failure(error);
  }
}
export async function disableMfaSecureAction(input: unknown) {
  try {
    await withFreshProof(input, '/two-factor/disable', (requestHeaders, proof) =>
      auth.api.disableTwoFactor({
        headers: requestHeaders,
        body: { password: proof.password },
      }),
    );
    return ok(null);
  } catch (error) {
    return failure(error);
  }
}
export async function replaceRecoveryCodesSecureAction(input: unknown) {
  try {
    const result = await withFreshProof(
      input,
      '/two-factor/generate-backup-codes',
      (requestHeaders, proof) =>
        auth.api.generateBackupCodes({
          headers: requestHeaders,
          body: { password: proof.password },
        }),
    );
    return ok(result.backupCodes);
  } catch (error) {
    return failure(error);
  }
}
