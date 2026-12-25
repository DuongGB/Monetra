import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOLIDAY_SEASONS } from '@/lib/holiday-season';
import { HOLIDAY_THEMES } from '@/lib/holiday-theme';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

describe('HOLIDAY_THEMES', () => {
  it('defines complete metadata for every holiday season', () => {
    for (const season of HOLIDAY_SEASONS) {
      const theme = HOLIDAY_THEMES[season];
      expect(theme).toBeDefined();
      expect(theme.authImage).toBe(`/holidays/${season}-auth.webp`);
      expect(theme.heroImage).toBe(`/holidays/${season}-hero.webp`);
      expect(theme.greeting.length).toBeGreaterThan(4);
      expect(theme.skyTopHex).toMatch(HEX_RE);
      expect(theme.skyBottomHex).toMatch(HEX_RE);
      expect(theme.surfaceBadgeClass).toBeTruthy();
      expect(theme.heroBadgeClass).toBeTruthy();
    }
  });
});

describe('holiday artwork files', () => {
  it('provides optimized WebP files under public/holidays for every season', () => {
    const publicDir = path.join(process.cwd(), 'public');
    for (const season of HOLIDAY_SEASONS) {
      const theme = HOLIDAY_THEMES[season];
      for (const relPath of [theme.authImage, theme.heroImage]) {
        const fullPath = path.join(publicDir, relPath.replace(/^\//, ''));
        expect(fs.existsSync(fullPath), `Missing ${relPath}`).toBe(true);
        const buf = fs.readFileSync(fullPath);
        expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');
        expect(buf.subarray(8, 12).toString('ascii')).toBe('WEBP');
        expect(buf.byteLength, `${relPath} exceeds 120KB budget`).toBeLessThanOrEqual(120 * 1024);
      }
    }
  });
});
