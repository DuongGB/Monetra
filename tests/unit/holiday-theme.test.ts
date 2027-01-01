import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOLIDAY_SEASONS } from '@/lib/holiday-season';
import { HOLIDAY_THEMES } from '@/lib/holiday-theme';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

describe('HOLIDAY_THEMES', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('greets the incoming year across midnight in Vietnam', () => {
    vi.useFakeTimers();
    const theme = HOLIDAY_THEMES['new-year'];
    vi.setSystemTime(new Date('2026-12-31T16:59:59Z'));
    expect(theme.greeting).toBe('Chúc mừng năm mới 2027');
    vi.setSystemTime(new Date('2026-12-31T17:00:00Z'));
    expect(theme.greeting).toBe('Chúc mừng năm mới 2027');
    vi.setSystemTime(new Date('2027-12-26T17:00:00Z'));
    expect(theme.greeting).toBe('Chúc mừng năm mới 2028');
  });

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
