# Page Navigation Requests Implementation Plan

**Goal:** Preserve visited page cache entries after saving display and transaction defaults.

**Architecture:** Continue persisting preferences through the authenticated settings action and updating client state from its response. Remove root layout invalidation only from that action.

**Tech Stack:** Next.js App Router, React, TypeScript.

**Spec:** [Approved design](../specs/2026-12-11-page-navigation-requests-design.md).

## Constraints

Keep the existing 60-second dynamic page cache and financial mutation invalidation. Preserve unrelated notification work in the working tree. Do not create a second cache.

The user's follow-up extends this scope to notification API reads on Settings remounts. The page cache does not retain these component fetch results, so use a bounded account-scoped cache for them; preserve the existing notification consent and delivery behavior.

## Task 1: Preserve navigation cache on preference saves

- [x] Remove the `next/cache` import and root layout invalidation in `src/features/settings/actions.ts`; document why preference saves rely on the shared provider.
- [x] Run TypeScript, targeted lint, and existing settings and transaction action unit checks.
- [x] Review the change for persistence, authentication, error handling, and financial invalidation regressions. Record browser validation limits.

## Review focus

Preference saves must return canonical persisted values. Failed saves must retain existing error handling. Financial edits must still invalidate cached data. Hard reloads must continue loading persisted preferences. First visits and cache expiry can still fetch pages.

## Results

- TypeScript and targeted ESLint passed.
- Existing settings schema and transaction action unit tests: 2 files, 12 tests passed.
- Checks ran using the installed Node v24.21.0 executable directly because the default Node shim has no active version configured.
- Source review confirms only preference-save invalidation was removed; financial action invalidation remains intact.
- Follow-up review found that clearing a saved default wallet reused its stale server value. The layout now passes the independent last-used wallet to the shell, which resolves the effective default from current preferences.
- Added `tests/e2e/navigation.spec.ts`; reproduced the wallet defect before fixing it, then passed the browser test in development and production.
- The production test with `MONETRA_TEST_PRODUCTION=1` verifies zero Overview page-data GET requests on return from Settings, persistence across reload, and updated totals after a financial mutation.
- Production build, final TypeScript, targeted ESLint, and the 12 existing unit tests passed. Temporary build output, test configuration, and generated TypeScript include changes were removed.

## Task 2: Reuse notification settings on return to Settings

- [x] Add `settings-cache.ts` with account-scoped settings and device results, a 60-second lifetime, shared pending requests, mutation updates, and protection against stale responses.
- [x] Integrate the cache with the notification card and account/sign-out lifecycle. Preserve focus/native readiness refreshes and existing independent settings/device error handling.
- [x] Extend the browser regression to return to Settings before and after a notification save and assert no repeat notification requests.
- [x] Verify with 19 notification unit tests, six navigation/notification browser tests in development, and a production build and navigation browser test. Production assertions cover both directions of page navigation, saved settings, and financial mutation refreshes.
