import { describe, expect, it } from 'vitest';
import {
  formatBucketShortVi,
  formatBucketVi,
  formatDateTimeVi,
  formatDateVi,
  formatLocalDateTimeVi,
  formatTimeVi,
  formatYmdVi,
  formatYmVi,
  getPeriodRange,
  parseDateTimeViToLocalIso,
  parseDateViToYmd,
  parseMonthViToYm,
} from '@/lib/date';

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
  it('formats dates and times in Asia/Ho_Chi_Minh', () => {
    const sample = new Date('2026-03-31T17:30:00.000Z'); // 2026-04-01 00:30 +07:00
    expect(formatDateVi(sample)).toBe('01/04/2026');
    expect(formatTimeVi(sample)).toBe('00:30');
    expect(formatDateTimeVi(sample)).toBe('01/04/2026 00:30');
  });

  it('formats ISO date strings, buckets, and local datetimes in Vietnamese format', () => {
    expect(formatYmdVi('2026-12-08')).toBe('08/12/2026');
    expect(formatYmVi('2026-12')).toBe('12/2026');
    expect(formatBucketVi('2026-12-08')).toBe('08/12/2026');
    expect(formatBucketVi('2026-12')).toBe('12/2026');
    expect(formatBucketShortVi('2026-12-08')).toBe('08/12');
    expect(formatBucketShortVi('2026-12')).toBe('12/2026');
    expect(formatLocalDateTimeVi('2026-12-08T09:27')).toBe('08/12/2026 09:27');
  });

  it('parses valid dd/mm/yyyy strings to YYYY-MM-DD and rejects invalid calendar dates', () => {
    expect(parseDateViToYmd('08/12/2026')).toBe('2026-12-08');
    expect(parseDateViToYmd('8/4/2026')).toBe('2026-04-08');
    expect(parseDateViToYmd('29/02/2024')).toBe('2024-02-29');
    expect(parseDateViToYmd('29/02/2026')).toBeNull();
    expect(parseDateViToYmd('31/04/2026')).toBeNull();
    expect(parseDateViToYmd('2026-12-08')).toBeNull();
  });

  it('parses dd/mm/yyyy HH:mm and mm/yyyy Vietnamese inputs cleanly', () => {
    expect(parseDateTimeViToLocalIso('08/12/2026 09:33')).toBe('2026-12-08T09:33');
    expect(parseDateTimeViToLocalIso('8/4/2026 7:05')).toBe('2026-04-08T07:05');
    expect(parseDateTimeViToLocalIso('08/12/2026 24:00')).toBeNull();
    expect(parseDateTimeViToLocalIso('31/02/2026 10:00')).toBeNull();

    expect(parseMonthViToYm('12/2026')).toBe('2026-12');
    expect(parseMonthViToYm('4/2026')).toBe('2026-04');
    expect(parseMonthViToYm('13/2026')).toBeNull();
  });
});
