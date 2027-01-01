import { expect, it } from 'vitest';
import { buildCalendar } from '@/features/reports/calendar';

it('counts elapsed days only but totals the full month and breaks ties by date', () => {
  const month = buildCalendar(
    '2026-12-15',
    '2026-12-02',
    [25, 0, 100, 100].map((expense, i) => ({
      bucket: '2026-12-0' + (i + 1),
      expense,
      income: i === 1 ? 50 : 0,
    })),
  );
  expect(month).toMatchObject({
    year: 2026,
    monthNumber: 12,
    offset: 1,
    income: 50,
    expense: 225,
    net: -175,
    elapsed: 2,
    noSpend: 1,
  });
  expect(month.days[0]?.intensity).toBe(0.5);
  expect(month.peak?.date).toBe('2026-12-03');
});

it('handles empty, leap, six-week and future months', () => {
  const leap = buildCalendar('2024-02-14', '2024-03-01', []);
  expect(leap.days).toHaveLength(29);
  expect(leap).toMatchObject({ noSpend: 29, peak: null });
  expect(leap.days[0]?.intensity).toBe(0);
  expect(buildCalendar('2026-03-01', '2025-01-01', [])).toMatchObject({
    offset: 6,
    elapsed: 0,
    noSpend: 0,
  });
});
