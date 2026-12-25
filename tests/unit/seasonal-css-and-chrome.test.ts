import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOLIDAY_SEASONS } from '@/lib/holiday-season';
import { HOLIDAY_THEMES } from '@/lib/holiday-theme';

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function blendOver(fg: [number, number, number], alpha: number, bg: [number, number, number]): [number, number, number] {
  return [
    fg[0] * alpha + bg[0] * (1 - alpha),
    fg[1] * alpha + bg[1] * (1 - alpha),
    fg[2] * alpha + bg[2] * (1 - alpha),
  ];
}

function contrastRatio(c1: [number, number, number], c2: [number, number, number]): number {
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('seasonal auth card, particles, and native chrome safeguards', () => {
  const globalsCss = fs.readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf8');
  const authShellTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/features/auth/components/auth-page-shell.tsx'),
    'utf8',
  );
  const themeProviderTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/theme-provider.tsx'),
    'utf8',
  );
  const mobileAppTsx = fs.readFileSync(path.join(process.cwd(), 'apps/mobile/App.tsx'), 'utf8');
  const mobileWebsiteTsx = fs.readFileSync(
    path.join(process.cwd(), 'apps/mobile/src/website.tsx'),
    'utf8',
  );

  it('uses a dedicated auth-seasonal-card class instead of non-utility lg:card-surface', () => {
    expect(authShellTsx).not.toContain('lg:card-surface');
    expect(authShellTsx).toContain('auth-seasonal-card');
    expect(globalsCss).toContain('.auth-seasonal-card');
    expect(globalsCss).toMatch(/\.auth-seasonal-card[\s\S]*?@media \(min-width: 1024px\)/);
  });

  it('meets WCAG AA (>= 4.5:1) contrast for --muted text on light mobile auth-seasonal-card across all 4 seasons', () => {
    const match = globalsCss.match(
      /\.auth-seasonal-card\s*\{[^}]*background-color:\s*rgba\(255,\s*255,\s*255,\s*([0-9.]+)\)/,
    );
    expect(match, 'Expected rgba(255, 255, 255, alpha) in .auth-seasonal-card').not.toBeNull();
    const alpha = Number(match![1]);
    const mutedRgb = hexToRgb('#6c655c');
    for (const season of HOLIDAY_SEASONS) {
      const bgRgb = hexToRgb(HOLIDAY_THEMES[season].skyBottomHex);
      const blended = blendOver([255, 255, 255], alpha, bgRgb);
      expect(
        contrastRatio(mutedRgb, blended),
        `Contrast too low on ${season} (${HOLIDAY_THEMES[season].skyBottomHex})`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('hides moving seasonal particles under prefers-reduced-motion instead of freezing them on edges', () => {
    const rmBlock = globalsCss.slice(globalsCss.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(rmBlock).toMatch(
      /\.holiday-snow-dot,\s*\.holiday-petal,\s*\.holiday-mote\s*\{[^}]*display:\s*none/,
    );
  });

  it('defines full-viewport auth particle animations for tet petals and mid-autumn/halloween motes', () => {
    expect(globalsCss).toContain('@keyframes holiday-petal-drift-full');
    expect(globalsCss).toContain('@keyframes holiday-mote-rise-full');
    expect(globalsCss).toContain('animation-name: holiday-petal-drift-full');
    expect(globalsCss).toContain('animation-name: holiday-mote-rise-full');
  });

  it('offsets Sonner Toaster by --safe-top for edge-to-edge mobile status bars', () => {
    expect(themeProviderTsx).toContain('mobileOffset');
    expect(themeProviderTsx).toContain('var(--safe-top)');
  });

  it('passes effectiveBackground from Expo App into WebView style so overscroll matches native chrome', () => {
    expect(mobileAppTsx).toContain('backgroundColor={effectiveBackground}');
    expect(mobileWebsiteTsx).toContain('style={{ backgroundColor: webViewBackground }}');
  });

  it('scopes desktop .auth-seasonal-panel wash to >= 1024px and avoids 540px mobile pillarbox', () => {
    expect(globalsCss).toMatch(
      /@media \(min-width: 1024px\)\s*\{[\s\S]*?\.auth-seasonal-panel\[data-holiday='christmas'\]/,
    );
    expect(authShellTsx).not.toContain('max-w-[540px]');
  });

  it('resets ready flag in showConnectionError and resets chrome on untrusted origin for iOS & Android', () => {
    expect(mobileWebsiteTsx).toMatch(/function showConnectionError\(\)\s*\{[\s\S]*?ready\.current = false/);
    expect(mobileWebsiteTsx).toMatch(/if \(!destination \|\| destination\.origin !== origin\)/);
  });
});
