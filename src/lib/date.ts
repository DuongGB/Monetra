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

export function isValidYmd(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y! < 1900 || y! > 2100 || m! < 1 || m! > 12 || d! < 1 || d! > 31) return false;
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}

export function parseMonthRange(
  ym: string | undefined,
): { month: string; start: Date; end: Date } | null {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return null;
  const [y, m] = ym.split('-').map(Number);
  if (y! < 1901 || y! > 2100 || m! < 1 || m! > 12) return null;
  const startTz = new TZDate(y!, m! - 1, 1, 0, 0, 0, 0, APP_TIMEZONE);
  return {
    month: ym,
    start: toUtcDate(startTz),
    end: toUtcDate(addMonths(startTz, 1)),
  };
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

export function formatDateYmd(date: Date): string {
  return format(new TZDate(date.getTime(), APP_TIMEZONE), 'yyyy-MM-dd');
}

export function formatTimeVi(date: Date): string {
  const local = new TZDate(date.getTime(), APP_TIMEZONE);
  return format(local, 'HH:mm');
}

export function formatDateTimeVi(date: Date): string {
  const local = new TZDate(date.getTime(), APP_TIMEZONE);
  return format(local, 'dd/MM/yyyy HH:mm');
}

export function formatYmdVi(ymd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return ymd;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatYmVi(ym: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!match) return ym;
  return `${match[2]}/${match[1]}`;
}

export function formatBucketVi(bucket: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(bucket)) return formatYmdVi(bucket);
  if (/^\d{4}-\d{2}$/.test(bucket)) return formatYmVi(bucket);
  return bucket;
}

export function formatBucketShortVi(bucket: string): string {
  const dayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bucket);
  if (dayMatch) return `${dayMatch[3]}/${dayMatch[2]}`;
  const monthMatch = /^(\d{4})-(\d{2})$/.exec(bucket);
  if (monthMatch) return `${monthMatch[2]}/${monthMatch[1]}`;
  return bucket;
}

export function formatLocalDateTimeVi(localDateTime: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(
    localDateTime.trim(),
  );
  if (!match) return localDateTime;
  return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`;
}

export function parseDateViToYmd(raw: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateTimeViToLocalIso(raw: string): string | null {
  const match = /^(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const ymd = parseDateViToYmd(match[1]!);
  if (!ymd) return null;
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${ymd}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseMonthViToYm(raw: string): string | null {
  const match = /^(\d{1,2})\/(\d{4})$/.exec(raw.trim());
  if (!match) return null;
  const month = Number(match[1]);
  const year = Number(match[2]);
  if (month < 1 || month > 12 || year < 1900 || year > 2100) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}
