'use server';
import { headers } from 'next/headers';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { requireSessionUserId } from '@/lib/session';
import { AppError, err, ok, toActionError } from '@/lib/result';
import { changePasswordSchema } from '@/features/settings/schema';
import { reauthenticateSensitiveAction } from './reauthentication';
import { withVerifiedSecurityMutation } from './security-context';
import { MAX_PASSWORD_INPUT_LENGTH } from '@/lib/password-policy';
import { APIError } from 'better-auth/api';

const proofSchema = z.object({ password: z.string().min(1).max(MAX_PASSWORD_INPUT_LENGTH), factor: z.object({ kind: z.enum(['totp', 'recovery']), code: z.string().min(1).max(64) }).optional() });
function failure(error: unknown) {
  if (error instanceof AppError || error instanceof z.ZodError) return toActionError(error);
  if (error instanceof APIError && ['PASSWORD_POLICY', 'PASSWORD_CHECK_UNAVAILABLE'].includes(error.body?.code || '')) return err(error.body?.code === 'PASSWORD_POLICY' ? 'VALIDATION' : 'INTERNAL', error.body?.message || 'Vui lòng thử lại.');
  return err('INTERNAL', 'Chưa thể cập nhật bảo mật. Vui lòng thử lại hoặc đăng nhập lại.');
}
export async function changePasswordSecureAction(input: unknown) {
  try {
    const parsed = changePasswordSchema.parse(input);
    const proof = proofSchema.parse({ ...(typeof input === 'object' && input ? input : {}), password: parsed.currentPassword });
    const userId = await requireSessionUserId(); const requestHeaders = await headers();
    await reauthenticateSensitiveAction({ ...proof, expectedUserId: userId, headers: requestHeaders });
    await withVerifiedSecurityMutation(userId, '/change-password', () => auth.api.changePassword({ headers: requestHeaders, body: { currentPassword: parsed.currentPassword, newPassword: parsed.newPassword, revokeOtherSessions: true } }));
    return ok(null);
  } catch (error) { return failure(error); }
}
export async function disableMfaSecureAction(input: unknown) {
  try {
    const proof = proofSchema.parse(input); const userId = await requireSessionUserId(); const requestHeaders = await headers();
    await reauthenticateSensitiveAction({ ...proof, expectedUserId: userId, headers: requestHeaders });
    await withVerifiedSecurityMutation(userId, '/two-factor/disable', () => auth.api.disableTwoFactor({ headers: requestHeaders, body: { password: proof.password } }));
    return ok(null);
  } catch (error) { return failure(error); }
}
export async function replaceRecoveryCodesSecureAction(input: unknown) {
  try {
    const proof = proofSchema.parse(input); const userId = await requireSessionUserId(); const requestHeaders = await headers();
    await reauthenticateSensitiveAction({ ...proof, expectedUserId: userId, headers: requestHeaders });
    const result = await withVerifiedSecurityMutation(userId, '/two-factor/generate-backup-codes', () => auth.api.generateBackupCodes({ headers: requestHeaders, body: { password: proof.password } }));
    return ok(result.backupCodes);
  } catch (error) { return failure(error); }
}
