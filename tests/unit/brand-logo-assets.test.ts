import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function readPngSize(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe('brand wordmark assets', () => {
  it('provides pixel-identical light and dark wordmark PNG dimensions', () => {
    const lightPath = path.join(process.cwd(), 'src/assets/monetra-wordmark.png');
    const darkPath = path.join(process.cwd(), 'src/assets/monetra-wordmark-dark.png');
    expect(fs.existsSync(darkPath)).toBe(true);
    expect(readPngSize(darkPath)).toEqual(readPngSize(lightPath));
  });
});
