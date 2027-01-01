import { afterEach, describe, expect, it, vi } from 'vitest';
import { getHolidaySeason, resolveHolidayPreview } from '@/lib/holiday-season';

describe('getHolidaySeason', () => {
  it.each([
    ['2026-12-07T16:59:59Z', null],
    ['2026-12-07T17:00:00Z', 'christmas'],
    ['2026-12-26T16:59:59Z', 'christmas'],
    ['2026-12-26T17:00:00Z', 'new-year'],
    ['2027-01-01T04:00:00Z', 'new-year'],
    ['2027-01-05T16:59:59Z', 'new-year'],
    ['2027-01-05T17:00:00Z', null],
    ['2036-12-31T17:00:00Z', 'new-year'],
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

describe('resolveHolidayPreview', () => {
  it('returns matching season or null outside production', () => {
    expect(resolveHolidayPreview('christmas', 'development')).toBe('christmas');
    expect(resolveHolidayPreview('new-year', 'development')).toBe('new-year');
    expect(resolveHolidayPreview('tet', 'test')).toBe('tet');
    expect(resolveHolidayPreview('mid-autumn', 'development')).toBe('mid-autumn');
    expect(resolveHolidayPreview('halloween', 'development')).toBe('halloween');
    expect(resolveHolidayPreview('none', 'development')).toBeNull();
  });

  it('ignores preview override in production', () => {
    expect(resolveHolidayPreview('tet', 'production')).toBeUndefined();
    expect(resolveHolidayPreview('none', 'production')).toBeUndefined();
  });

  it('returns undefined for empty or invalid values', () => {
    expect(resolveHolidayPreview(undefined, 'development')).toBeUndefined();
    expect(resolveHolidayPreview('', 'development')).toBeUndefined();
    expect(resolveHolidayPreview('valentine', 'development')).toBeUndefined();
  });
});

describe('getHolidaySeason preview integration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses NEXT_PUBLIC_HOLIDAY_PREVIEW in non-production environments', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_HOLIDAY_PREVIEW', 'tet');
    expect(getHolidaySeason(new Date('2026-06-15T04:00:00Z'))).toBe('tet');

    vi.stubEnv('NEXT_PUBLIC_HOLIDAY_PREVIEW', 'none');
    expect(getHolidaySeason(new Date('2026-12-25T04:00:00Z'))).toBeNull();
  });

  it('ignores NEXT_PUBLIC_HOLIDAY_PREVIEW in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_HOLIDAY_PREVIEW', 'tet');
    expect(getHolidaySeason(new Date('2026-12-25T04:00:00Z'))).toBe('christmas');
  });
});
