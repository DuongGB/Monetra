# Monetra Logo and Favicon Implementation Plan

**Goal** Fit Monetra's supplied identity into the existing logo placements and browser tabs.

**Architecture** Generate two small PNGs from the supplied artwork. Render them through `BrandLogo`, using CSS to select the light and dark treatments. Next.js publishes the square PNG as root icon metadata.

**Tech stack** Next.js App Router, `next/image`, Tailwind CSS, and Sharp for one-time asset preparation.

**Spec** [Monetra logo and favicon](../specs/2026-12-10-brand-assets-design.md)

## Implementation

- [x] Crop the source wordmark to `left: 130, top: 245, width: 1910, height: 240`, then resize it to 256 pixels wide and save it as `src/assets/monetra-wordmark.png`. Crop the ribbon to `left: 105, top: 448, width: 1046, height: 382`, then fit it within a 60-pixel transparent square and center it in a 64-pixel square at `src/app/icon.png`.
- [x] Import both PNGs in `src/components/brand-logo.tsx`. Keep the `size` and `inverted` props. Show the full wordmark on light surfaces and the ribbon beside white text on dark surfaces. Use a light tile behind the ribbon on the dark authentication gradient and expose one accessible instance of the brand name.
- [x] Run TypeScript and targeted ESLint. Check the login page at 375px and 1280px in light and dark mode. Verify the browser's icon link resolves to a 64-pixel PNG without authentication. Check that the app navigation and 404 page use the shared component.
