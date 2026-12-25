import { describe, expect, it, vi, beforeEach } from 'vitest';
vi.mock('@/features/notifications/delivery-repository', () => ({ materializePage: vi.fn(), claimDeliveries: vi.fn(), loadClaimMessage: vi.fn(), withClaimSubmission: vi.fn(), completeDelivery: vi.fn(), checkReceipts: vi.fn(), hasRemainingDeliveries: vi.fn(), cleanupExpiredNotifications: vi.fn() }));
vi.mock('@/features/notifications/providers/expo', () => ({ sendExpoPush: vi.fn() }));
vi.mock('@/features/notifications/providers/web-push', () => ({ sendWebPush: vi.fn() }));
import * as repo from '@/features/notifications/delivery-repository';
import { sendExpoPush } from '@/features/notifications/providers/expo';
import { runDailySummaryBatch } from '@/features/notifications/worker';
describe('daily worker orchestration', () => {
  beforeEach(() => { vi.resetAllMocks(); vi.mocked(repo.materializePage).mockResolvedValue({ discovered: 0, complete: true }); vi.mocked(repo.claimDeliveries).mockResolvedValue([]); vi.mocked(repo.hasRemainingDeliveries).mockResolvedValue(false); vi.mocked(repo.checkReceipts).mockResolvedValue(false); });
  it('discovers due users at any minute, independently of a global report day', async () => {
    const now = new Date('2026-12-11T01:00:00Z');
    await runDailySummaryBatch(now);
    expect(repo.materializePage).toHaveBeenCalledWith(now, 200, expect.any(Number));
  });
  it('does not submit a revoked claim and records ambiguous submissions without retrying', async () => {
    const claim = { id: 'a', userId: 'u', registrationId: 'r', registrationRevision: 1, attemptId: 'x' };
    vi.mocked(repo.claimDeliveries).mockResolvedValueOnce([claim, { ...claim, id: 'b' }]);
    vi.mocked(repo.withClaimSubmission).mockResolvedValueOnce(null).mockImplementationOnce(async (_claim, _now, send) => send({ registration: { platform: 'expo', os: 'ios', token: 'ExpoPushToken[abc]' }, message: { title: 'test', body: 'test', data: { kind: 'test' }, tag: 't', expiresAt: '2026-12-10T17:59:00Z' } }));
    vi.mocked(sendExpoPush).mockResolvedValue({ status: 'unknown' });
    const result = await runDailySummaryBatch(new Date('2026-12-10T16:59:00Z'));
    expect(result.attempted).toBe(1); expect(result.accepted).toBe(0);
    expect(vi.mocked(repo.completeDelivery).mock.calls.map(c => c[1].status).sort()).toEqual(['failed', 'unknown']);
  });
  it('polls receipts while discovering any newly due users', async () => {
    await runDailySummaryBatch(new Date('2026-12-10T18:05:00Z'));
    expect(repo.checkReceipts).toHaveBeenCalledOnce(); expect(repo.materializePage).toHaveBeenCalledOnce();
  });
  it('keeps untouched work pending when discovery consumes the work budget', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-10T16:59:00Z'));
    vi.mocked(repo.materializePage).mockImplementation(async () => { vi.advanceTimersByTime(15000); return { discovered: 200, complete: false }; });
    vi.mocked(repo.hasRemainingDeliveries).mockResolvedValue(true);
    expect((await runDailySummaryBatch()).remaining).toBe(true);
    expect(repo.claimDeliveries).not.toHaveBeenCalled(); expect(repo.checkReceipts).not.toHaveBeenCalled(); vi.useRealTimers();
  });
  it('reports a scheduled retry and calculates its backoff from provider completion', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-10T16:59:00Z'));
    vi.mocked(repo.claimDeliveries).mockResolvedValueOnce([{ id: 'a', userId: 'u', registrationId: 'r', registrationRevision: 1, attemptId: 'x' }]);
    vi.mocked(repo.withClaimSubmission).mockImplementationOnce(async () => { vi.advanceTimersByTime(5000); return { status: 'retryable', retryAfterSeconds: 120 }; });
    vi.mocked(repo.hasRemainingDeliveries).mockResolvedValue(true);
    expect((await runDailySummaryBatch()).remaining).toBe(true);
    expect(vi.mocked(repo.completeDelivery).mock.calls[0]?.[2].toISOString()).toBe('2026-12-10T16:59:05.000Z');
    vi.useRealTimers();
  });
  it('submits due notifications before receipt failures and leaves receipt work for another tick', async () => {
    const order: string[] = [];
    vi.mocked(repo.claimDeliveries).mockResolvedValueOnce([{ id: 'a', userId: 'u', registrationId: 'r', registrationRevision: 1, attemptId: 'x' }]);
    vi.mocked(repo.withClaimSubmission).mockImplementationOnce(async () => { order.push('send'); return { status: 'accepted' }; });
    vi.mocked(repo.checkReceipts).mockImplementationOnce(async () => { order.push('receipts'); throw new Error('Receipt database lock timeout'); });
    const result = await runDailySummaryBatch(new Date('2026-12-10T17:00:00Z'));
    expect(order).toEqual(['send', 'receipts']);
    expect(result.accepted).toBe(1); expect(result.remaining).toBe(true);
  });
});
