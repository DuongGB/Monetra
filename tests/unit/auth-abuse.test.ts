import { afterEach, describe, expect, it, vi } from 'vitest';
import { reserveAuthAttempt } from '@/features/auth/abuse';
const { reserve } = vi.hoisted(() => ({ reserve: vi.fn<(key: string, max: number, ms: number) => Promise<number | null>>(async () => null) }));
vi.mock('@/lib/request-quota', () => ({ reserveRequestQuota: reserve }));
afterEach(() => { vi.unstubAllEnvs(); reserve.mockClear(); reserve.mockResolvedValue(null); });
describe('auth abuse policy', () => {
  it('uses the same private target key for normalized email spellings', async () => {
    vi.stubEnv('BETTER_AUTH_SECRET', 'quota-secret');
    await reserveAuthAttempt({ action: 'login', headers: new Headers(), email: ' A@EXAMPLE.COM ' });
    const first = reserve.mock.calls.map((call) => [...call]);
    reserve.mockClear();
    await reserveAuthAttempt({ action: 'login', headers: new Headers(), email: 'a@example.com' });
    expect(reserve.mock.calls).toEqual(first);
    expect(JSON.stringify(first)).not.toContain('example.com');
  });
  it('returns a bounded retry delay when a quota is exhausted', async () => {
    vi.stubEnv('BETTER_AUTH_SECRET', 'quota-secret'); reserve.mockResolvedValue(42);
    await expect(reserveAuthAttempt({ action: 'login', headers: new Headers(), email: 'a@example.com' })).rejects.toMatchObject({ retryAfter: 42 });
    expect(reserve.mock.calls).toHaveLength(1);
  });
});
