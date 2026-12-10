'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { ListTransactionsQuery, ListTransactionsResult, TransactionDto } from './schema';
import * as service from './service';

const revisionSchema = z.int32().positive();
const requestKeySchema = z.uuid();

function revalidateAll() {
  revalidatePath('/', 'layout');
}

export async function createTransactionAction(
  input: unknown,
  requestKey: string,
): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.createTransactionOnce(userId, requestKeySchema.parse(requestKey), input);
    revalidateAll();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateTransactionAction(
  id: string,
  input: unknown,
  revision: number,
): Promise<ActionResult<TransactionDto>> {
  try {
    const userId = await requireSessionUserId();
    const tx = await service.updateTransaction(userId, id, input, revisionSchema.parse(revision));
    revalidateAll();
    return ok(tx);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteTransactionAction(
  id: string,
  revision: number,
): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteTransaction(userId, id, revisionSchema.parse(revision));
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
