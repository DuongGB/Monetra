# Seasonal Decorations Redesign & Brand Logo Sizing Fix — Design Document

## Intent & Why

Monetra currently decorates four Vietnamese holiday windows (`christmas`, `tet`, `mid-autumn`, `halloween`) using sparse, translucent line-art SVGs tucked into the right corner of dark hero surfaces (`src/components/hero-decoration.tsx`). On mobile auth screens (`/login`, `/register`, `/forgot-password`, `/two-factor`, `/verify-email`, `/reset-password`), the showcase panel is completely hidden (`hidden lg:flex`), leaving mobile web and Expo WebView users with zero festive atmosphere when opening the app.

The user wants Monetra's seasonal decorations to feel genuinely beautiful, atmospheric, and flagship-banking-grade — inspired by modern Vietnamese banking apps (such as Techcombank Mobile's Christmas edition: full-bleed cozy illustrated scenes with rich depth, warm glowing lighting, seasonal twilight skies, and frosted glassmorphic UI cards floating harmoniously over the scene).

At the same time, the user noticed a visual bug in `BrandLogo`: in dark mode, the brand name `"Monetra"` renders noticeably larger and wider than in light mode, causing the right edge of `"Monetra"` to collide with the `PrivacyToggleButton` in the `268px` desktop sidebar. Fixing `BrandLogo` parity across light, dark, and inverted surfaces is included in this project.

---

## Goals

1. **Cohesive Illustrated Seasonal Art (All 4 Seasons):**
   - Replace sparse wireframe corner SVGs with bespoke, high-craft stylized digital illustrations (optimized `.webp` assets) across all 4 seasons (`christmas`, `tet`, `mid-autumn`, `halloween`), sharing one unified modern-fintech storybook art direction.
   - Provide **2 tailored compositions per season** (8 assets total):
     - **Auth scene** (portrait/full-bleed framing): calm starry/festive upper sky (logo & greeting safe zone), rich illuminated focal centerpiece in the middle, smooth atmospheric base fade at the bottom for the frosted form card.
     - **Dashboard Hero scene** (landscape framing): calm atmospheric left half (high-contrast safe zone for `"Tổng số dư"` and balance digits), rich illuminated focal centerpiece on the right half.
2. **Option 1 Scope — Auth (Mobile + Desktop), Dashboard Hero Card, Wallets Hero Banner & Expo Edge-to-Edge:**
   - **Mobile Auth (`< lg`):** During active holiday seasons, transform `AuthPageShell` into a full-bleed festive scenic screen inspired by the reference: illustrated scene spanning edge-to-edge from top safe area (including behind the status bar / notch on Mobile Safari, PWA, and Expo WebView), clean inverted `BrandLogo` + translucent `ThemeToggle` + `SeasonalBadge` over the sky, visible scenic showcase window (~210–260px) before a frosted glassmorphic auth card (`backdrop-blur-xl`), legible in both light and dark mode.
   - **Desktop Auth (`>= lg`):** Upgrade the left showcase panel of `AuthPageShell` into a full-bleed seasonal illustrated scene with balanced top/bottom contrast scrims behind the inverted `BrandLogo`, editorial headline, `SeasonalBadge`, and frosted highlight cards; apply a subtle harmonized seasonal ambient wash to the right form canvas so both halves feel cohesive.
   - **Dashboard Hero Wealth Card (`src/app/(app)/page.tsx`):** During active holiday seasons, adopt each season's matching atmospheric sky palette and render the full-bleed landscape illustration with a smooth directional scrim guaranteeing WCAG AA/AAA text contrast on balance numbers, net flow pill, savings bar, and `"Quản lý ví"` link.
   - **Wallets Total Balance Banner (`src/features/wallets/components/wallets-view.tsx`):** Upgrade the existing `/wallets` `.hero-wealth-surface` banner (`data-holiday={holidaySeason ?? undefined}` + `<HeroDecoration season={holidaySeason} variant="banner" />`) with a compact vertical crop & stronger horizontal scrim tailored for its ~120px height so it harmonizes seamlessly with the Dashboard Hero card instead of regressing or losing its seasonal styling.
   - **Expo Mobile Edge-to-Edge (`apps/mobile`):** Allow the WebView to extend edge-to-edge behind the status bar and home indicator (replacing the outer `SafeAreaView` around `<Website />`), inject safe-area fallback CSS variables (`--monetra-safe-top` / `--monetra-safe-bottom`) for Android/iOS consistency via `max(env(safe-area-inset-*), var(--monetra-safe-*, 0px))`, and add a minimal validated `monetra-chrome` bridge message to synchronize native `<StatusBar style>` (`light` over dark holiday skies, theme-matched elsewhere) and container background color across routes.
   - **Subtle Atmospheric Motion:** Layer lightweight, GPU-friendly CSS/SVG seasonal ambience over the artwork (gentle falling snow for Christmas, drifting golden petals for Tết, twinkling stars & subtle lantern glow for Mid-Autumn, soft amber firefly motes for Halloween), automatically paused under `prefers-reduced-motion: reduce` and hidden under `forced-colors: active`.
   - **Everyday Clarity Preserved:** Keep all secondary dashboard cards, wallet rows, KPI tiles, charts, transaction lists, and sidebar navigation clean, un-cluttered, and faithful to the user's chosen light/dark mode and 5 accent colors (`emerald`, `blue`, `violet`, `amber`, `rose`).
   - **Non-Seasonal Fallback (`season === null`):** Outside holiday windows, `AuthPageShell` (mobile & desktop), Dashboard Hero Wealth Card, and Wallets banner return seamlessly to Monetra's existing Quiet Luxury accent-colored surface (`hero-wealth-surface` + `hero-grid-overlay`).
3. **BrandLogo Light/Dark/Inverted Size Parity Fix:**
   - Eliminate the root cause of the light vs. dark size mismatch in `src/components/brand-logo.tsx` (currently `w-30` = `120×15px` raster PNG in light mode vs. `size-8` ribbon + `gap-2.5` + `text-[1.2rem]` HTML text ≈ `130px` in dark mode).
   - Generate a pixel-matched dark/inverted wordmark asset (`src/assets/monetra-wordmark-dark.png`, exact `256×32` dimensions) derived directly from `src/assets/monetra-wordmark.png`, preserving the emerald ribbon geometry and turning the dark-navy `"Monetra"` lettering crisp white `#ffffff`.
   - Use identical width/height classes (`w-30` for `md`, `w-26` for `sm`) in light mode, dark mode, and `inverted` placements so there is **zero layout shift**, **zero overlap** with `PrivacyToggleButton` in the `268px` sidebar, and consistent `BrandSeasonalEmblem` alignment across all themes.
4. **Seasonal Badge & Emblem Polish:**
   - Fine-tune `BrandSeasonalEmblem` positioning so the Santa hat, Mai blossom, harvest moon, and witch hat sit naturally on the emerald ribbon at both `sm` and `md` sizes (and `markOnly`) in both light and dark modes.
   - Harmonize `SeasonalBadge` surface & hero pill tones with the new seasonal palettes (including improved contrast on hero scenes).

---

## Non-Goals & Anti-Goals

- **Non-goals:**
  - Changing the Vietnam holiday calendar rules or adding new holidays beyond `christmas`, `tet`, `mid-autumn`, `halloween` in `src/lib/holiday-season.ts`.
  - Adding a new user-facing Settings toggle or database preference column for seasonal themes (remains automatic by Vietnam calendar).
  - Adding festive backgrounds or falling particles to financial data cards, transaction tables, charts, or modals.
  - Native UI rewrites inside `apps/mobile` beyond edge-to-edge WebView layout, safe-area inset injection, and StatusBar/background color sync.
  - Using heavy Canvas/WebGL/Three.js particle engines or third-party animation libraries (`framer-motion`, `lottie`, etc.).
- **Anti-goals:**
  - Text/numbers becoming hard to read over bright illustration highlights (e.g., white balance digits over snow or bright moon).
  - Embedded text, logos, or watermarks inside generated artwork.
  - Heavy unoptimized PNGs bloating initial page load on mobile WebView.
  - Hydration mismatches between SSR and client rendering for seasonal state.
  - Breaking existing E2E / unit selectors (`data-holiday`, `data-holiday-badge`, `data-holiday-brand`) or auth form functionality.

---

## Constraints

- **CSP (`src/lib/security-headers.ts`):** `img-src 'self' data: blob:` — all artwork MUST be bundled/served locally from the Next.js app (no external CDN URLs).
- **Bundle & Mobile Performance:** Target **~40–90 KB per `.webp` asset** (max ~700 KB across all 8 files combined; only 1 asset loads per page view). Use `sharp` (already installed in `node_modules`) to resize and compress generated artwork into crisp WebP files with proper aspect ratios and `priority` loading for above-the-fold hero/auth images.
- **Responsive + Safe Area:** Must look balanced on `375×812` / `390×844` mobile phones (including iOS notch safe-area `env(safe-area-inset-top)` in Expo WebView), `768×1024` tablets, and `1280×800` / `1440×900` desktops.
- **Accessibility:**
  - Decorative artwork & ambient motion layers MUST carry `aria-hidden="true"` and `pointer-events-none`.
  - Respect `@media (prefers-reduced-motion: reduce)` and `@media (forced-colors: active)`.
  - Maintain WCAG AA (`>= 4.5:1`) contrast on all form labels, inputs, helper text, buttons, links, and hero wealth card text in both light and dark mode.
- **Next.js 16 & React 19:** Preserve Server Component / Client Component boundaries cleanly (`AuthForm` is `'use client'`, auth route pages are Server Components).

---

## Approaches Considered

### Approach A (Selected): Custom Illustrated WebP Scenes + Lightweight CSS/SVG Ambient Motion
- **Design:** Create 8 art-directed `.webp` illustrations (4 seasons × 2 compositions: Auth vertical + Dashboard Hero landscape) in a unified cozy modern-fintech style, paired with per-season sky palettes, protective contrast scrims, frosted glassmorphic auth card on mobile & desktop, and subtle CSS/SVG atmospheric particles.
- **Trade-offs:** Adds ~8 local static `.webp` files (~450–650 KB total in repo, only 1 loaded per view) and requires thoughtful safe-area framing so art never fights text. Delivers genuine flagship-banking depth, warm lighting, and visual polish matching the Techcombank reference across both web and mobile WebView.

### Approach B (Rejected): Pure Hand-Coded Multi-Layer SVG Scenes
- **Design:** Rebuild `HeroDecoration` using hand-coded layered SVG scenes for all 4 seasons.
- **Trade-offs:** Zero raster assets and infinite vector scaling, but code-authored SVGs struggle to achieve painterly light falloff, glowing glass/snow-globe depth, and warm atmospheric realism — risking a flat clip-art look that falls short of the user's reference.

### Approach C (Rejected): Hybrid (WebP for Auth, Upgraded SVG for Dashboard Hero)
- **Design:** Use rich WebP scenes on Auth pages while keeping user-accent SVG artwork on the Dashboard Hero card.
- **Trade-offs:** Keeps user accent hue on the Dashboard Hero during holidays, but creates a jarring aesthetic gap between the login experience and the primary dashboard card.

---

## Architecture & Visual Design Decisions

### 1. Seasonal Art Direction & Asset Specification

All 8 artwork files live in `src/assets/holidays/` (statically imported in TypeScript so Next.js resolves dimensions, hashing, and asset paths automatically; rendered via `next/image` with `unoptimized` or standard static asset URLs — builder may pick `next/image` with `fill` + `sizes` + `priority` as long as it works identically in `next dev`, `next build`, and Vercel with zero blur/distortion).

| Season | Sky / Surface Palette (`--holiday-bg-*`) | Auth Portrait Scene (`*-auth.webp`, ~`900×1440`) | Dashboard Hero Landscape (`*-hero.webp`, ~`1280×640`) | Ambient CSS/SVG Motion |
|---|---|---|---|---|
| `christmas` | Deep midnight winter blue `#0b1636` → `#172959` → `#243e7a` | Starry indigo sky with glowing moon & Santa's sleigh silhouette top-left; snowy cozy village with warm amber cottage windows & glowing glass snow globe containing lit Christmas tree & gifts in center; soft snowy twilight fade below | Calm starry winter night sky on left 45%; luminous glass snow globe with decorated Christmas tree, warm glowing snowy cottages & pine trees on right 55% | Soft drifting multi-depth snowflakes + twinkling stars |
| `tet` | Deep imperial lacquer crimson-plum `#350914` → `#5e1220` → `#851e28` | Rich festive night-crimson sky with subtle golden fireworks top; sweeping glowing golden *hoa mai* & *hoa đào* branches framing warm illuminated Vietnamese courtyard lanterns in center; deep warm twilight fade below | Calm deep crimson-garnet sky on left 45%; radiant golden apricot/peach blossom branch, glowing red-gold silk lanterns & delicate fireworks on right 55% | Drifting golden blossom petals + warm starlight shimmer |
| `mid-autumn` | Deep sapphire-indigo twilight `#09132e` → `#142552` → `#203870` | Luminous starry indigo sky top; radiant golden full harvest moon with stylized drifting clouds, glowing Vietnamese star lanterns (*đèn ông sao*) & warm floating river lanterns (*đèn hoa đăng*) over calm reflections in center; deep indigo fade below | Calm starry midnight-blue sky on left 45%; glowing golden full harvest moon, curled luminous clouds & warm illuminated star lanterns on right 55% | Twinkling stars + softly drifting golden lantern sparks |
| `halloween` | Cozy mystical dusk violet-indigo `#140d26` → `#261842` → `#3c2357` | Deep violet starry sky top; warm glowing amber harvest moon with tiny bat silhouettes, whimsical cozy storybook hilltop cottage with golden candlelit windows & glowing sculpted pumpkins along autumn lane in center; deep twilight fade below | Calm deep dusk-purple sky on left 45%; luminous amber harvest moon, silhouettes of bats & whimsical glowing storybook cottage with warm jack-o'-lanterns on right 55% | Gently rising warm amber ember/firefly motes + twinkling stars |

**Strict Artwork Composition Rules:**
- Zero embedded text, numbers, letters, logos, or UI elements in any generated image.
- Smooth, rich color continuity toward edges so CSS gradients and scrims blend seamlessly with no hard rectangular seams.
- Verified visually via image inspection after generation (and regenerated if any artifacts, muddiness, or poor framing appear).

### 2. Responsive Layout Architecture

#### A. Auth Screens (`src/features/auth/components/auth-page-shell.tsx`)
All 6 auth routes (`/login`, `/register`, `/forgot-password`, `/two-factor`, `/verify-email`, `/reset-password`) render through `AuthPageShell`.

- **Season Resolution:** Add optional `season?: HolidaySeason | null` prop to `AuthPageShell` (defaulting to `getHolidaySeason()` when `undefined`). Continue accepting `decoration?: ReactNode` for backwards compatibility with existing callers (or pass `season` cleanly from Server Components so SSR & hydration always agree).
- **When `season === null` (Non-holiday):** Keep the exact existing 2-column desktop layout and clean mobile layout unchanged.
- **When `season !== null` (Holiday active):**
  - **Mobile (`< lg`):**
    - Full-bleed seasonal scenic container (`min-h-[100dvh]`, background set to season's base twilight tone) with `<AuthSeasonalBackdrop season={season} />` pinned full-bleed (`absolute inset-0`) showing `*-auth.webp` (`object-cover object-top`) + subtle ambient motion layer + bottom gradient wash blending into the season's lower tone.
    - **Top overlay row** (respecting `pt-[calc(1rem+env(safe-area-inset-top))]`): `BrandLogo` (`inverted`, `season={season}`) on the left, translucent glass `ThemeToggle` (`variant="icon"`) on the right.
    - **Scenic breathing window:** Compact greeting line (`SeasonalBadge variant="hero"`) + generous vertical spacing (`min-h-[170px] sm:min-h-[220px]`) so the centerpiece artwork (snow globe / lanterns / moon / cottage) is clearly visible and unobstructed above the form card — echoing the Techcombank screenshot proportions while still keeping primary login fields reachable without excessive scrolling on `375×812` phones.
    - **Frosted Glassmorphic Form Card:** `rounded-[24px]` elevated glass card (`bg-white/88 dark:bg-[#141210]/84 backdrop-blur-xl border border-white/55 dark:border-white/14 shadow-[0_20px_60px_-16px_rgba(0,0,0,0.45)]`), containing the form title, description, inputs, submit CTA, and footer link. Note: inside this card on mobile, `BrandLogo` is NOT duplicated because the inverted `BrandLogo` is already showcased at the top of the scenic header!
    - **Bottom meta line:** Crisp subtle translucent-white version/author text beneath the card.
  - **Desktop (`>= lg`):**
    - **Left showcase panel:** Full-bleed `*-auth.webp` backdrop with ambient motion layer + refined top & bottom dark gradient scrims (`from-black/45 via-transparent to-black/72`) so the top inverted `BrandLogo`, lower-middle `SeasonalBadge` + editorial headline + frosted glass `HIGHLIGHTS` cards (`bg-black/26 backdrop-blur-md ring-1 ring-white/15`), and footer bar all achieve strong legibility while leaving the central illustration luminous and visible.
    - **Right form panel:** Retains Monetra's crisp `card-surface` auth card on a subtly tinted seasonal ambient canvas wash (respecting light & dark mode) so the transition from left scenic panel to right form panel feels cohesive without compromising form readability.

#### B. Dashboard Hero Wealth Card & Wallets Banner (`src/app/(app)/page.tsx`, `src/features/wallets/components/wallets-view.tsx`, `src/components/hero-decoration.tsx`)
- `HeroDecoration` supports `season?: HolidaySeason | null` and `variant?: 'hero' | 'banner' | 'auth'` (default `'hero'`).
- On the Dashboard (`src/app/(app)/page.tsx`), resolve `const holidaySeason = getHolidaySeason()` once on the server and pass it to `<section className="hero-wealth-surface ..." data-holiday={holidaySeason ?? undefined}>`, `<HeroDecoration season={holidaySeason} variant="hero" />`, and `<SeasonalBadge season={holidaySeason} />`.
- On the Wallets page (`src/features/wallets/components/wallets-view.tsx`), add `data-holiday={holidaySeason ?? undefined}` to the summary `.hero-wealth-surface` `<section>` and render `<HeroDecoration season={holidaySeason} variant="banner" />`.
- When `season !== null`:
  - CSS selectors `.hero-wealth-surface[data-holiday='...']` override the card's base background gradient and glow shadow with the season's atmospheric sky palette.
  - `HeroDecoration` renders:
    1. Full-bleed `*-hero.webp` image (`object-cover`, `priority`) — for `variant="hero"`, positioned `object-right` so the focal element sits cleanly on the right; for `variant="banner"` (shorter ~120px height on `/wallets`), positioned `object-[82%_45%]` with a tighter right-side focal reveal so the centerpiece isn't awkwardly sliced.
    2. Protective directional contrast scrim (`linear-gradient(96deg, <season-dark> 0%, <season-dark>/84 36%, <season-dark>/34 62%, transparent 100%)` on desktop, a stronger protective gradient on narrow mobile screens `< 640px`, and an extra-protective horizontal scrim on `variant="banner"` covering both the left balance and the right `"Xem giao dịch"` action button) so all text and links remain effortlessly readable (`>= 7:1` contrast).
    3. Subtle bottom scrim (`to top`) behind the savings progress bar and `"Quản lý ví →"` link (`variant="hero"`).
    4. Lightweight CSS/SVG ambient particle overlay (snowflakes / petals / starlight / embers).
- When `season === null`:
  - Renders existing `.hero-grid-overlay` on default user-accent `.hero-wealth-surface` (no visual change outside holiday periods).

#### C. Expo Mobile Edge-to-Edge & StatusBar Sync (`apps/mobile`)
- **`apps/mobile/App.tsx`:**
  - Keep `<SafeAreaView>` only around the native `<Feedback />` fallback screen (when `websiteOrigin` is missing).
  - Wrap `<Website />` in a full-bleed `<View style={[styles.fill, { backgroundColor: chrome.backgroundColor }]}>` using `useSafeAreaInsets()` so the WebView reaches behind both the top status bar / notch and bottom home indicator.
  - Render `<StatusBar style={chrome.statusBarStyle} translucent backgroundColor="transparent" />`.
- **`apps/mobile/src/chrome-bridge.ts` (new, pure helper):**
  - Strictly validate incoming WebView messages on channel `'monetra-chrome'` (trusted origin check, max 512 bytes, `statusBarStyle` in `'light' | 'dark'`, `backgroundColor` strict `#RRGGBB` hex, no extra keys).
- **`apps/mobile/src/website.tsx`:**
  - Inject `--monetra-safe-top` and `--monetra-safe-bottom` CSS custom properties onto `document.documentElement` using `useSafeAreaInsets()` (`injectedJavaScriptBeforeContentLoaded` + update on inset change) so both iOS WKWebView and Android WebView get exact safe-area measurements without double-padding via CSS `max(env(safe-area-inset-top), var(--monetra-safe-top, 0px))`.
  - Forward valid `'monetra-chrome'` messages to `App.tsx` (`onChromeChange`), resetting safely to theme defaults on `onLoadStart` or navigation to non-trusted routes.
- **Web Chrome Sync (`src/components/native-chrome-sync.tsx` + `src/app/globals.css`):**
  - Define `--safe-top: max(env(safe-area-inset-top), var(--monetra-safe-top, 0px))` and `--safe-bottom: max(env(safe-area-inset-bottom), var(--monetra-safe-bottom, 0px))` in `globals.css`, used by mobile headers, bottom nav, and `AuthPageShell`.
  - Post `{ channel: 'monetra-chrome', statusBarStyle, backgroundColor }` to `window.ReactNativeWebView` whenever theme or active seasonal auth chrome changes (`statusBarStyle: 'light'` + season top sky hex on seasonal mobile auth; theme-matched light/dark on all other views).

#### D. BrandLogo Sizing Parity (`src/components/brand-logo.tsx`)
- Generate `src/assets/monetra-wordmark-dark.png` (`256×32`, exact 1:1 pixel dimensions with `src/assets/monetra-wordmark.png`) using a deterministic `sharp` script that keeps emerald ribbon pixels (`G > R` and `G > B`) unchanged (or subtly brightened on `inverted` if contrast requires; wait: test contrast of the emerald ribbon against dark charcoal `#131210` and dark seasonal skies `#0b1636` / `#350914` — the emerald `#008660` pops well on `#131210`, and on dark hero surfaces adding a subtle luminous `#10b981` / drop-shadow keeps it vivid without adding a bulky white square box!).
- Update `BrandLogo`:
  - Remove the mismatched HTML `<span>Monetra</span>` fallback entirely for full-wordmark mode!
  - Render `monetra-wordmark.png` (`dark:hidden`) and `monetra-wordmark-dark.png` (`hidden dark:block`, or always shown when `inverted={true}`) with the **exact same** sizing classes (`w-[116px]` / `w-30` for `md`, `w-26` for `sm`) and `h-auto`.
  - Keep a single accessible `alt="Monetra"` (never duplicate screen-reader text across light/dark images: e.g., put `aria-label` or `sr-only` once or `alt="Monetra"` on the active image and `alt=""` with `aria-hidden` on the hidden theme counterpart — wait: with CSS `dark:hidden` / `hidden dark:block`, CSS `display: none` removes the hidden `<img>` from the accessibility tree automatically, so both `<img>` tags can carry `alt="Monetra"` cleanly without duplicate accessible names!).
  - In `AppShell` desktop sidebar top bar, verify comfortable horizontal breathing room between `BrandLogo` (`120px`) and the 3 action buttons (`PrivacyToggleButton`, `NotificationBell`, `PanelLeftClose`) inside the `268px` sidebar (`228px` inner width → `~112px` icons + `120px` logo is tight! Check exact button widths and tighten `BrandLogo` `md` width slightly if needed, e.g., `w-28` = `112px` or `px-4` header padding, so there is guaranteed clean gap in BOTH light and dark mode!).
  - Adjust `BrandSeasonalEmblem` offsets (`src/components/seasonal-accent.tsx`) to align snugly with the ribbon curve in both `sm`, `md`, and `markOnly` across light & dark modes.

#### E. Dev/QA Season Preview Hook (Non-Production Only)
- Support an optional **non-production-only** override in `getHolidaySeason()` via `process.env.NEXT_PUBLIC_HOLIDAY_PREVIEW` (only read when `process.env.NODE_ENV !== 'production'`, accepting `'christmas' | 'tet' | 'mid-autumn' | 'halloween' | 'none'`).
- This lets developers and automated Playwright visual checks inspect all 4 seasons + non-season locally without touching system clocks, adding production UI clutter, or exposing debug parameters in production builds.

---

## Designer Calls Made (Reviewable by User)

- **No user Settings toggle:** Seasonal decorations stay automatic by Vietnam calendar (no extra preference toggle or DB column).
- **Palette during holidays:** Auth backdrop, Dashboard Hero card, and Wallets summary banner adopt each holiday's atmospheric sky palette during active festival dates, while sidebar/buttons/charts/cards keep the user's chosen accent color & dark/light mode. Outside holidays, everything reverts cleanly to the user's accent color.
- **Dev preview mechanism:** Non-production `NEXT_PUBLIC_HOLIDAY_PREVIEW` env override only (zero debug UI exposed in production).
- **Safe-area CSS variable fallback:** Use `max(env(safe-area-inset-*), var(--monetra-safe-*, 0px))` so Expo WebView works identically on both iOS and Android without double-padding.

---

## What's Left to the Builder

- Exact image generation prompts and iterative regeneration until all 8 `.webp` scenes meet visual quality, zero-text, and composition safe-zone standards.
- Exact `sharp` resize/quality settings to balance crisp Retina sharpness with the ~40–90 KB/file target.
- Exact CSS keyframe timings, particle coordinates/counts (recommend ~12–22 lightweight elements per scene so animations stay smooth at 60fps on mobile), and scrim opacity stop percentages tuned by live browser inspection.
- Exact fine-tuning of `BrandLogo` width (`w-28` vs `w-30`) and `AppShell` sidebar header padding (`px-4` vs `px-5`) + `BrandSeasonalEmblem` pixel offsets based on rendered DOM measurements in both light and dark modes.
- Exact component splitting (e.g., placing seasonal metadata/assets map in a dedicated `src/lib/holiday-theme.ts` and ambient particle overlays in `src/components/holiday-particles.tsx` so `hero-decoration.tsx` stays modular and maintainable).

---

## Testing & Verification Plan

1. **Unit Tests (`pnpm test:unit`):**
   - Keep all existing `tests/unit/holiday-season.test.ts` Vietnam calendar tests passing.
   - Add unit tests for `NEXT_PUBLIC_HOLIDAY_PREVIEW` dev override behavior (honored outside production, ignored in production, `'none'` returns `null`, invalid values fall back to calendar).
   - Add unit tests for seasonal theme config completeness (all 4 `HolidaySeason` values map to valid assets, gradients, greetings, and badge tones).
   - Add unit tests for `apps/mobile/src/chrome-bridge.ts` (`parseChromeMessage` origin validation, hex color validation, status bar style validation, oversized/malformed payload rejection).
2. **Static Checks:**
   - `pnpm typecheck` (root web app) and `pnpm --dir apps/mobile typecheck` (mobile app)
   - `pnpm lint`
   - `pnpm build` (verifying static WebP asset imports & Next.js production bundle succeed cleanly).
3. **Live Visual Verification (Playwright / Browser Screenshots):**
   - Capture and inspect screenshots across **all 4 seasons (`christmas`, `tet`, `mid-autumn`, `halloween`) + non-season (`none`)**:
     - Mobile (`390×844`) & Desktop (`1280×800`) `/login` (both light & dark mode).
     - Mobile (`390×844`) & Desktop (`1280×800`) Dashboard `/` Hero Wealth Card (both light & dark mode).
     - Mobile (`390×844`) & Desktop (`1280×800`) Wallets `/wallets` Total Balance Banner (both light & dark mode).
   - Verify **BrandLogo** side-by-side in Light Mode vs Dark Mode inside the `268px` desktop sidebar and mobile top bar: measure bounding boxes via DOM script to confirm identical width/height and zero overlap with `PrivacyToggleButton`.
   - Verify `prefers-reduced-motion: reduce` disables seasonal particle animations cleanly.
