import { describe, expect, it } from 'vitest';
import { getOccurrence, nextNotificationAt } from '@/features/notifications/schedule';
import { notificationSettingsSchema } from '@/features/notifications/schema';

describe('account daily notification schedule', () => {
  it('defaults to the next strictly future Vietnam midnight', () => {
    expect(nextNotificationAt('00:00', new Date('2026-12-10T17:00:00Z')).toISOString()).toBe('2026-12-11T17:00:00.000Z');
    expect(nextNotificationAt('08:00', new Date('2026-12-10T17:00:00Z')).toISOString()).toBe('2026-12-11T01:00:00.000Z');
  });
  it.each([
    ['2026-12-10T17:00:00Z', '2026-12-10'],
    ['2026-12-11T01:00:00Z', '2026-12-10'],
    ['2026-12-31T17:00:00Z', '2026-12-31'],
    ['2028-02-29T17:00:00Z', '2028-02-29'],
  ])('summarizes yesterday at %s', (instant, day) => {
    const occurrence = getOccurrence(new Date(instant));
    expect(occurrence.day).toBe(day);
    expect(occurrence.expiresAt.getTime() - Date.parse(instant)).toBe(3600000);
  });
  it('accepts independent partial settings but rejects invalid or empty payloads', () => {
    expect(notificationSettingsSchema.parse({ notificationTime: '08:00' })).toEqual({ notificationTime: '08:00' });
    expect(notificationSettingsSchema.parse({ hideAmounts: true })).toEqual({ hideAmounts: true });
    for (const value of ['24:00', '8:00', '00:60', '', '08:00:00']) {
      expect(notificationSettingsSchema.safeParse({ notificationTime: value }).success).toBe(false);
    }
    expect(notificationSettingsSchema.safeParse({}).success).toBe(false);
    expect(notificationSettingsSchema.safeParse({ cron: '* * * * *' }).success).toBe(false);
    expect(() => nextNotificationAt('24:00', new Date())).toThrow();
  });
});
