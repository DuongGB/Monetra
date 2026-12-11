# User-selected notification time verification

Date: 2026-12-11

Implemented the approved `2026-12-11-user-notification-time-design.md`: account-wide HH:mm delivery time, default 00:00 Vietnam time, always summarizing yesterday's complete calendar day and comparing with the preceding complete day. Browser/native permission remains per-device and independent of saving the time.

## Verified

- Full unit/integration run: **270 tests passed, 46 files** (205 unit, 65 integration).
- Web and mobile TypeScript checks passed.
- Repository ESLint passed.
- Next.js production build passed after allowing access to the existing Google Fonts downloads. No font/product configuration was changed to bypass the build.
- All **4 browser scenarios passed** (18.9 seconds), covering default/save/reload, privacy preserving time, failure recovery, unavailable Expo Go, failed device status, and a delayed initial device check during a time save. Desktop 1440 × 1100 and mobile 390 × 844 screenshots were inspected.
- Migration `0010_user_notification_time.sql` applied only to the verified, distinct disposable local test database. The normal app database and production database were not migrated by this session.

## Independent review

One fresh reviewer identified four Important findings. Each was reproduced before fixing:

1. First-device enablement and the schedule were separate transactions. A tick between them could clear the next due instant permanently. Registration and schedule initialization now share the settings lock and transaction; a forced advisory-lock interleaving test fails before and passes after the fix.
2. A snapshot committed after a page statement started could be invisible to its ordinary SELECT even though its conflict prevented insertion. The cursor could advance without queueing devices. A no-op conflict update now returns the immutable snapshot ID, including under Read Committed conflicts. The forced concurrent snapshot test fails before and passes after the fix, preserving existing totals.
3. Receipt updates could block on locks without a timeout before any sends. Receipt reservations now skip locked rows, all worker transaction stages have statement/lock budgets, sends precede receipt polling, and receipt failure leaves work for a later tick. The held-receipt-lock test fails before and passes after the fix.
4. Saving time invalidated an outstanding device check through a shared request counter. Device and preference generations are now independent. The delayed native-status browser regression fails before and passes after the fix.

The full unit/integration suite is green after this fix pass; no second review was dispatched. There were no deferred minor findings.

## Scope and release limits

Work remains in the existing dev checkout. Legacy snapshots are retained as version 1, with complete-day version 2 snapshots separate; device/report-day delivery uniqueness spans both, preventing duplicate historical attempts.

The default Vercel daily cron entry was removed. The shared endpoint requires the external minute scheduler described in `docs/daily-summary-notifications.md`. No external account/job was created, no deployment was published, and live scheduler timing or real-device notification delivery was not verified. Those checks require configured credentials, the production deployment, and opted-in devices. Mocked provider acceptance and browser tests are not proof of live banner delivery.

Runtime workaround: the default Node shim in the execution environment had no selected version, so checks used the installed Node 24.21.0 executable and a process-local PATH. No machine-wide Node configuration was changed. Next dev automatically added temporary build paths to tsconfig during checks; those generated additions were removed before finishing.

The managed Playwright web-server teardown hung in this Windows execution environment after successful assertions. Final browser verification used the same test suite with an independently managed server against the test database, and the test command exited successfully. A cold-server repeat also exposed an existing registration-fixture hydration timing issue; the warmed-server run passed all four scenarios without changing registration product code.
