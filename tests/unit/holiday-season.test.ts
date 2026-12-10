import { describe, expect, it } from 'vitest';
import { getHolidaySeason } from '@/lib/holiday-season';

describe('getHolidaySeason', () => {
  it.each([
    ['2026-12-07T16:59:59Z', null],
    ['2026-12-07T17:00:00Z', 'christmas'],
    ['2026-12-26T17:00:00Z', null],
    ['2027-01-27T04:00:00Z', 'tet'],
    ['2030-01-23T04:00:00Z', 'tet'],
    ['2028-02-06T04:00:00Z', null],
    ['2028-09-26T04:00:00Z', 'mid-autumn'],
    ['2028-10-06T04:00:00Z', null],
    ['2027-10-31T04:00:00Z', 'halloween'],
    ['2027-11-01T04:00:00Z', null],
    ['2036-10-24T04:00:00Z', 'halloween'],
  ])('selects %s using the Vietnam calendar', (instant, expected) => {
    expect(getHolidaySeason(new Date(instant))).toBe(expected);
  });
});
