import { describe, expect, it } from 'vitest';
import { formatSummaryMessage, getDueSummaryDay, getSummaryReportPath, getSummaryWindow } from '@/features/notifications/summary';

describe('daily notification summary', () => {
  it('uses Vietnam midnight and a fixed 23:59 cutoff', () => {
    const w = getSummaryWindow('2026-12-10');
    expect(w.start.toISOString()).toBe('2026-12-09T17:00:00.000Z');
    expect(w.cutoff.toISOString()).toBe('2026-12-10T16:59:00.000Z');
    expect(w.previousStart.toISOString()).toBe('2026-12-08T17:00:00.000Z');
    expect(w.previousEnd.toISOString()).toBe('2026-12-09T17:00:00.000Z');
    expect(w.expiresAt.toISOString()).toBe('2026-12-10T17:59:00.000Z');
  });
  it.each([
    ['2026-12-10T16:58:59Z', null], ['2026-12-10T16:59:00Z', '2026-12-10'],
    ['2026-12-10T17:30:00Z', '2026-12-10'], ['2026-12-10T17:59:00Z', null],
    ['2027-01-01T17:01:00Z', '2027-01-01'],
  ])('retains due date at %s', (now, day) => expect(getDueSummaryDay(new Date(now))).toBe(day));
  it('validates dates before constructing navigation', () => {
    expect(getSummaryReportPath('2026-12-10')).toBe('/reports?preset=custom&from=2026-12-10&to=2026-12-10');
    expect(() => getSummaryWindow('2026-02-30')).toThrow();
    expect(() => getSummaryReportPath('https://evil.test')).toThrow();
    expect(getSummaryWindow('2027-01-01').previousStart.toISOString()).toBe('2026-12-30T17:00:00.000Z');
  });
  const summary = { day: '2026-12-10', cutoff: '2026-12-10T16:59:00.000Z', today: { income: 500000, expense: 200000 }, yesterday: { income: 400000, expense: 250000 } };
  it('compares income and expense independently as amounts', () => {
    const message = formatSummaryMessage(summary, false);
    expect(message.body).toContain('tăng 100.000');
    expect(message.body).toContain('giảm 50.000');
    expect(message.data).toEqual({ kind: 'daily-summary', day: '2026-12-10' });
    expect(message.body).not.toContain('%');
  });
  it('suppresses all financial values when hidden and handles zero days', () => {
    expect(formatSummaryMessage(summary, true).body).toBe('Tổng kết thu chi hôm nay đã sẵn sàng.');
    const zero = { income: 0, expense: 0 };
    expect(formatSummaryMessage({ ...summary, today: zero, yesterday: zero }, false).body.match(/không đổi/g)).toHaveLength(2);
  });
});
