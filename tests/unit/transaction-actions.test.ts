import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from '@/features/transactions/actions';
import * as service from '@/features/transactions/service';
import { AppError } from '@/lib/result';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/session', () => ({ requireSessionUserId: async () => 'user-1' }));
vi.mock('@/features/transactions/service', () => ({
  createTransactionOnce: vi.fn(),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
}));

describe('transaction server actions', () => {
  beforeEach(() => vi.resetAllMocks());

  it('routes repeated creates through the existing idempotent service with the same key', async () => {
    const key = '0138f240-db29-4ac1-afe8-ffe3fb14764a';
    const input = { amount: 50000 };
    const create = vi.mocked(service.createTransactionOnce);
    create.mockResolvedValueOnce({ id: 'tx-1', created: true });
    create.mockResolvedValueOnce({ id: 'tx-1', created: false });

    await expect(createTransactionAction(input, key)).resolves.toEqual({ ok: true, data: null });
    await expect(createTransactionAction(input, key)).resolves.toEqual({ ok: true, data: null });
    expect(create.mock.calls).toEqual([
      ['user-1', key, input],
      ['user-1', key, input],
    ]);
  });

  it('returns a conflict when the reviewed revision is stale', async () => {
    const conflict = new AppError('CONFLICT', 'Transaction changed');
    vi.mocked(service.updateTransaction).mockRejectedValue(conflict);
    vi.mocked(service.deleteTransaction).mockRejectedValue(conflict);
    const input = { amount: 60000 };
    const result = { ok: false, error: { code: 'CONFLICT' } };

    await expect(updateTransactionAction('tx-1', input, 2)).resolves.toMatchObject(result);
    await expect(deleteTransactionAction('tx-1', 2)).resolves.toMatchObject(result);
    expect(service.updateTransaction).toHaveBeenCalledWith('user-1', 'tx-1', input, 2);
    expect(service.deleteTransaction).toHaveBeenCalledWith('user-1', 'tx-1', 2);
  });
});
