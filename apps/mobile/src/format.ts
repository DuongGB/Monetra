import type { Transaction, TransactionType } from './contract';

export const timezone = 'Asia/Ho_Chi_Minh';
export const transactionTypes = ['expense', 'income', 'transfer'] as const;
export const typeNames: Record<TransactionType, string> = {
  expense: 'Chi tiêu',
  income: 'Thu nhập',
  transfer: 'Chuyển tiền',
};

const number = new Intl.NumberFormat('vi-VN');
const shortDate = new Intl.DateTimeFormat('vi-VN', {
  day: 'numeric',
  month: 'numeric',
  timeZone: timezone,
});
const fullDate = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: timezone,
});
const monthParts = new Intl.DateTimeFormat('en', {
  year: 'numeric',
  month: '2-digit',
  timeZone: timezone,
});

export const formatNumber = (value: number) => number.format(value);
export const money = (value: number) => `${formatNumber(value)} ₫`;
export const formatShortDate = (value: string) => shortDate.format(new Date(value));
export const formatFullDate = (value: string | Date) => fullDate.format(new Date(value));

export function monthKey(date = new Date()) {
  const parts = monthParts.formatToParts(date);
  return `${parts.find((part) => part.type === 'year')?.value}-${parts.find((part) => part.type === 'month')?.value}`;
}

export function monthLabel(value: string) {
  const [year, month] = value.split('-');
  return `Tháng ${Number(month)}/${year}`;
}

export function transactionTitle(item: Transaction) {
  return item.note || item.categoryName || typeNames[item.type];
}

export function transactionWallet(item: Transaction) {
  return item.toWalletName ? `${item.walletName} → ${item.toWalletName}` : item.walletName;
}
