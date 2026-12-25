import { describe, expect, it } from 'vitest';
import { getRetentionCutoff, NOTIFICATION_RETENTION_DAYS } from '@/features/notifications/schedule';

describe('notification retention cleanup', () => {
  it('uses a 30-day retention window', () => {
    expect(NOTIFICATION_RETENTION_DAYS).toBe(30);
  });

  it('computes the exact 30-day cutoff timestamp', () => {
    const now = new Date('2026-12-25T01:00:00.000Z');
    expect(getRetentionCutoff(now).toISOString()).toBe('2026-11-25T01:00:00.000Z');
  });

  it('rejects invalid dates', () => {
    expect(() => getRetentionCutoff(new Date('invalid'))).toThrow();
  });
});
