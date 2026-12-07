'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { ListTransactionsQuery, ListTransactionsResult, TransactionDto } from './schema';
import * as service from './service';

function revalidateAll() {
  revalidatePath('/');
  revalidatePath('/transactions');
  revalidatePath('/wallets');
  revalidatePath('/reports');
}

export async function createTransactionAction(
  input: unknown,
): Promise<ActionResult<TransactionDto>> {
  try {
    const userId = await requireSessionUserId();
    const tx = await service.createTransaction(userId, input);
    revalidateAll();
    return ok(tx);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateTransactionAction(
  id: string,
  input: unknown,
): Promise<ActionResult<TransactionDto>> {
  try {
    const userId = await requireSessionUserId();
    const tx = await service.updateTransaction(userId, id, input);
    revalidateAll();
    return ok(tx);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteTransactionAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteTransaction(userId, id);
    revalidateAll();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function loadMoreTransactionsAction(
  query: ListTransactionsQuery,
): Promise<ActionResult<ListTransactionsResult>> {
  try {
    const userId = await requireSessionUserId();
    const result = await service.listTransactions(userId, query);
    return ok(result);
  } catch (error) {
    return toActionError(error);
  }
}
