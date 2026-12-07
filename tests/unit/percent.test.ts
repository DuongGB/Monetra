import { describe, expect, it } from 'vitest';
import { allocatePercentages, calcChangePercent, calcSavingsRate } from '@/lib/percent';

describe('allocatePercentages', () => {
  it('rounds to 1 decimal and adjusts largest item so total equals 100.0', () => {
    const result = allocatePercentages([
      { id: 'a', amount: 100 },
      { id: 'b', amount: 100 },
      { id: 'c', amount: 100 },
    ]);
    const values = [...result.values()];
    const sum = Math.round(values.reduce((acc, v) => acc + v, 0) * 10) / 10;
    expect(sum).toBe(100.0);
    expect(result.get('a')).toBe(33.4);
    expect(result.get('b')).toBe(33.3);
    expect(result.get('c')).toBe(33.3);
  });

  it('returns empty map when total is 0', () => {
    expect(allocatePercentages([]).size).toBe(0);
    expect(allocatePercentages([{ id: 'a', amount: 0 }]).get('a')).toBe(0);
  });
});

describe('calcChangePercent & calcSavingsRate', () => {
  it('returns null when denominator is 0', () => {
    expect(calcChangePercent(100, 0)).toBeNull();
    expect(calcSavingsRate(0, 50_000)).toBeNull();
  });

  it('calculates rounded 1-decimal percentages', () => {
    expect(calcChangePercent(150, 100)).toBe(50.0);
    expect(calcChangePercent(75, 100)).toBe(-25.0);
    expect(calcSavingsRate(10_000_000, 6_500_000)).toBe(35.0);
  });
});
