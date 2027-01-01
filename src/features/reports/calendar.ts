import type { TrendPoint } from './schema';

export type CalendarMonth = ReturnType<typeof buildCalendar>;

export function buildCalendar(date: string, today: string, points: TrendPoint[]) {
  const prefix = date.slice(0, 7);
  const year = Number(prefix.slice(0, 4));
  const monthNumber = Number(prefix.slice(5));
  const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const buckets = new Map(points.map((p) => [p.bucket, p]));
  const maximum = Math.max(0, ...points.map((p) => p.expense));
  const days = Array.from({ length: count }, (_, i) => {
    const date = prefix + '-' + String(i + 1).padStart(2, '0');
    const { income = 0, expense = 0 } = buckets.get(date) ?? {};
    return { date, income, expense, intensity: maximum ? Math.sqrt(expense / maximum) : 0 };
  });
  const income = days.reduce((total, d) => total + d.income, 0);
  const expense = days.reduce((total, d) => total + d.expense, 0);
  const elapsed = days.filter((d) => d.date <= today);
  return {
    year,
    monthNumber,
    days,
    offset,
    income,
    expense,
    net: income - expense,
    elapsed: elapsed.length,
    noSpend: elapsed.filter((d) => !d.expense).length,
    peak: days.find((d) => d.expense > 0 && d.expense === maximum) ?? null,
  };
}
