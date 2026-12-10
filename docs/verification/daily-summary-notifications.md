# Daily summary implementation verification

Implemented on `feature/notification`, starting from `498d119`, against the approved design and native execution plan. No deployment, live scheduler activation, production migration, or platform account configuration was performed.

## Checks

- All 197 unit tests passed (30 files).
- All 52 integration tests passed (13 files), using the distinct disposable local `monetra_test` database.
- Browser consent/privacy E2E passed on Chromium; screenshots inspected at 1440 × 1100 and 390 × 844.
- Web and mobile TypeScript checks passed; application lint passed.
- Isolated Next.js production build passed, including all notification routes.
- iOS and Android JavaScript exports passed after review fixes.
- Browser visual evidence and its local integrity receipt are in `test-results/notifications-evidence.json`; the permission denial in E2E was simulated.

Web Push keys and `CRON_SECRET` are not configured locally. Native device credentials, physical-device delivery and a configured deployment's real 23:59 timing remain unverified release prerequisites. JavaScript exports and mocked provider acceptance do not prove OS banner delivery.

## Independent review and fixes

One independent reviewer examined the complete implementation. Three Critical and six Important findings were addressed in one fix pass, with regression failures observed before verification:

1. Lost browser binding: release a surviving subscription before treating the new account as disabled.
2. Revocation/submission race: hold a registration lock through final validation and provider submission; complete the ledger after releasing that lock.
3. Stale native status: use owner/active/revision-checked reconciliation rather than a consent-granting upsert.
4. Browser rotation: atomically replace its endpoint/keys under the existing consent revision; a regression test fails when this reconciliation is removed.
5. HTTP phone preview: use a compatible request correlation ID when secure-context `randomUUID` is unavailable.
6. Notification taps: signal authenticated report readiness independently of external token refresh, after checking account binding.
7. Late receipts: poll unresolved receipts outside the send window using bounded hourly work.
8. Work deadlines: set-based page persistence and four-at-a-time claims leave untouched work pending rather than preclaiming 200 sends.
9. Retry reporting/timing: query outstanding ledger work, use completion time for backoff, and honor numeric/HTTP-date Retry-After on retryable Expo responses.

The reviewer declined live-device/scheduler judgment because those explicitly require release credentials and devices; this remains a release prerequisite, not a passing check. No second reviewer was dispatched after the fix pass; regression tests, the full suites, browser verification and builds verified the fixes.

Deferred minor: the browser worker ignores malformed payloads and uses the supplied body for valid test notifications instead of a locally fixed generic fallback. Expired notifications remain suppressed. This does not change the normal server-generated daily summary flow.

## Implementation decisions and tradeoffs

- Worktree creation was denied by the sandbox, so implementation used the existing feature branch. This keeps changes visible in the shared checkout but does not isolate concurrent edits.
- Local executor helper paths were stale. The installed workspace helper and equivalent local bookkeeping were used; this changes no product behavior and requires care in recording task completion.
- Targeted tests used the direct Vitest runner because this package-manager launcher's script separator selected the full project instead of only the named file. This changes verification commands, not application behavior.
- A possession-based authenticated release endpoint permits cleanup after a local registration ID/account binding is lost without revealing the prior owner. Subscription possession can deactivate that destination, just as it can be used to register it.
- `MONETRA_BUILD_DIR` isolates verification/build artifacts from the user's running development server. Its default remains `.next`; configured output directories must be dedicated to Next.js.
- Application lint excludes ignored execution/build artifacts and local agent skill scripts. Those helper scripts are outside the application lint gate.
- Revision-checked reconciliation and a cached confirmed native token prevent stale refreshes from granting consent and preserve cleanup when permission/provider access is unavailable. Conflicts can require another explicit enable action.
- Guarded sends use four connections in the six-connection production pool, and set-based pages replace large sequential/preclaimed batches. This leaves capacity for interactive revocation and completion; real deployment throughput still needs measurement.
- Hourly receipt checks use a bounded 24-hour lookback so late accepted tickets can be resolved while the fixed one-hour summary send window remains closed. The documented scheduler capability is still required.

See [release setup](../daily-summary-notifications.md) for required secrets, credentials, migrations and live verification.

## Mobile status follow-up

Settings now shows an explicit enabled/off/blocked/unknown status. The native bridge distinguishes Expo Go, missing project configuration and unsupported devices, instead of displaying one generic unavailable message. Expo Go shows that push is not enabled and requires an installed development/release build; a code change cannot add remote-push support to Expo Go itself.

Verified 203 unit tests, web/mobile type checks, targeted lint, both platform JavaScript exports, and two browser E2E scenarios. The new mobile E2E simulates the Expo Go bridge response and verifies its visible explanation and disabled enable control at 390 × 844; it is not a physical-device push test. The prior browser consent/privacy scenario still passes. No server queries or migrations changed in this follow-up. Local app database migrations 0008 and 0009 were applied during the preceding missing-table fix.

## Hobby deployment follow-up

The original minute-by-minute retry and hourly receipt entries were rejected by Vercel Hobby during deployment. `vercel.json` now retains only the daily `59 16 * * *` entry. The worker's cutoff, expiry, authentication and delivery logic remain unchanged. Hour-level Hobby timing can result in a no-op outside the allowed send window; the full 23:59/retry/receipt requirement still needs an external scheduler or a suitable Vercel plan. Deployment compatibility must not be reported as verified live notification timing.
