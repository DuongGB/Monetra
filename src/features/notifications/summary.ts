import { isValidYmd } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import type { DailySummary, PushMessage } from './contract';

const DAY = 86_400_000;
export function getSummaryWindow(day: string) {
  if (!isValidYmd(day)) throw new Error('Invalid summary date');
  const start = new Date(`${day}T00:00:00+07:00`);
  const cutoff = new Date(start.getTime() + DAY - 60_000);
  return { start, cutoff, previousStart: new Date(start.getTime() - DAY), previousEnd: start, expiresAt: new Date(cutoff.getTime() + 3_600_000) };
}

export function getDueSummaryDay(now: Date): string | null {
  // Vietnam has a fixed UTC+07 offset; moving the clock by one hour retains
  // the prior summary date during the retry window across local midnight.
  if (!Number.isFinite(now.getTime())) return null;
  const day = new Date(now.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);
  const { cutoff, expiresAt } = getSummaryWindow(day);
  return now >= cutoff && now < expiresAt ? day : null;
}

export function getSummaryReportPath(day: string): string {
  getSummaryWindow(day);
  return `/reports?preset=custom&from=${day}&to=${day}`;
}

function comparison(current: number, previous: number): string {
  const delta = current - previous;
  return delta === 0 ? 'không đổi' : `${delta > 0 ? 'tăng' : 'giảm'} ${formatVnd(Math.abs(delta))} so với hôm qua`;
}

export function formatSummaryMessage(summary: DailySummary, hideAmounts: boolean): PushMessage {
  const { expiresAt } = getSummaryWindow(summary.day);
  const [, month, day] = summary.day.split('-');
  return {
    title: `Monetra · Tổng kết ${day}/${month} đến 23:59`,
    body: hideAmounts ? 'Tổng kết thu chi hôm nay đã sẵn sàng.' :
      `Thu ${formatVnd(summary.today.income)} — ${comparison(summary.today.income, summary.yesterday.income)}\nChi ${formatVnd(summary.today.expense)} — ${comparison(summary.today.expense, summary.yesterday.expense)}`,
    data: { kind: 'daily-summary', day: summary.day }, tag: `daily-summary-${summary.day}`, expiresAt: expiresAt.toISOString(),
  };
}
