export function allocatePercentages(
  items: { id: string; amount: number }[],
): Map<string, number> {
  const result = new Map<string, number>();
  const total = items.reduce((sum, i) => sum + i.amount, 0);
  if (total <= 0) {
    for (const item of items) result.set(item.id, 0);
    return result;
  }

  // Work in tenths of a percent (total = 1000 tenths)
  let sumTenths = 0;
  let largestId = items[0]!.id;
  let largestAmount = -1;
  const tenthsMap = new Map<string, number>();

  for (const item of items) {
    const tenths = Math.round((item.amount / total) * 1000);
    tenthsMap.set(item.id, tenths);
    sumTenths += tenths;
    if (item.amount > largestAmount) {
      largestAmount = item.amount;
      largestId = item.id;
    }
  }

  const diff = 1000 - sumTenths;
  if (diff !== 0) {
    tenthsMap.set(largestId, (tenthsMap.get(largestId) ?? 0) + diff);
  }

  for (const [id, tenths] of tenthsMap) {
    result.set(id, tenths / 10);
  }
  return result;
}

export function calcChangePercent(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export function calcSavingsRate(income: number, expense: number): number | null {
  if (income === 0) return null;
  return Math.round(((income - expense) / income) * 1000) / 10;
}
