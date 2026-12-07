import { describe, expect, it } from 'vitest';
import { formatVnd, MAX_AMOUNT, parseVndInput } from '@/lib/money';

describe('parseVndInput', () => {
  it('parses shorthand k and tr as well as formatted integers', () => {
    expect(parseVndInput('50k')).toBe(50_000);
    expect(parseVndInput('50K')).toBe(50_000);
    expect(parseVndInput('1.2tr')).toBe(1_200_000);
    expect(parseVndInput('1,2tr')).toBe(1_200_000);
    expect(parseVndInput('1.500.000')).toBe(1_500_000);
    expect(parseVndInput('1,500,000')).toBe(1_500_000);
    expect(parseVndInput('  250000  ')).toBe(250_000);
  });

  it('rejects zero, negative, overflow, and malformed strings', () => {
    expect(parseVndInput('0')).toBeNull();
    expect(parseVndInput('-50k')).toBeNull();
    expect(parseVndInput('50k50')).toBeNull();
    expect(parseVndInput('abc')).toBeNull();
    expect(parseVndInput('')).toBeNull();
    expect(parseVndInput(String(MAX_AMOUNT + 1))).toBeNull();
    expect(parseVndInput(String(MAX_AMOUNT))).toBe(MAX_AMOUNT);
  });
});

describe('formatVnd', () => {
  it('formats positive, negative, and zero VND amounts', () => {
    expect(formatVnd(1_250_000)).toBe('1.250.000 ₫');
    expect(formatVnd(-50_000)).toBe('-50.000 ₫');
    expect(formatVnd(0)).toBe('0 ₫');
  });
});
