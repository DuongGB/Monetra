import { isValidYmd } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import type { DailySummary, PushMessage } from './contract';

const DAY = 86_400_000;
export function getSummaryWindow(day: string) {
  if (!isValidYmd(day)) throw new Error('Invalid summary date');
  const start = new Date(`${day}T00:00:00+07:00`);
  const cutoff = new Date(start.getTime() + DAY);
  return { start, cutoff, previousStart: new Date(start.getTime() - DAY), previousEnd: start };
}

export function getSummaryReportPath(day: string): string {
  getSummaryWindow(day);
  return `/reports?preset=custom&from=${day}&to=${day}`;
}

function comparison(current: number, previous: number): string {
  const delta = current - previous;
  return delta === 0 ? 'không đổi' : `${delta > 0 ? 'tăng' : 'giảm'} ${formatVnd(Math.abs(delta))} so với ngày trước đó`;
}

export function formatSummaryMessage(summary: DailySummary, hideAmounts: boolean, expiresAt: Date): PushMessage {
  getSummaryWindow(summary.day);
  const [, month, day] = summary.day.split('-');
  return {
    title: `Monetra · Tổng kết ${day}/${month}`,
    body: hideAmounts ? `Tổng kết thu chi ngày ${day}/${month} đã sẵn sàng.` :
      `Thu ${formatVnd(summary.today.income)} — ${comparison(summary.today.income, summary.yesterday.income)}\nChi ${formatVnd(summary.today.expense)} — ${comparison(summary.today.expense, summary.yesterday.expense)}`,
    data: { kind: 'daily-summary', day: summary.day }, tag: `daily-summary-${summary.day}`, expiresAt: expiresAt.toISOString(),
  };
}
