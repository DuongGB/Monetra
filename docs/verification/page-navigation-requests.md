# Page navigation optimization review

Reviewed against HEAD `01c7bbdd336f224e8667730e8143b6f33ff65a00` on 2026-12-11. Scope: navigation optimization only; unrelated notification changes excluded.

## Standards

The independent standards review found no documented-standard violations or supported code smells in the original scoped diff.

## Spec

The independent spec review found:

1. A P2 wallet selection regression: clearing a saved default could reuse the old default from the mounted layout. Fixed by passing the last-used wallet independently and resolving it against live preferences in the shell.
2. Missing browser validation. Closed with a browser regression test using an isolated local test account, cleaned up afterward.

## Evidence

- The new browser test failed on the old wallet fallback and passed after the fix.
- The test passed against the existing development server.
- An isolated production build and server on port 3100 passed the test with `MONETRA_TEST_PRODUCTION=1`, asserting no Overview RSC GET requests on immediate return from Settings after a preference save.
- The same test verified persisted automatic wallet selection after a full navigation and updated Overview totals after saving a new transaction.
- Production build, final TypeScript, targeted ESLint, and 12 existing settings/transaction unit tests passed.
- The build initially could not fetch Google Fonts within the restricted environment; rerunning with approved network access succeeded.
- Temporary build files and generated TypeScript configuration changes were removed; the existing development server was left running.

The zero-request assertion applies to revisiting the seeded Overview page within the existing cache lifetime. First visits, cache expiration, and financial edits can still request data. Development mode is excluded from the zero-request assertion.

## Follow-up: Settings remount requests

The user reported that returning to Settings still called the API. The original test checked the opposite navigation direction. The notification card's effect fetched settings and checked device registration on every mount, even when the Settings page itself was cached.

Added a 60-second cache for successful settings/device reads, scoped to the current account and device client. Concurrent reads share the pending request. Settings saves replace the cached value; older reads cannot overwrite a save. Device actions invalidate status. Account changes and sign-out clear data. Browser focus and native readiness still request fresh state.

Verification:

- 19 notification unit tests passed, including expiry, deduplication, failures, save/read races, account isolation, and device client changes.
- All six navigation and notification browser tests passed in development, covering notification consent, native unavailability, delayed device checks, and local previews.
- Production build and the expanded navigation browser test passed. Returning to Settings caused zero notification API requests and zero Settings page-data GETs, both before and after changing the notification time.
- The expanded browser test also verified preserved saved time, automatic wallet selection, reload persistence, and updated financial totals after saving a transaction.
- TypeScript and targeted ESLint passed. Temporary production files were removed after verification.
