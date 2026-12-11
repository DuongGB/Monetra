import { createHmac, timingSafeEqual } from 'node:crypto';

export function matchTotpStep(secret: string, code: string, time = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const counter = Math.floor(time / 30_000);
  let matched: number | null = null;
  for (let offset = -1; offset <= 1; offset++) {
    const step = counter + offset;
    if (step < 0) continue;
    const bytes = Buffer.alloc(8); bytes.writeBigUInt64BE(BigInt(step));
    const signature = createHmac('sha1', Buffer.from(secret, 'utf8')).update(bytes).digest();
    const index = signature[signature.length - 1]! & 15;
    const expected = String((signature.readUInt32BE(index) & 0x7fffffff) % 1_000_000).padStart(6, '0');
    if (timingSafeEqual(Buffer.from(code), Buffer.from(expected))) matched = step;
  }
  return matched;
}
