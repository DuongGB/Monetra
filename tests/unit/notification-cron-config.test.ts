import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/notifications/worker', () => ({
  runDailySummaryBatch: vi.fn(),
}));

import { runDailySummaryBatch } from '@/features/notifications/worker';
import { GET, POST } from '@/app/api/cron/daily-summary/route';

describe('vercel schedules & daily-summary cron route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('CRON_SECRET', 'test-cron-secret-value-123456');
    vi.mocked(runDailySummaryBatch).mockResolvedValue({
      discovered: 0,
      attempted: 0,
      accepted: 0,
      remaining: false,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('declares a Hobby-compatible 15-minute schedule in vercel.json without custom jitter', () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
      schedules?: Record<string, { schedule?: string; path?: string; requestMethod?: string; jitter?: unknown }>;
    };
    const job = config.schedules?.['daily-summary'];
    expect(job).toEqual({
      schedule: '*/15 * * * *',
      path: '/api/cron/daily-summary',
      requestMethod: 'GET',
    });
    expect(job?.jitter).toBeUndefined();
  });

  it('rejects unauthorized GET and POST requests with 401', async () => {
    const unauthGet = await GET(new Request('https://monetra.test/api/cron/daily-summary'));
    const unauthPost = await POST(new Request('https://monetra.test/api/cron/daily-summary', { method: 'POST' }));
    expect(unauthGet.status).toBe(401);
    expect(unauthPost.status).toBe(401);
    expect(runDailySummaryBatch).not.toHaveBeenCalled();
  });

  it('runs the daily summary batch for authorized GET and POST requests', async () => {
    const headers = { authorization: 'Bearer test-cron-secret-value-123456' };
    const getRes = await GET(new Request('https://monetra.test/api/cron/daily-summary', { headers }));
    const postRes = await POST(new Request('https://monetra.test/api/cron/daily-summary', { method: 'POST', headers }));
    expect(getRes.status).toBe(200);
    expect(postRes.status).toBe(200);
    expect(runDailySummaryBatch).toHaveBeenCalledTimes(2);
  });
});
