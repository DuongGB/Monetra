export const MAX_AMOUNT = 999_999_999_999;

export function parseVndInput(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleaned) return null;

  const shorthand = /^(\d+(?:[.,]\d+)?)(k|tr)$/.exec(cleaned);
  if (shorthand) {
    const numStr = shorthand[1]!.replace(',', '.');
    const unit = shorthand[2]!;
    const multiplier = unit === 'k' ? 1_000 : 1_000_000;
    const value = Math.round(Number(numStr) * multiplier);
    if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_AMOUNT) return null;
    return value;
  }

  // Pure digits or grouped with dots/commas (e.g. 1.500.000 or 1,500,000)
  if (!/^\d+(?:[.,]\d{3})*$/.test(cleaned)) return null;
  const digits = cleaned.replace(/[.,]/g, '');
  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_AMOUNT) return null;
  return value;
}

export function formatVnd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${formatted} ₫`;
}

export function formatVndInput(amount: number | undefined): string {
  if (amount === undefined) return '';
  return Math.trunc(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
