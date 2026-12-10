import { describe, expect, it, vi, beforeEach } from 'vitest';
vi.mock('@/features/notifications/delivery-repository', () => ({ materializePage: vi.fn(), claimDeliveries: vi.fn(), loadClaimMessage: vi.fn(), withClaimSubmission: vi.fn(), completeDelivery: vi.fn(), checkReceipts: vi.fn(), hasRemainingDeliveries: vi.fn() }));
vi.mock('@/features/notifications/providers/expo', () => ({ sendExpoPush: vi.fn() }));
vi.mock('@/features/notifications/providers/web-push', () => ({ sendWebPush: vi.fn() }));
import * as repo from '@/features/notifications/delivery-repository';
import { sendExpoPush } from '@/features/notifications/providers/expo';
import { runDailySummaryBatch } from '@/features/notifications/worker';
describe('daily worker orchestration', () => {
  beforeEach(() => { vi.resetAllMocks(); vi.mocked(repo.materializePage).mockResolvedValue({ discovered: 0, complete: true }); vi.mocked(repo.claimDeliveries).mockResolvedValue([]); vi.mocked(repo.hasRemainingDeliveries).mockResolvedValue(false); vi.mocked(repo.checkReceipts).mockResolvedValue(false); });
  it('uses prior summary date after local midnight and does no work after expiry', async () => {
    expect((await runDailySummaryBatch(new Date('2026-12-10T17:30:00Z'))).day).toBe('2026-12-10');
    const before = vi.mocked(repo.materializePage).mock.calls.length;
    expect((await runDailySummaryBatch(new Date('2026-12-10T17:59:00Z'))).day).toBeNull();
    expect(vi.mocked(repo.materializePage).mock.calls.length).toBe(before);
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
  it('polls receipts outside the send window', async () => {
    await runDailySummaryBatch(new Date('2026-12-10T18:05:00Z'));
    expect(repo.checkReceipts).toHaveBeenCalledOnce(); expect(repo.materializePage).not.toHaveBeenCalled();
  });
  it('keeps untouched work pending when discovery consumes the work budget', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-10T16:59:00Z'));
    vi.mocked(repo.materializePage).mockImplementation(async () => { vi.advanceTimersByTime(31000); return { discovered: 200, complete: false }; });
    vi.mocked(repo.hasRemainingDeliveries).mockResolvedValue(true);
    expect((await runDailySummaryBatch()).remaining).toBe(true);
    expect(repo.claimDeliveries).not.toHaveBeenCalled(); vi.useRealTimers();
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
});
