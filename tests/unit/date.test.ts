import { describe, expect, it } from 'vitest';
import { formatDateVi, getPeriodRange } from '@/lib/date';

describe('getPeriodRange (Asia/Ho_Chi_Minh)', () => {
  it('keeps 23:30+07:00 on Mar 31 inside March and 00:30+07:00 on Apr 1 inside April', () => {
    const mar31Late = new Date('2026-03-31T16:30:00.000Z'); // 23:30 +07:00
    const apr1Early = new Date('2026-03-31T17:30:00.000Z'); // 00:30 +07:00 Apr 1

    const marRange = getPeriodRange('this_month', mar31Late);
    expect(marRange.start.toISOString()).toBe('2026-02-28T17:00:00.000Z');
    expect(marRange.end.toISOString()).toBe('2026-03-31T17:00:00.000Z');
    expect(marRange.prevStart.toISOString()).toBe('2026-01-31T17:00:00.000Z');
    expect(marRange.prevEnd.toISOString()).toBe('2026-02-28T17:00:00.000Z');
    expect(marRange.granularity).toBe('day');

    expect(mar31Late >= marRange.start && mar31Late < marRange.end).toBe(true);
    expect(apr1Early >= marRange.start && apr1Early < marRange.end).toBe(false);
  });

  it('uses month granularity for periods > 92 days and shifts custom range by exact day count', () => {
    const sixMonths = getPeriodRange('last_6_months', new Date('2026-06-15T05:00:00.000Z'));
    expect(sixMonths.granularity).toBe('month');

    const custom = getPeriodRange('custom', new Date(), {
      from: '2026-04-10',
      to: '2026-04-19',
    });
    expect(custom.start.toISOString()).toBe('2026-04-09T17:00:00.000Z');
    expect(custom.end.toISOString()).toBe('2026-04-19T17:00:00.000Z');
    expect(custom.prevStart.toISOString()).toBe('2026-03-30T17:00:00.000Z');
    expect(custom.prevEnd.toISOString()).toBe('2026-04-09T17:00:00.000Z');
    expect(custom.granularity).toBe('day');
  });
});

describe('formatDateVi', () => {
  it('formats dates as dd/MM/yyyy in Asia/Ho_Chi_Minh', () => {
    expect(formatDateVi(new Date('2026-03-31T17:30:00.000Z'))).toBe('01/04/2026');
  });
});
