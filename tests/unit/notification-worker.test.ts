import { describe, expect, it, vi, beforeEach } from 'vitest';
vi.mock('@/features/notifications/delivery-repository', () => ({ materializePage: vi.fn(), claimDeliveries: vi.fn(), loadClaimMessage: vi.fn(), completeDelivery: vi.fn(), checkReceipts: vi.fn() }));
vi.mock('@/features/notifications/providers/expo', () => ({ sendExpoPush: vi.fn() }));
vi.mock('@/features/notifications/providers/web-push', () => ({ sendWebPush: vi.fn() }));
import * as repo from '@/features/notifications/delivery-repository';
import { sendExpoPush } from '@/features/notifications/providers/expo';
import { runDailySummaryBatch } from '@/features/notifications/worker';
describe('daily worker orchestration', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.mocked(repo.materializePage).mockResolvedValue({ discovered: 0, complete: true }); vi.mocked(repo.claimDeliveries).mockResolvedValue([]); });
  it('uses prior summary date after local midnight and does no work after expiry', async () => {
    expect((await runDailySummaryBatch(new Date('2026-12-10T17:30:00Z'))).day).toBe('2026-12-10');
    const before = vi.mocked(repo.materializePage).mock.calls.length;
    expect((await runDailySummaryBatch(new Date('2026-12-10T17:59:00Z'))).day).toBeNull();
    expect(vi.mocked(repo.materializePage).mock.calls.length).toBe(before);
  });
  it('does not submit a revoked claim and records ambiguous submissions without retrying', async () => {
    const claim = { id: 'a', userId: 'u', registrationId: 'r', registrationRevision: 1, attemptId: 'x' };
    vi.mocked(repo.claimDeliveries).mockResolvedValue([claim, { ...claim, id: 'b' }]);
    vi.mocked(repo.loadClaimMessage).mockResolvedValueOnce(null).mockResolvedValueOnce({ registration: { platform: 'expo', os: 'ios', token: 'ExpoPushToken[abc]' }, message: { title: 'test', body: 'test', data: { kind: 'test' }, tag: 't', expiresAt: '2026-12-10T17:59:00Z' } });
    vi.mocked(sendExpoPush).mockResolvedValue({ status: 'unknown' });
    const result = await runDailySummaryBatch(new Date('2026-12-10T16:59:00Z'));
    expect(result.attempted).toBe(1); expect(result.accepted).toBe(0);
    expect(vi.mocked(repo.completeDelivery).mock.calls.map(c => c[1].status)).toEqual(['failed', 'unknown']);
  });
});
