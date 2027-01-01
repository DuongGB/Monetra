import { millisecondsInDay } from 'date-fns/constants';
import { formatDateYmd } from '@/lib/date';

export const HOLIDAY_SEASONS = ['tet', 'mid-autumn', 'halloween', 'christmas', 'new-year'] as const;
export type HolidaySeason = (typeof HOLIDAY_SEASONS)[number];

const HOLIDAY_SEASON_SET = new Set<string>(HOLIDAY_SEASONS);

// Vietnam's lunar calendar (UTC+7). Each pair is Tết and Trung Thu, in Gregorian MM-DD.
// https://www.aamlich.com/en/holidays/tet/
// https://amlichvn.net/en/festivals/mid-autumn-festival/
const LUNAR_HOLIDAYS: Partial<Record<string, readonly [string, string]>> = {
  '2026': ['02-17', '09-25'],
  '2027': ['02-06', '09-15'],
  '2028': ['01-26', '10-03'],
  '2029': ['02-13', '09-22'],
  '2030': ['02-02', '09-12'],
  '2031': ['01-23', '10-01'],
  '2032': ['02-11', '09-19'],
  '2033': ['01-31', '09-08'],
  '2034': ['02-19', '09-26'],
  '2035': ['02-08', '09-16'],
};

export function resolveHolidayPreview(
  raw: string | undefined,
  nodeEnv: string | undefined,
): HolidaySeason | null | undefined {
  if (nodeEnv === 'production') return undefined;
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (trimmed === 'none') return null;
  if (HOLIDAY_SEASON_SET.has(trimmed)) return trimmed as HolidaySeason;
  return undefined;
}

export function getHolidaySeason(now: Date = new Date()): HolidaySeason | null {
  const preview = resolveHolidayPreview(
    process.env.NEXT_PUBLIC_HOLIDAY_PREVIEW,
    process.env.NODE_ENV,
  );
  if (preview !== undefined) return preview;

  const localDate = formatDateYmd(now);
  const year = localDate.slice(0, 4);
  const monthDay = localDate.slice(5);

  if (monthDay >= '12-27' || monthDay <= '01-05') return 'new-year';
  if (monthDay >= '12-08' && monthDay <= '12-26') return 'christmas';
  if (monthDay >= '10-24' && monthDay <= '10-31') return 'halloween';

  const lunarHolidays = LUNAR_HOLIDAYS[year];
  if (!lunarHolidays) return null;

  // Compare date-only values so each step is one calendar day.
  const day = Date.parse(localDate);
  const [tet, midAutumn] = lunarHolidays;
  const daysFromTet = (day - Date.parse(`${year}-${tet}`)) / millisecondsInDay;
  const daysFromMidAutumn = (day - Date.parse(`${year}-${midAutumn}`)) / millisecondsInDay;

  if (daysFromTet >= -10 && daysFromTet <= 5) return 'tet';
  if (daysFromMidAutumn >= -7 && daysFromMidAutumn <= 2) return 'mid-autumn';
  return null;
}
