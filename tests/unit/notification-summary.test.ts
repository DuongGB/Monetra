import { describe, expect, it } from 'vitest';
import { formatSummaryMessage, getSummaryReportPath, getSummaryWindow } from '@/features/notifications/summary';

describe('daily notification summary', () => {
  it('includes the complete Vietnam calendar day up to next midnight', () => {
    const w = getSummaryWindow('2026-12-10');
    expect(w.start.toISOString()).toBe('2026-12-09T17:00:00.000Z');
    expect(w.cutoff.toISOString()).toBe('2026-12-10T17:00:00.000Z');
    expect(w.previousStart.toISOString()).toBe('2026-12-08T17:00:00.000Z');
    expect(w.previousEnd.toISOString()).toBe('2026-12-09T17:00:00.000Z');
  });
  it('validates dates before constructing navigation', () => {
    expect(getSummaryReportPath('2026-12-10')).toBe('/reports?preset=custom&from=2026-12-10&to=2026-12-10');
    expect(() => getSummaryWindow('2026-02-30')).toThrow();
    expect(() => getSummaryReportPath('https://evil.test')).toThrow();
    expect(getSummaryWindow('2027-01-01').previousStart.toISOString()).toBe('2026-12-30T17:00:00.000Z');
  });
  const summary = { day: '2026-12-10', cutoff: '2026-12-10T17:00:00.000Z', today: { income: 500000, expense: 200000 }, yesterday: { income: 400000, expense: 250000 } };
  const expiresAt = new Date('2026-12-11T02:00:00Z');
  it('compares income and expense independently as amounts', () => {
    const message = formatSummaryMessage(summary, false, expiresAt);
    expect(message.body).toContain('tăng 100.000');
    expect(message.body).toContain('giảm 50.000');
    expect(message.data).toEqual({ kind: 'daily-summary', day: '2026-12-10' });
    expect(message.body).not.toContain('%');
    expect(message.title).toBe('Monetra · Tổng kết 10/12');
    expect(message.body).toContain('so với ngày trước đó');
    expect(message.expiresAt).toBe(expiresAt.toISOString());
  });
  it('suppresses all financial values when hidden and handles zero days', () => {
    expect(formatSummaryMessage(summary, true, expiresAt).body).toBe('Tổng kết thu chi ngày 10/12 đã sẵn sàng.');
    const zero = { income: 0, expense: 0 };
    expect(formatSummaryMessage({ ...summary, today: zero, yesterday: zero }, false, expiresAt).body.match(/không đổi/g)).toHaveLength(2);
  });
});
