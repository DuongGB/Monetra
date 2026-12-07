'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { WalletDto } from './schema';
import * as service from './service';

function revalidateWalletPaths() {
  revalidatePath('/', 'layout');
}

export async function createWalletAction(input: unknown): Promise<ActionResult<WalletDto>> {
  try {
    const userId = await requireSessionUserId();
    const wallet = await service.createWallet(userId, input);
    revalidateWalletPaths();
    return ok(wallet);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateWalletAction(
  id: string,
  input: unknown,
): Promise<ActionResult<WalletDto>> {
  try {
    const userId = await requireSessionUserId();
    const wallet = await service.updateWallet(userId, id, input);
    revalidateWalletPaths();
    return ok(wallet);
  } catch (error) {
    return toActionError(error);
  }
}

export async function archiveWalletAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.archiveWallet(userId, id);
    revalidateWalletPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function unarchiveWalletAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.unarchiveWallet(userId, id);
    revalidateWalletPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteWalletAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteWallet(userId, id);
    revalidateWalletPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}
