import { TZDate } from '@date-fns/tz';
import { addDays, addMonths, differenceInCalendarDays, format, startOfMonth, startOfYear } from 'date-fns';

export const APP_TIMEZONE = 'Asia/Ho_Chi_Minh';

export type PeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'this_year'
  | 'custom';

export interface CustomRange {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD (inclusive)
}

export interface PeriodRange {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  granularity: 'day' | 'month';
}

function toUtcDate(tzDate: TZDate): Date {
  return new Date(tzDate.getTime());
}

function parseLocalYmd(ymd: string): TZDate {
  const [y, m, d] = ymd.split('-').map(Number);
  return new TZDate(y!, m! - 1, d!, 0, 0, 0, 0, APP_TIMEZONE);
}

export function getPeriodRange(
  preset: PeriodPreset,
  now: Date = new Date(),
  custom?: CustomRange,
): PeriodRange {
  const localNow = new TZDate(now.getTime(), APP_TIMEZONE);
  let startTz: TZDate;
  let endTz: TZDate;
  let prevStartTz: TZDate;
  let prevEndTz: TZDate;

  switch (preset) {
    case 'this_month': {
      startTz = startOfMonth(localNow);
      endTz = addMonths(startTz, 1);
      prevStartTz = addMonths(startTz, -1);
      prevEndTz = startTz;
      break;
    }
    case 'last_month': {
      endTz = startOfMonth(localNow);
      startTz = addMonths(endTz, -1);
      prevStartTz = addMonths(startTz, -1);
      prevEndTz = startTz;
      break;
    }
    case 'last_3_months': {
      endTz = addMonths(startOfMonth(localNow), 1);
      startTz = addMonths(endTz, -3);
      prevStartTz = addMonths(startTz, -3);
      prevEndTz = startTz;
      break;
    }
    case 'last_6_months': {
      endTz = addMonths(startOfMonth(localNow), 1);
      startTz = addMonths(endTz, -6);
      prevStartTz = addMonths(startTz, -6);
      prevEndTz = startTz;
      break;
    }
    case 'this_year': {
      startTz = startOfYear(localNow);
      endTz = addMonths(startTz, 12);
      prevStartTz = addMonths(startTz, -12);
      prevEndTz = startTz;
      break;
    }
    case 'custom': {
      if (!custom?.from || !custom?.to) {
        return getPeriodRange('this_month', now);
      }
      startTz = parseLocalYmd(custom.from);
      endTz = addDays(parseLocalYmd(custom.to), 1);
      const days = Math.max(1, differenceInCalendarDays(endTz, startTz));
      prevEndTz = startTz;
      prevStartTz = addDays(startTz, -days);
      break;
    }
  }

  const totalDays = differenceInCalendarDays(endTz, startTz);
  return {
    start: toUtcDate(startTz),
    end: toUtcDate(endTz),
    prevStart: toUtcDate(prevStartTz),
    prevEnd: toUtcDate(prevEndTz),
    granularity: totalDays > 92 ? 'month' : 'day',
  };
}

export function formatDateVi(date: Date): string {
  const local = new TZDate(date.getTime(), APP_TIMEZONE);
  return format(local, 'dd/MM/yyyy');
}
