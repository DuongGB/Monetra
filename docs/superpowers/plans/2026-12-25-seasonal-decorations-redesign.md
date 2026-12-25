# Seasonal Decorations Redesign & Brand Logo Sizing Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade Monetra's 4 seasonal decorations (`christmas`, `tet`, `mid-autumn`, `halloween`) to full-bleed bespoke WebP illustrations with lightweight CSS/SVG ambient motion across Auth (mobile + desktop), Dashboard Hero Wealth Card, Wallets summary banner, and Expo edge-to-edge WebView, while fixing the `BrandLogo` light/dark sizing & sidebar overlap bug.

**Architecture:** Centralize seasonal palettes, greetings, and pre-optimized static `/holidays/*.webp` asset paths in `src/lib/holiday-theme.ts`; pair them with GPU-friendly CSS/SVG `HolidayParticles` inside a multi-variant `HeroDecoration` (`hero` / `banner` / `auth`) and responsive frosted-glass `AuthPageShell`; synchronize Expo WebView safe areas and status bar styling via a strict `monetra-chrome` message bridge; and generate a pixel-matched `256×32` `monetra-wordmark-dark.png` so light, dark, and inverted logos share identical geometry.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `sharp`, Vitest, Expo (`apps/mobile`, `expo-status-bar`, `react-native-safe-area-context`, `react-native-webview`).

**Spec:** `docs/superpowers/specs/2026-12-25-seasonal-decorations-redesign-design.md`

## Global Constraints

- CSP (`src/lib/security-headers.ts`): `img-src 'self' data: blob:` — all artwork MUST be bundled/served locally from the Next.js app (no external URLs).
- Asset size budget: target ~40–90 KB per `.webp` asset, hard ceiling `<= 120 KB` per file (8 files in `public/holidays/`), zero embedded text/logos/watermarks inside artwork.
- Preserve Vietnam holiday calendar dates in `src/lib/holiday-season.ts`; do NOT add user-facing Settings toggles or database migrations.
- Preserve `data-holiday`, `data-holiday-badge`, and `data-holiday-brand` DOM attributes; all decorative artwork/particles MUST carry `aria-hidden="true"` and `pointer-events-none`.
- Respect `@media (prefers-reduced-motion: reduce)` and `@media (forced-colors: active)`; maintain WCAG AA (`>= 4.5:1`) contrast on form controls and `>= 7:1` contrast on hero balance numbers in both light and dark modes.
- Keep non-seasonal (`season === null`) visuals identical to Monetra's existing Quiet Luxury accent-colored surface.
- All user-facing Vietnamese copy must be natural and accurate; zero new third-party animation/particle dependencies.

## Review Focus

- **Production immunity of preview override:** Setting `NEXT_PUBLIC_HOLIDAY_PREVIEW='tet'` when `NODE_ENV === 'production'` MUST be ignored and fall back to the Vietnam calendar (tested in Task 1).
- **Pixel-identical Light/Dark `BrandLogo` geometry & zero sidebar overlap:** `monetra-wordmark.png` and `monetra-wordmark-dark.png` MUST share exact `256×32` dimensions and render at identical width inside the `268px` desktop sidebar without touching `PrivacyToggleButton` (tested in Task 3 & Task 7).
- **Strict validation on `monetra-chrome` native bridge:** Cross-origin URLs, non-hex color values, extra properties, unknown `statusBarStyle`, or payloads `> 512` bytes MUST be rejected by `parseChromeMessage` (tested in Task 6).
- **Non-seasonal fallback & hydration safety:** When `season === null` (calendar outside holidays or dev preview `'none'`), Auth, Dashboard Hero, and Wallets Banner MUST render `.hero-grid-overlay` with zero broken image requests and identical SSR/client markup (tested in Task 4, Task 5 & Task 7).
- **Safe-area parity without double padding & reduced-motion halt:** Using `max(env(safe-area-inset-*), var(--monetra-safe-*, 0px))` prevents both missing insets on Android WebView and doubled insets on iOS, and `prefers-reduced-motion: reduce` halts all seasonal particle keyframes (verified in Task 4, Task 6 & Task 7).

---

### Task 1: Dev-Only Season Preview Hook & Central Holiday Theme Registry

**Files:**
- Modify: `src/lib/holiday-season.ts`
- Create: `src/lib/holiday-theme.ts`
- Modify: `tests/unit/holiday-season.test.ts`
- Create: `tests/unit/holiday-theme.test.ts`

**Interfaces:**
- Produces:
  - `HOLIDAY_SEASONS: readonly ['tet', 'mid-autumn', 'halloween', 'christmas']` in `src/lib/holiday-season.ts`
  - `resolveHolidayPreview(raw: string | undefined, nodeEnv: string | undefined): HolidaySeason | null | undefined` in `src/lib/holiday-season.ts` (`undefined` = no override, `null` = force non-season, `HolidaySeason` = force season)
  - `getHolidaySeason(now?: Date): HolidaySeason | null` in `src/lib/holiday-season.ts`
  - `HolidayTheme` interface & `HOLIDAY_THEMES: Record<HolidaySeason, HolidayTheme>` in `src/lib/holiday-theme.ts` containing:
    - `authImage: string`, `heroImage: string` (paths under `/holidays/*.webp`)
    - `greeting: string`
    - `skyTopHex: string`, `skyBottomHex: string` (strict `#RRGGBB` hex for CSS & Expo `monetra-chrome` sync)
    - `surfaceBadgeClass: string`, `heroBadgeClass: string`

- [ ] **Step 1: Write failing unit tests for `resolveHolidayPreview` and `HOLIDAY_THEMES`**

Update `tests/unit/holiday-season.test.ts` to add tests for `resolveHolidayPreview`:
```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getHolidaySeason, resolveHolidayPreview } from '@/lib/holiday-season';

describe('resolveHolidayPreview', () => {
  it('returns matching season or null outside production', () => {
    expect(resolveHolidayPreview('christmas', 'development')).toBe('christmas');
    expect(resolveHolidayPreview('tet', 'test')).toBe('tet');
    expect(resolveHolidayPreview('mid-autumn', 'development')).toBe('mid-autumn');
    expect(resolveHolidayPreview('halloween', 'development')).toBe('halloween');
    expect(resolveHolidayPreview('none', 'development')).toBeNull();
  });

  it('ignores preview override in production', () => {
    expect(resolveHolidayPreview('tet', 'production')).toBeUndefined();
    expect(resolveHolidayPreview('none', 'production')).toBeUndefined();
  });

  it('returns undefined for empty or invalid values', () => {
    expect(resolveHolidayPreview(undefined, 'development')).toBeUndefined();
    expect(resolveHolidayPreview('', 'development')).toBeUndefined();
    expect(resolveHolidayPreview('valentine', 'development')).toBeUndefined();
  });
});

describe('getHolidaySeason preview integration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses NEXT_PUBLIC_HOLIDAY_PREVIEW in non-production environments', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_HOLIDAY_PREVIEW', 'tet');
    expect(getHolidaySeason(new Date('2026-06-15T04:00:00Z'))).toBe('tet');

    vi.stubEnv('NEXT_PUBLIC_HOLIDAY_PREVIEW', 'none');
    expect(getHolidaySeason(new Date('2026-12-25T04:00:00Z'))).toBeNull();
  });

  it('ignores NEXT_PUBLIC_HOLIDAY_PREVIEW in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_HOLIDAY_PREVIEW', 'tet');
    expect(getHolidaySeason(new Date('2026-12-25T04:00:00Z'))).toBe('christmas');
  });
});
```

Create `tests/unit/holiday-theme.test.ts`:
```ts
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
```

- [ ] **Step 2: Run unit tests to verify they fail**

Run: `pnpm exec vitest run tests/unit/holiday-season.test.ts tests/unit/holiday-theme.test.ts`
Expected: FAIL (`resolveHolidayPreview`, `HOLIDAY_SEASONS`, and `@/lib/holiday-theme` do not exist yet).

- [ ] **Step 3: Implement `resolveHolidayPreview` in `src/lib/holiday-season.ts` and create `src/lib/holiday-theme.ts`**

Update `src/lib/holiday-season.ts`:
```ts
import { millisecondsInDay } from 'date-fns/constants';
import { formatDateYmd } from '@/lib/date';

export const HOLIDAY_SEASONS = ['tet', 'mid-autumn', 'halloween', 'christmas'] as const;
export type HolidaySeason = (typeof HOLIDAY_SEASONS)[number];

const HOLIDAY_SEASON_SET = new Set<string>(HOLIDAY_SEASONS);

export function resolveHolidayPreview(
  raw: string | undefined,
  nodeEnv: string | undefined,
): HolidaySeason | null | undefined {
  if (nodeEnv === 'production') return undefined;
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (trimmed === 'none') return null;
  if (HOLIDAY_SEASON_SET.has(trimmed)) return trimmed as HolidaySeason;
  return undefined;
}
```
And at the top of `getHolidaySeason(now: Date = new Date())`:
```ts
  const preview = resolveHolidayPreview(
    process.env.NEXT_PUBLIC_HOLIDAY_PREVIEW,
    process.env.NODE_ENV,
  );
  if (preview !== undefined) return preview;
```

Create `src/lib/holiday-theme.ts`:
```ts
import type { HolidaySeason } from '@/lib/holiday-season';

export interface HolidayTheme {
  season: HolidaySeason;
  authImage: string;
  heroImage: string;
  greeting: string;
  skyTopHex: string;
  skyBottomHex: string;
  surfaceBadgeClass: string;
  heroBadgeClass: string;
}

export const HOLIDAY_THEMES: Record<HolidaySeason, HolidayTheme> = {
  christmas: {
    season: 'christmas',
    authImage: '/holidays/christmas-auth.webp',
    heroImage: '/holidays/christmas-hero.webp',
    greeting: 'Giáng Sinh an lành',
    skyTopHex: '#0b1636',
    skyBottomHex: '#233b72',
    surfaceBadgeClass:
      'border-sky-200/90 bg-sky-50/90 text-sky-950 dark:border-sky-400/25 dark:bg-sky-950/50 dark:text-sky-200',
    heroBadgeClass:
      'border-white/22 bg-[#0d1c44]/45 text-[#fef3c7] backdrop-blur-md',
  },
  tet: {
    season: 'tet',
    authImage: '/holidays/tet-auth.webp',
    heroImage: '/holidays/tet-hero.webp',
    greeting: 'Chúc mừng năm mới',
    skyTopHex: '#350914',
    skyBottomHex: '#731823',
    surfaceBadgeClass:
      'border-amber-300/85 bg-amber-50/90 text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-200',
    heroBadgeClass:
      'border-amber-200/28 bg-[#3d0a16]/50 text-[#fef08a] backdrop-blur-md',
  },
  'mid-autumn': {
    season: 'mid-autumn',
    authImage: '/holidays/mid-autumn-auth.webp',
    heroImage: '/holidays/mid-autumn-hero.webp',
    greeting: 'Trung Thu đoàn viên',
    skyTopHex: '#09132e',
    skyBottomHex: '#1f356b',
    surfaceBadgeClass:
      'border-amber-200/90 bg-amber-50/85 text-amber-950 dark:border-amber-400/25 dark:bg-amber-950/45 dark:text-amber-200',
    heroBadgeClass:
      'border-amber-200/25 bg-[#0d1a3d]/48 text-[#fef08a] backdrop-blur-md',
  },
  halloween: {
    season: 'halloween',
    authImage: '/holidays/halloween-auth.webp',
    heroImage: '/holidays/halloween-hero.webp',
    greeting: 'Mùa lễ hội Halloween',
    skyTopHex: '#140d26',
    skyBottomHex: '#352052',
    surfaceBadgeClass:
      'border-orange-200/90 bg-orange-50/85 text-orange-950 dark:border-orange-400/25 dark:bg-orange-950/45 dark:text-orange-200',
    heroBadgeClass:
      'border-orange-200/25 bg-[#1b1133]/50 text-[#fed7aa] backdrop-blur-md',
  },
};
```

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `pnpm exec vitest run tests/unit/holiday-season.test.ts tests/unit/holiday-theme.test.ts`
Expected: PASS.

---

### Task 2: Generate, Inspect & Optimize All 8 Seasonal WebP Illustrations

**Files:**
- Create: `public/holidays/christmas-auth.webp`
- Create: `public/holidays/christmas-hero.webp`
- Create: `public/holidays/tet-auth.webp`
- Create: `public/holidays/tet-hero.webp`
- Create: `public/holidays/mid-autumn-auth.webp`
- Create: `public/holidays/mid-autumn-hero.webp`
- Create: `public/holidays/halloween-auth.webp`
- Create: `public/holidays/halloween-hero.webp`
- Modify: `tests/unit/holiday-theme.test.ts`

**Interfaces:**
- Consumes: `HOLIDAY_THEMES` paths from `src/lib/holiday-theme.ts`
- Produces: 8 pre-optimized `.webp` images under `public/holidays/` (`900×1440` portrait for `*-auth.webp`, `1280×640` landscape for `*-hero.webp`, each `<= 120 KB`, zero text/watermarks)

- [ ] **Step 1: Add asset existence, WebP signature, and size-budget tests to `tests/unit/holiday-theme.test.ts`**

Append to `tests/unit/holiday-theme.test.ts`:
```ts
import fs from 'node:fs';
import path from 'node:path';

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
```

- [ ] **Step 2: Run test to verify it fails before assets exist**

Run: `pnpm exec vitest run tests/unit/holiday-theme.test.ts`
Expected: FAIL (`Missing /holidays/tet-auth.webp` etc.).

- [ ] **Step 3: Generate all 8 seasonal illustrations via `image-generator` subagent (Nano Banana)**

Dispatch `image-generator` calls (in parallel batches) with cohesive modern-fintech cozy stylized storybook/isometric illustration prompts (inspired by Techcombank Mobile's Christmas visual quality):
- **Shared art-direction rules in every prompt:**
  - Soft matte digital illustration with subtle 3D depth, luminous warm lighting, smooth twilight atmospheric gradients, refined luxury mobile banking app illustration style.
  - **STRICTLY NO text, NO letters, NO numbers, NO logos, NO UI buttons, NO status bars, NO borders, NO watermarks.**
  - Portrait (`*-auth`) framing: top 22% serene starry dark sky (negative space for brand logo), middle 45% rich illuminated holiday centerpiece, bottom 33% smooth soft twilight gradient fading into the season's lower hex color (clean area for frosted glass card).
  - Landscape (`*-hero`) framing: left 45% calm dark starry atmospheric sky (clean dark negative space for white balance numbers), right 55% richly detailed illuminated holiday centerpiece.
- **Season specifics:**
  1. `christmas`: Deep midnight twilight blue sky (`#0b1636` to `#233b72`), glowing pale-gold moon with tiny Santa sleigh & reindeer silhouette in upper-left sky, shooting stars, snow-covered cozy storybook village cottages with warm glowing amber windows, winding snowy lane, miniature pine trees, and a radiant glass snow globe centerpiece containing a richly decorated Christmas tree topped with a glowing star and tiny colorful gifts.
  2. `tet`: Deep imperial crimson-burgundy to twilight plum festive night sky (`#350914` to `#731823`), delicate golden fireworks blooming softly high in the sky, gracefully arching branches of blooming golden *hoa mai* (yellow apricot) and soft pink *hoa đào* (peach blossoms), illuminated traditional Vietnamese wooden courtyard pavilion & glowing red-and-gold silk lanterns with warm golden reflections and subtle auspicious golden clouds.
  3. `mid-autumn`: Deep sapphire-indigo twilight sky (`#09132e` to `#1f356b`), huge radiant golden full harvest moon with soft luminous halo, stylized glowing curled autumn clouds, warm illuminated Vietnamese star lanterns (*đèn ông sao*) hanging over quaint traditional tiled rooftops and glowing lotus river lanterns (*đèn hoa đăng*) floating on calm reflective water.
  4. `halloween`: Cozy whimsical mystical violet-indigo autumn twilight sky (`#140d26` to `#352052`), large glowing amber harvest moon with tiny graceful bat silhouettes flying past, charming storybook hilltop gothic cottage with warm golden candlelit windows, winding autumn path lined with warmly glowing carved jack-o'-lantern pumpkins, twisted autumn trees, and floating golden firefly sparks (cozy & tasteful, never scary or gory).

- [ ] **Step 4: Visually inspect all 8 generated raw images via `read_file`**

Inspect every single generated image to verify:
- Zero text, letters, numbers, or UI artifacts.
- High artistic craft & cohesive visual family across all 4 seasons.
- Proper safe-zone framing (calm left side for `*-hero`, calm top & smooth bottom for `*-auth`).
- Regenerate any image that fails visual inspection before converting.

- [ ] **Step 5: Resize & optimize all 8 images to `.webp` via `sharp`**

Run a Node script using `sharp` to convert the approved raw images into:
- `public/holidays/<season>-auth.webp`: `900×1440` (`fit: 'cover'`, `position: 'center'`), `webp({ quality: 82, effort: 6 })` (tune quality down slightly to `76–80` if any file exceeds `110 KB`).
- `public/holidays/<season>-hero.webp`: `1280×640` (`fit: 'cover'`, `position: 'center'`), `webp({ quality: 82, effort: 6 })`.

- [ ] **Step 6: Run unit test to verify all 8 assets pass checks**

Run: `pnpm exec vitest run tests/unit/holiday-theme.test.ts`
Expected: PASS.

---

### Task 3: Fix `BrandLogo` Light/Dark Sizing Parity & Polish `BrandSeasonalEmblem` / `SeasonalBadge`

**Files:**
- Create: `src/assets/monetra-wordmark-dark.png` (generated from `src/assets/monetra-wordmark.png` via `sharp`)
- Modify: `src/components/brand-logo.tsx`
- Modify: `src/components/seasonal-accent.tsx`
- Test: `tests/unit/brand-logo-assets.test.ts`

**Interfaces:**
- Consumes: `HOLIDAY_THEMES` from `src/lib/holiday-theme.ts`
- Produces:
  - Pixel-matched `256×32` `src/assets/monetra-wordmark-dark.png` (emerald ribbon preserved, dark-navy `"Monetra"` text recolored pure white `#ffffff`)
  - Updated `BrandLogo` (`size?: 'sm' | 'md'`, `inverted?: boolean`, `markOnly?: boolean`, `season?: HolidaySeason | null`) rendering identical width (`w-28` = `112px` at `md`, `w-24` = `96px` at `sm`) in light, dark, and inverted modes with zero overlap against sidebar icons
  - Updated `BrandSeasonalEmblem` and `SeasonalBadge` consuming `HOLIDAY_THEMES`

- [ ] **Step 1: Write failing unit test asserting `monetra-wordmark.png` and `monetra-wordmark-dark.png` match exact `256×32` dimensions**

Create `tests/unit/brand-logo-assets.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/unit/brand-logo-assets.test.ts`
Expected: FAIL (`monetra-wordmark-dark.png` does not exist).

- [ ] **Step 3: Generate `src/assets/monetra-wordmark-dark.png` via `sharp` & inspect visually**

Run a Node script using `sharp` on `src/assets/monetra-wordmark.png`:
- Inspect raw RGBA pixels (`width = 256, height = 32`).
- Notice the emerald ribbon occupies the left region (`x < 92`) and has strong green dominance (`g > r + 15`), whereas the dark-navy `"Monetra"` lettering occupies the right region (`x >= 90`) with low RGB (`r < 60, g < 70, b < 90`).
- Recolor pixels in the lettering region (`x >= 88` where `alpha > 0` and NOT emerald green `!(g > r + 20 && g > b + 5)`) to pure white `(255, 255, 255, alpha)` (preserving exact anti-aliased alpha edges!). For the emerald ribbon (`x < 88`), lift brightness very slightly (`+12%` saturation/luminance) ONLY if needed for crisp visibility on dark charcoal `#131210` and dark seasonal skies, keeping exact silhouette and `256×32` size.
- Write to `src/assets/monetra-wordmark-dark.png` and visually inspect via `read_file`.

- [ ] **Step 4: Update `src/components/brand-logo.tsx` and `src/components/seasonal-accent.tsx`**

Update `src/components/brand-logo.tsx`:
```tsx
import Image from 'next/image';
import ribbon from '@/app/icon.png';
import wordmarkDark from '@/assets/monetra-wordmark-dark.png';
import wordmarkLight from '@/assets/monetra-wordmark.png';
import { BrandSeasonalEmblem } from '@/components/seasonal-accent';
import type { HolidaySeason } from '@/lib/holiday-season';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  inverted?: boolean;
  markOnly?: boolean;
  season?: HolidaySeason | null;
}

export function BrandLogo({
  size = 'md',
  inverted = false,
  markOnly = false,
  season,
}: BrandLogoProps) {
  const heightClass = size === 'sm' ? 'h-7' : 'h-8';
  const ribbonClass = size === 'sm' ? 'size-7 rounded-lg' : 'size-8 rounded-xl';
  const wordmarkClass = size === 'sm' ? 'w-25' : 'w-28';

  if (markOnly) {
    return (
      <span className={`relative inline-flex ${heightClass} shrink-0 items-center align-middle`}>
        <BrandSeasonalEmblem season={season} size={size} markOnly />
        <Image
          src={ribbon}
          alt="Monetra"
          className={`${ribbonClass} ${inverted ? 'bg-white/95 p-0.5 shadow-xs' : ''}`}
          unoptimized
        />
      </span>
    );
  }

  return (
    <span className={`relative inline-flex ${heightClass} shrink-0 items-center align-middle`}>
      <BrandSeasonalEmblem season={season} size={size} />
      {!inverted && (
        <Image
          src={wordmarkLight}
          alt="Monetra"
          className={`${wordmarkClass} h-auto dark:hidden`}
          unoptimized
        />
      )}
      <Image
        src={wordmarkDark}
        alt="Monetra"
        className={`${wordmarkClass} h-auto ${inverted ? 'block drop-shadow-[0_1px_8px_rgba(0,0,0,0.35)]' : 'hidden dark:block'}`}
        unoptimized
      />
    </span>
  );
}
```

Update `src/components/seasonal-accent.tsx`:
- Import `HOLIDAY_THEMES` from `@/lib/holiday-theme` for `greeting`, `surfaceBadgeClass`, and `heroBadgeClass` (removing duplicated color/greeting maps).
- Fine-tune `BrandSeasonalEmblem` offsets so the hat/blossom sits snugly on the `256×32` ribbon curve at both `sm` (`w-25` = `100px`, height `12.5px`) and `md` (`w-28` = `112px`, height `14px`) inside `h-7`/`h-8` (e.g. `-top-[3px] -left-[4px] -rotate-[16deg]` for full wordmark hats, `-top-[2px] -left-[5px]` for blossoms/moon, `-top-[6px] -left-[4px]` for `markOnly`). Verify visually in Task 7 and refine by 1–2px if needed.

- [ ] **Step 5: Run unit tests to verify they pass**

Run: `pnpm exec vitest run tests/unit/brand-logo-assets.test.ts tests/unit/holiday-theme.test.ts`
Expected: PASS.

---

### Task 4: Ambient `HolidayParticles`, Redesigned `HeroDecoration`, Dashboard Hero & Wallets Banner

**Files:**
- Create: `src/components/holiday-particles.tsx`
- Modify: `src/components/hero-decoration.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/app/(app)/page.tsx`
- Modify: `src/features/wallets/components/wallets-view.tsx`

**Interfaces:**
- Consumes: `HOLIDAY_THEMES` from `src/lib/holiday-theme.ts`, `getHolidaySeason` & `HolidaySeason` from `src/lib/holiday-season.ts`
- Produces:
  - `HolidayParticles({ season, density }: { season: HolidaySeason; density?: 'compact' | 'full' })` in `src/components/holiday-particles.tsx`
  - `HeroDecoration({ season, variant }: { season?: HolidaySeason | null; variant?: 'hero' | 'banner' | 'auth' })` in `src/components/hero-decoration.tsx`
  - Safe-area CSS vars (`--safe-top`, `--safe-bottom`) and seasonal `.hero-wealth-surface[data-holiday='...']` + `.holiday-scrim-*` + particle keyframe rules in `src/app/globals.css`

- [ ] **Step 1: Create `src/components/holiday-particles.tsx`**

Build a deterministic (SSR-safe, zero `Math.random()`) pure CSS/SVG ambient overlay for each season (`compact` = ~10–12 elements for hero/banner, `full` = ~18–22 elements for full-bleed auth):
- `christmas`: Soft translucent white snowflakes at 2 depth layers gently drifting downward (`holiday-snow-fall`) + 4-point warm gold/white twinkling stars (`holiday-twinkle`).
- `tet`: Delicate golden & blush-pink blossom petals drifting diagonally downward (`holiday-petal-drift`) + warm golden starlight shimmer (`holiday-twinkle`).
- `mid-autumn`: Soft twinkling constellation stars (`holiday-twinkle`) + gently rising warm lantern glow motes (`holiday-mote-rise`).
- `halloween`: Softly rising warm amber firefly/ember sparks (`holiday-mote-rise`) + subtle twilight stars (`holiday-twinkle`).
- Root container MUST carry `aria-hidden="true"` and `className="holiday-particles pointer-events-none absolute inset-0 overflow-hidden"`.

- [ ] **Step 2: Refactor `src/components/hero-decoration.tsx`**

Replace the old 733-line wireframe SVG component with a clean, modular scenic renderer:
```tsx
import Image from 'next/image';
import { HolidayParticles } from '@/components/holiday-particles';
import { getHolidaySeason, type HolidaySeason } from '@/lib/holiday-season';
import { HOLIDAY_THEMES } from '@/lib/holiday-theme';

export type HeroDecorationVariant = 'hero' | 'banner' | 'auth';

interface HeroDecorationProps {
  season?: HolidaySeason | null;
  variant?: HeroDecorationVariant;
}

export function HeroDecoration({
  season: seasonOverride,
  variant = 'hero',
}: HeroDecorationProps = {}) {
  const season = seasonOverride !== undefined ? seasonOverride : getHolidaySeason();

  if (!season) {
    return (
      <div aria-hidden="true" className="hero-grid-overlay pointer-events-none absolute inset-0" />
    );
  }

  const theme = HOLIDAY_THEMES[season];
  const src = variant === 'auth' ? theme.authImage : theme.heroImage;
  const imagePositionClass =
    variant === 'auth'
      ? 'object-cover object-center'
      : variant === 'banner'
        ? 'object-cover object-[84%_46%]'
        : 'object-cover object-right';

  return (
    <div
      aria-hidden="true"
      className="holiday-decoration pointer-events-none absolute inset-0 overflow-hidden"
      data-holiday={season}
      data-holiday-variant={variant}
    >
      <Image
        src={src}
        alt=""
        fill
        priority
        unoptimized
        sizes={variant === 'auth' ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 60vw, 100vw'}
        className={`holiday-scene-img ${imagePositionClass} select-none`}
      />
      <div className={`holiday-scrim holiday-scrim-${variant}`} />
      <HolidayParticles season={season} density={variant === 'auth' ? 'full' : 'compact'} />
    </div>
  );
}
```

- [ ] **Step 3: Update `src/app/globals.css`**

- Add safe-area helper variables in `:root`:
  ```css
  --safe-top: max(env(safe-area-inset-top, 0px), var(--monetra-safe-top, 0px));
  --safe-bottom: max(env(safe-area-inset-bottom, 0px), var(--monetra-safe-bottom, 0px));
  ```
- Add seasonal `.hero-wealth-surface[data-holiday='...']` atmospheric base gradients & shadows for `christmas`, `tet`, `mid-autumn`, and `halloween`.
- Add per-season `--holiday-scrim-color` tokens and protective `.holiday-scrim-hero`, `.holiday-scrim-banner`, and `.holiday-scrim-auth` directional gradients (including stronger mobile `< 640px` left-to-right protection on `hero` and `banner` so balance digits always exceed `7:1` contrast).
- Add smooth GPU-composited (`transform`, `opacity`) keyframes: `holiday-snow-fall`, `holiday-petal-drift`, `holiday-mote-rise`, `holiday-twinkle`.
- Ensure `@media (prefers-reduced-motion: reduce)` disables all particle animations, and `@media (forced-colors: active)` hides `.holiday-decoration`.

- [ ] **Step 4: Wire `holidaySeason` & `data-holiday` in Dashboard (`src/app/(app)/page.tsx`) and Wallets (`src/features/wallets/components/wallets-view.tsx`)**

- In `src/app/(app)/page.tsx`:
  - Import `getHolidaySeason` from `@/lib/holiday-season`, compute `const holidaySeason = getHolidaySeason();` once inside `DashboardPage`.
  - Pass `season={holidaySeason}` to `<SeasonalBadge season={holidaySeason} />`.
  - Add `data-holiday={holidaySeason ?? undefined}` to the hero wealth `<section>` and render `<HeroDecoration season={holidaySeason} variant="hero" />`.
- In `src/features/wallets/components/wallets-view.tsx`:
  - Add `data-holiday={holidaySeason ?? undefined}` to the summary `<section>` (removing the obsolete `[--holiday-art-size:16.5rem]` class) and render `<HeroDecoration season={holidaySeason} variant="banner" />`.

- [ ] **Step 5: Run typecheck & unit tests**

Run: `pnpm typecheck; pnpm test:unit`
Expected: PASS.

---

### Task 5: Full-Bleed Seasonal `AuthPageShell` (Mobile Frosted Glass + Desktop Showcase) & `ThemeToggle` Overlay

**Files:**
- Modify: `src/components/theme-toggle.tsx`
- Modify: `src/features/auth/components/auth-page-shell.tsx`
- Modify: `src/features/auth/components/auth-form.tsx`
- Modify: `src/app/(auth)/login/page.tsx`
- Modify: `src/app/(auth)/register/page.tsx`
- Modify: `src/app/(auth)/forgot-password/page.tsx`
- Modify: `src/app/(auth)/two-factor/page.tsx`
- Modify: `src/app/(auth)/verify-email/page.tsx`
- Modify: `src/app/reset-password/page.tsx`

**Interfaces:**
- Consumes: `HeroDecoration`, `HolidayParticles`, `BrandLogo`, `SeasonalBadge`, `HOLIDAY_THEMES`, `getHolidaySeason`
- Produces:
  - `ThemeToggle` with `surface?: 'default' | 'overlay'` prop
  - `AuthPageShell` accepting optional `season?: HolidaySeason | null` alongside existing `decoration?: ReactNode`
  - Consistent server-resolved `season={holidaySeason}` passed from all 6 auth pages so SSR and client hydration always match

- [ ] **Step 1: Add `surface?: 'default' | 'overlay'` to `src/components/theme-toggle.tsx`**

In `ThemeToggleProps`, add `surface?: 'default' | 'overlay'` (default `'default'`). When `surface === 'overlay'`, style the icon button as a crisp translucent frosted glass control over dark seasonal skies:
```ts
const buttonToneClass =
  surface === 'overlay'
    ? 'border border-white/22 bg-black/22 text-white/90 backdrop-blur-md hover:bg-black/34 hover:text-white'
    : 'btn-luxury-secondary text-[var(--muted)] hover:text-[var(--text)]';
```

- [ ] **Step 2: Redesign `src/features/auth/components/auth-page-shell.tsx` for full-bleed seasonal mobile & desktop showcase**

- Resolve `const activeSeason = season !== undefined ? season : getHolidaySeason();` and `const seasonalTheme = activeSeason ? HOLIDAY_THEMES[activeSeason] : null;`.
- **When `activeSeason === null`:** Render the exact existing Quiet Luxury 2-column desktop + clean mobile layout unchanged (preserving `decoration` in the left panel).
- **When `activeSeason !== null` (Holiday active):**
  - Outer `<main>` carries `data-holiday={activeSeason}` and responsive structure:
    - **Mobile full-bleed backdrop layer (`lg:hidden`)**:
      - `<div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden lg:hidden" style={{ backgroundColor: seasonalTheme.skyBottomHex }}>` containing the `*-auth.webp` portrait image (`object-cover object-top`), smooth bottom atmospheric fade into `seasonalTheme.skyBottomHex`, and `<HolidayParticles season={activeSeason} density="full" />`.
    - **Desktop Left Showcase Panel (`hidden lg:flex`)**:
      - Full-bleed `hero-wealth-surface` with `data-holiday={activeSeason}` rendering `<HeroDecoration season={activeSeason} variant="auth" />` (or `decoration`), top `<BrandLogo inverted season={activeSeason} />`, editorial headline + `<SeasonalBadge season={activeSeason} variant="hero" />`, frosted-glass highlight cards (`bg-black/28 ring-1 ring-white/16 backdrop-blur-md`), and footer.
    - **Right / Mobile Form Column**:
      - On **mobile (`< lg`)**:
        - Top overlay header (`pt-[calc(0.9rem+var(--safe-top))]`) with `<BrandLogo inverted season={activeSeason} />` on the left and `<ThemeToggle variant="icon" surface="overlay" />` on the right.
        - Compact seasonal greeting pill (`<SeasonalBadge season={activeSeason} variant="hero" />`) tucked gracefully beneath the brand logo.
        - Generous scenic breathing window (`min-h-[175px] sm:min-h-[215px]`) revealing the glowing snow globe / Tết lanterns / full moon / Halloween cottage clearly above the form card!
        - Frosted glassmorphic form card floating smoothly over the lower gradient:
          `rounded-[24px] border border-white/55 bg-white/88 p-6 shadow-[0_24px_64px_-20px_rgba(6,12,32,0.55)] backdrop-blur-xl sm:p-8 dark:border-white/14 dark:bg-[#141210]/84` (and `lg:card-surface lg:rounded-2xl lg:border-[var(--border)] lg:bg-[var(--surface)] lg:backdrop-blur-none` on desktop so desktop keeps Monetra's crisp editorial card!).
        - Mobile footer meta text in crisp `text-white/80` (`pb-[calc(1.5rem+var(--safe-bottom))]`).
      - On **desktop (`>= lg`)**:
        - Crisp `ThemeToggle` top-right + standard `card-surface` form card sitting over a subtle seasonal ambient wash (`auth-seasonal-panel`).

- [ ] **Step 3: Pass server-resolved `season` from all 6 auth pages & `AuthForm`**

- Add optional `season?: HolidaySeason | null` to `AuthFormProps` in `src/features/auth/components/auth-form.tsx` and forward to `AuthPageShell`.
- Update `login/page.tsx`, `register/page.tsx`, `forgot-password/page.tsx`, `two-factor/page.tsx`, `verify-email/page.tsx`, and `reset-password/page.tsx` to compute `const season = getHolidaySeason();` and pass `season={season}` + `decoration={<HeroDecoration season={season} variant="auth" />}`.

- [ ] **Step 4: Run typecheck & unit tests**

Run: `pnpm typecheck; pnpm test:unit`
Expected: PASS.

---

### Task 6: Expo Mobile Edge-to-Edge Safe-Area & `monetra-chrome` StatusBar Bridge

**Files:**
- Create: `apps/mobile/src/chrome-bridge.ts`
- Modify: `apps/mobile/App.tsx`
- Modify: `apps/mobile/src/website.tsx`
- Create: `src/components/native-chrome-sync.tsx`
- Modify: `src/components/theme-provider.tsx`
- Modify: `src/features/auth/components/auth-page-shell.tsx`
- Modify: `src/components/app-shell.tsx`
- Test: `tests/unit/mobile-chrome-bridge.test.ts`

**Interfaces:**
- Produces:
  - `ChromeBridgeMessage` (`{ channel: 'monetra-chrome'; statusBarStyle: 'light' | 'dark'; backgroundColor: string }`) and `parseChromeMessage(raw: string, currentUrl: string, trustedOrigin: string): ChromeBridgeMessage | null` in `apps/mobile/src/chrome-bridge.ts`
  - `NativeChromeSync` component & `postNativeChrome({ statusBarStyle, backgroundColor })` helper in `src/components/native-chrome-sync.tsx`
  - `--monetra-safe-top` & `--monetra-safe-bottom` CSS vars injected by `apps/mobile/src/website.tsx` and consumed via `var(--safe-top)` / `var(--safe-bottom)` in `AppShell` and `AuthPageShell`

- [ ] **Step 1: Write failing unit tests for `parseChromeMessage`**

Create `tests/unit/mobile-chrome-bridge.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { parseChromeMessage } from '../../apps/mobile/src/chrome-bridge';

const ORIGIN = 'https://monetra.example.com';

describe('parseChromeMessage', () => {
  it('accepts valid chrome updates from the trusted origin', () => {
    const raw = JSON.stringify({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#0b1636',
    });
    expect(parseChromeMessage(raw, `${ORIGIN}/login`, ORIGIN)).toEqual({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#0b1636',
    });
  });

  it('rejects untrusted origins', () => {
    const raw = JSON.stringify({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#0b1636',
    });
    expect(parseChromeMessage(raw, 'https://evil.example/login', ORIGIN)).toBeNull();
  });

  it('rejects malformed hex colors, invalid statusBarStyle, extra keys, and oversized payloads', () => {
    expect(
      parseChromeMessage(
        JSON.stringify({ channel: 'monetra-chrome', statusBarStyle: 'auto', backgroundColor: '#0b1636' }),
        `${ORIGIN}/login`,
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      parseChromeMessage(
        JSON.stringify({ channel: 'monetra-chrome', statusBarStyle: 'light', backgroundColor: 'red' }),
        `${ORIGIN}/login`,
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      parseChromeMessage(
        JSON.stringify({
          channel: 'monetra-chrome',
          statusBarStyle: 'light',
          backgroundColor: '#0b1636',
          extra: true,
        }),
        `${ORIGIN}/login`,
        ORIGIN,
      ),
    ).toBeNull();
    expect(parseChromeMessage('x'.repeat(513), `${ORIGIN}/login`, ORIGIN)).toBeNull();
  });
});
```

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm exec vitest run tests/unit/mobile-chrome-bridge.test.ts`
Expected: FAIL (`apps/mobile/src/chrome-bridge` does not exist).

- [ ] **Step 3: Implement `apps/mobile/src/chrome-bridge.ts`, `apps/mobile/src/website.tsx`, and `apps/mobile/App.tsx`**

Create `apps/mobile/src/chrome-bridge.ts`:
```ts
export type NativeStatusBarStyle = 'light' | 'dark';

export interface ChromeBridgeMessage {
  channel: 'monetra-chrome';
  statusBarStyle: NativeStatusBarStyle;
  backgroundColor: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_KEYS = new Set(['channel', 'statusBarStyle', 'backgroundColor']);

export function parseChromeMessage(
  raw: string,
  currentUrl: string,
  trustedOrigin: string,
): ChromeBridgeMessage | null {
  if (raw.length > 512) return null;
  try {
    if (new URL(currentUrl).origin !== trustedOrigin) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const obj = value as Record<string, unknown>;
    if (Object.keys(obj).some((k) => !ALLOWED_KEYS.has(k))) return null;
    if (obj.channel !== 'monetra-chrome') return null;
    if (obj.statusBarStyle !== 'light' && obj.statusBarStyle !== 'dark') return null;
    if (typeof obj.backgroundColor !== 'string' || !HEX_COLOR_RE.test(obj.backgroundColor)) {
      return null;
    }
    return {
      channel: 'monetra-chrome',
      statusBarStyle: obj.statusBarStyle,
      backgroundColor: obj.backgroundColor,
    };
  } catch {
    return null;
  }
}
```

Update `apps/mobile/src/website.tsx`:
- Accept `insets: { top: number; bottom: number }` and `onChromeChange?: (chrome: { statusBarStyle: NativeStatusBarStyle; backgroundColor: string } | null) => void`.
- Inject `--monetra-safe-top` and `--monetra-safe-bottom` on `document.documentElement` in `injectedJavaScriptBeforeContentLoaded` (and update via `useEffect` whenever `insets.top`/`insets.bottom` change).
- In `onMessage`, check `parseChromeMessage(nativeEvent.data, nativeEvent.url, origin)` before notification messages; if valid, call `onChromeChange?.({ statusBarStyle, backgroundColor })` and return.
- In `onLoadStart`, reset `onChromeChange?.(null)`.

Update `apps/mobile/App.tsx`:
- Split inner `AppContent` under `<SafeAreaProvider>` so it can call `useSafeAreaInsets()`.
- Maintain `chromeOverride` state (`{ statusBarStyle, backgroundColor } | null`).
- Compute `effectiveStatusBar = chromeOverride?.statusBarStyle ?? (isDark ? 'light' : 'dark')` and `effectiveBg = chromeOverride?.backgroundColor ?? colors.background`.
- Render `<StatusBar style={effectiveStatusBar} translucent backgroundColor="transparent" />`.
- When `websiteOrigin` exists, wrap `<KeyboardAvoidingView>` + `<Website />` inside full-bleed `<View style={[styles.fill, { backgroundColor: effectiveBg }]}>` (edge-to-edge!). Keep `<SafeAreaView>` only for the `<Feedback />` fallback screen.

- [ ] **Step 4: Implement `src/components/native-chrome-sync.tsx` and wire into `ThemeProvider`, `AuthPageShell`, and `AppShell`**

Create `src/components/native-chrome-sync.tsx`:
- Helper `postNativeChrome(statusBarStyle: 'light' | 'dark', backgroundColor: string)` safely calling `(window as { ReactNativeWebView?: { postMessage: (msg: string) => void } }).ReactNativeWebView?.postMessage(...)`.
- Component `<NativeChromeSync statusBarStyle={...} backgroundColor={...} />` emitting on mount/prop changes (and cleaning up / restoring theme defaults on unmount when used as a route override inside `AuthPageShell`).
- In `src/components/theme-provider.tsx`: emit default theme chrome (`resolvedTheme === 'dark' ? { statusBarStyle: 'light', backgroundColor: '#0a0908' } : { statusBarStyle: 'dark', backgroundColor: '#f6f4ef' }`) whenever `resolvedTheme` changes unless overridden by an active seasonal auth screen (e.g. a tiny priority flag or calling `NativeChromeSync` inside `AuthPageShell` for seasonal mobile viewports `< 1024px`).
- In `src/components/app-shell.tsx`: switch `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` utility classes to `var(--safe-top)` / `var(--safe-bottom)` so Expo mobile WebView applies exact insets cleanly on both iOS and Android!

- [ ] **Step 5: Run unit tests and typecheck for both Web and Mobile**

Run: `pnpm exec vitest run tests/unit/mobile-chrome-bridge.test.ts; pnpm typecheck; pnpm --dir apps/mobile typecheck`
Expected: PASS.

---

### Task 7: Full Verification Suite & Multi-Season Visual Audit

**Files:**
- Verify all modified/created files across web and `apps/mobile`

- [ ] **Step 1: Run full automated checks**

Run: `pnpm test:unit; pnpm typecheck; pnpm --dir apps/mobile typecheck; pnpm lint; pnpm build`
Expected: All exit with code 0, zero TypeScript/ESLint/build errors.

- [ ] **Step 2: Live browser visual verification across all 4 seasons + non-season**

Start local dev/production server with `NEXT_PUBLIC_HOLIDAY_PREVIEW` cycling through `'christmas'`, `'tet'`, `'mid-autumn'`, `'halloween'`, and `'none'`, and verify with Playwright/browser screenshots:
- `/login` at Mobile (`390×844`) & Desktop (`1280×800`) in both Light and Dark modes:
  - Scenic illustration visible & unobstructed above frosted glass card on mobile.
  - High contrast on title, labels, inputs, submit CTA, and top overlay BrandLogo + ThemeToggle.
  - Non-season (`none`) cleanly reverts to original Quiet Luxury auth layout.
- `/` Dashboard Hero Wealth Card & `/wallets` Summary Banner at Mobile (`390×844`) & Desktop (`1280×800`):
  - Balance numbers, net pill, savings bar, and `"Quản lý ví"` link have crisp readability over protective directional scrims.
  - `/wallets` banner frames artwork cleanly without awkward cropping or hiding `PrivacyToggleButton`.
- `BrandLogo` bounding-box comparison in Light Mode vs Dark Mode inside the `268px` desktop sidebar:
  - Assert identical `width` and `height` (`±0.5px`) and positive horizontal gap (`>= 8px`) between `BrandLogo` right edge and `PrivacyToggleButton` left edge.
  - Inspect `BrandSeasonalEmblem` hat/blossom alignment visually in Light Mode, Dark Mode, and Mobile Top Bar.
- Emulate `prefers-reduced-motion: reduce` and confirm seasonal particle CSS animations have `animation-name: none`.

- [ ] **Step 3: Review full `git diff --stat` and fix any visual or code polish items**

Run: `git status --short; git diff --stat`
Ensure no stray scratch files, debug logs, or unintended changes remain in the working tree.
