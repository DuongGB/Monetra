# Daily Summary Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Send opted-in users phone and browser push notifications of daily income and expenses compared with yesterday at 23:59 Vietnam time.

**Architecture:** Persist one daily snapshot per account, then deliver through independent Expo and Web Push adapters using a durable delivery ledger. An authenticated scheduled worker discovers eligible registrations and drains bounded batches. The existing website Settings controls device registration; the Expo WebView bridges native permission and token operations.

**Tech Stack:** Existing Next.js 16.5, React, Drizzle/Postgres, date-fns and Expo 58; add `web-push` with TypeScript declarations, and SDK-compatible `expo-notifications`, `expo-constants`, and `expo-device`. Use native HTTPS for controlled Web Push transport and Expo's push HTTP API for native delivery.

**Spec:** `docs/superpowers/specs/2026-12-10-daily-summary-notifications-design.md`

## Global Constraints

- Use Vietnam time (`Asia/Ho_Chi_Minh`). Schedule server dispatch for 23:59 (16:59 UTC).
- Today's range is [local midnight, cutoff); yesterday's range is its full local calendar day. Transfers do not count as income or expense.
- All wallets count, including historical transactions in archived wallets. Zero-transaction days still send.
- Email, an in-app notification inbox, configurable time/timezone, and a mobile rewrite are excluded.
- Existing users receive nothing until they enable notifications on a device. No automatic permission prompt on sign-in.
- Amount differences are required; omit percentages. Equal values say `khÃ´ng Ä‘á»•i`.
- Hidden financial body: `Tá»•ng káº¿t thu chi hÃ´m nay Ä‘Ã£ sáºµn sÃ ng.`
- Retry definite transient failures until 00:59 Vietnam time on the following date; never blindly retry ambiguous submissions.
- No purchases, deployment, production migration, or credential changes are implicit in executing this plan. Document unavailable release prerequisites.
- Read installed Next.js guides and current Context7 documentation before using new APIs. Expo SDK 58 docs were not indexed; verify installed package compatibility.

## Review Focus

1. A job running after midnight must retain the preceding day's cutoff and report link (Task 1 and Task 4).
2. A shared device changes accounts while an old send is queued: invalidate old registration ownership before sending (Task 2 and Task 4).
3. A push service accepts a send but its response is lost: no automatic duplicate submission (Task 3 and Task 4).
4. A permitted endpoint resolves to an internal IP or redirects there: no internal request (Task 3).
5. A cold-start notification tap arrives before login/WebView readiness: preserve a safe date target, never expose another account's report (Task 6).

## Files and responsibilities

- `src/features/notifications/`: `contract.ts` for serializable types/bridge messages, `summary.ts` for date/copy rules, `schema.ts` for validation, `repository.ts` for registrations/settings, `delivery-repository.ts` for runs/snapshots/claims, `service.ts` for authenticated operations, `worker.ts` for dispatch, `http.ts` for route security, `client.ts` for device operations, `browser-client.ts` for browser permissions, `native-client.ts` for bridge requests, `components/notification-settings-card.tsx` for Settings.
- `src/features/notifications/providers/`: `types.ts`, `web-push.ts`, `endpoint.ts`, `expo.ts` isolate delivery and network safety.
- `src/db/schema/notifications.ts`, its export in `src/db/schema/index.ts`, and the next available generated `drizzle/*` migration store this feature. Do not assume a migration number remains free.
- `src/app/api/notifications/{settings,registrations,test}/route.ts` and `src/app/api/notifications/registrations/[id]/route.ts` expose account/device controls; `src/app/api/cron/daily-summary/route.ts` runs scheduled work.
- `public/monetra-push-sw.js` handles browser pushes/clicks without caching financial pages.
- `apps/mobile/src/notifications.ts` handles the native SDK; `apps/mobile/src/notification-bridge.ts` validates bridge messages and destinations; `apps/mobile/src/website.tsx` wires the bridge; `apps/mobile/App.tsx`, `apps/mobile/app.json`, `apps/mobile/eas.json` configure native delivery/builds.
- Modify existing Settings composition and `src/components/app-shell.tsx` for enablement and sign-out cleanup. Keep notification privacy settings separate from `UserPreferencesDto`.
- Tests follow current Vitest unit/integration projects and Playwright setup. Mobile pure helper tests live under `tests/unit/` and import mobile helpers by relative path.

## Shared contracts

Define in `contract.ts` (all dates on the wire are strings):

- `SummaryTotals = { income: number; expense: number }`.
- `DailySummary = { day: string; cutoff: string; today: SummaryTotals; yesterday: SummaryTotals }`.
- `PushMessage = { title: string; body: string; data: { kind: 'daily-summary'; day: string } | { kind: 'test' }; tag: string; expiresAt: string }`. No client-provided URL or user ID in the payload.
- `RegistrationInput = { platform: 'web'; endpoint: string; keys: { p256dh: string; auth: string } } | { platform: 'expo'; token: string; os: 'android' | 'ios' }`.
- `RegistrationDto = { id: string; platform: 'web' | 'expo'; active: boolean; revision: number }`. Revision increments when ownership, token/subscription data, or active state changes.
- `NotificationSettings = { hideAmounts: boolean; webPushPublicKey: string | null; nativeAvailable: boolean }`.
- `DeviceStatus = 'unsupported' | 'prompt' | 'denied' | 'disabled' | 'enabled' | 'unavailable'`.
- Native requests: `{ channel: 'monetra-notifications'; requestId: string; action: 'status' | 'enable' | 'disable' }`; responses echo channel/requestId with `{ status: DeviceStatus; token?: string; os?: 'android' | 'ios' }` or a safe error. Never include authentication secrets.

### Task 1: Implement daily summary rules

**Files:** Create `contract.ts`, `summary.ts`; test `tests/unit/notification-summary.test.ts`.

**Interfaces:** Produce `getSummaryWindow(day: string): { start: Date; cutoff: Date; previousStart: Date; previousEnd: Date; expiresAt: Date }`, `getDueSummaryDay(now: Date): string | null`, `getSummaryReportPath(day: string): string`, and `formatSummaryMessage(summary: DailySummary, hideAmounts: boolean): PushMessage`.

- [x] Write failing tests pinning boundaries and content:

```ts
expect(getSummaryWindow('2026-12-10').cutoff.toISOString()).toBe('2026-12-10T16:59:00.000Z');
expect(getSummaryWindow('2026-12-10').previousStart.toISOString()).toBe('2026-12-08T17:00:00.000Z');
expect(getDueSummaryDay(new Date('2026-12-10T17:30:00Z'))).toBe('2026-12-10');
expect(getDueSummaryDay(new Date('2026-12-10T17:59:00Z'))).toBeNull();
expect(getSummaryReportPath('2026-12-10')).toBe('/reports?preset=custom&from=2026-12-10&to=2026-12-10');
```

Add invalid-date, month/year rollover and before-cutoff cases; assert 500000 versus 400000 says `tÄƒng 100.000`, 200000 versus 250000 says `giáº£m 50.000`, zero versus zero says `khÃ´ng Ä‘á»•i`, hidden body exactly matches Global Constraints and contains no totals.
- [x] Run `pnpm test:unit -- tests/unit/notification-summary.test.ts`; expect missing-module/export failure.
- [x] Implement the contracts and pure helpers using existing date/money conventions. Validate real calendar dates, build trusted report paths, and use a stable per-day tag.
- [x] Repeat the command; expect all assertions to pass.
- [x] Commit only Task 1 files with message `feat: define daily notification summary rules`.

### Task 2: Persist opt-ins and expose authenticated device controls

**Files:** Create notification DB schema, `schema.ts`, `repository.ts`, `service.ts`, `http.ts`, and account/device API routes above. Modify schema exports and `tests/helpers/db.ts`; generate migration. Test `tests/integration/notifications.integration.test.ts` and `tests/unit/notification-routes.test.ts`.

**Interfaces:** Produce `registerDevice(userId: string, input: unknown): Promise<RegistrationDto>`, `disableDevice(userId: string, id: string): Promise<void>`, `getNotificationSettings(userId: string): Promise<NotificationSettings>`, `setHideAmounts(userId: string, hidden: boolean): Promise<void>`, `getRegistration(userId: string, id: string): Promise<RegistrationDto | null>` and `reserveTestSend(userId: string, id: string, now: Date): Promise<boolean>`.

- [x] Write failing integration tests named `registration_is_unique_and_reassignment_increments_revision`, `cannot_disable_other_accounts_registration`, `test_send_is_atomic_and_limited_to_once_per_60_seconds`, and `deleting_account_cascades_notification_data`. Assert a new account has hidden amounts false and no active registration. Route tests assert missing session is 401, foreign Origin is rejected, and client user IDs cannot select ownership.
- [x] Run the two targeted test files in their respective projects; expect missing implementation failures. Use only `TEST_DATABASE_URL` for integration work.
- [x] Add `notification_settings` (user PK/FK, hideAmounts), `notification_registrations` (UUID PK, user FK, platform, unique destination digest, subscription/token, revision, enabledAt, active, lastTestAt, timestamps). All account FKs cascade; no tokens in DTOs/logs. Validate bounded strings, actual subscription keys and native token format against current docs. Digest exact endpoint/token, preserving case-sensitive paths. Reassignment increments revision and updates enabledAt; never let prior-owner delivery records become new-owner records.
- [x] Implement `GET/PATCH /api/notifications/settings`, `POST /api/notifications/registrations`, and `GET/DELETE /api/notifications/registrations/[id]`. Reuse existing session/origin/error conventions without expanding mobile-specific API contracts. Require JSON on mutations and send private/no-store responses. Creation is idempotent; wrong-owner lookups return 404. Settings returns only the public Web Push key and availability flags, never credentials.
- [x] Generate the migration through the existing Drizzle workflow; review SQL and apply only to a disposable test database. Update test reset for all new tables, including later run tables.
- [x] Run targeted tests and `pnpm typecheck`; expect pass. Commit Task 2 files with `feat: persist notification devices and settings`.

### Task 3: Add delivery adapters and a generic test notification

**Files:** Create provider files above and `/api/notifications/test/route.ts`; extend notification service. Modify root `package.json`/lockfile and `.env.example`. Test `tests/unit/notification-providers.test.ts` and `tests/unit/notification-endpoint.test.ts`.

**Interfaces:** In `providers/types.ts`, define `SendOutcome = { status: 'accepted'; receiptId?: string } | { status: 'retryable'; retryAfterSeconds?: number } | { status: 'invalid' | 'failed' | 'unknown' }`. Produce `sendWebPush(input: Extract<RegistrationInput, {platform: 'web'}>, message: PushMessage): Promise<SendOutcome>`, equivalent `sendExpoPush` for expo input, `getExpoReceipts(ids: string[]): Promise<Record<string, SendOutcome>>`, and service `sendTestNotification(userId: string, registrationId: string, now?: Date): Promise<void>`.

- [x] Write failing tests: acceptance, permanent invalid token/HTTP 410, explicit throttling, Expo ticket-level error despite HTTP success, invalid receipt, malformed provider response, and timeout after body submission yields `unknown`. Assert generic tests contain no totals, reserve quota atomically, and target only caller-owned active registrations.
- [x] Add endpoint tests asserting HTTPS/443 only; credentials, IP literals, localhost/private IPv4/IPv6, mixed public/private DNS answers, and redirect responses never issue a request to an internal destination. Assert the connection uses the validated address rather than a second DNS lookup.
- [x] Run `pnpm test:unit -- tests/unit/notification-providers.test.ts tests/unit/notification-endpoint.test.ts`; expect failure.
- [x] Install `web-push` and declarations. Use documented `generateRequestDetails` for encrypted requests and native HTTPS with pinned public DNS resolution, original-host TLS verification, no redirects/proxy environment inheritance, 5-second deadline and bounded response size. Use fixed Expo API destinations; do not accept arbitrary URLs. Set message TTL to remaining seconds until expiresAt. Map only definite provider rejections to retryable; ambiguous network outcomes are unknown. Accepted Expo tickets retain receipt IDs and are never resubmitted simply because receipts are pending.
- [x] Add `POST /api/notifications/test` with `{ registrationId }`, authenticated ownership checks, generic confirmation copy and the 60-second quota. Add empty/example env names `CRON_SECRET`, `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT`, and optional `EXPO_ACCESS_TOKEN`; no real secrets.
- [x] Run targeted unit tests and typecheck; expect pass. Commit with `feat: deliver browser and native push messages`.

### Task 4: Build durable daily dispatch and scheduled retries

**Files:** Create `delivery-repository.ts`, `worker.ts`, scheduled route, run/snapshot/delivery tables and generated migration. Modify `vercel.json` and test reset helper. Test `tests/integration/notification-dispatch.integration.test.ts`, `tests/unit/notification-worker.test.ts`.

**Interfaces:** Produce `runDailySummaryBatch(now?: Date): Promise<{ day: string | null; discovered: number; attempted: number; accepted: number; remaining: boolean }>` and repository `materializePage(day: string, now: Date, limit: number): Promise<{ discovered: number; complete: boolean }>`, `claimDeliveries(day: string, now: Date, limit: number): Promise<DeliveryClaim[]>`, `loadClaimMessage(claim: DeliveryClaim, now: Date): Promise<{ registration: RegistrationInput; message: PushMessage } | null>`, `completeDelivery(claim: DeliveryClaim, outcome: SendOutcome, now: Date): Promise<void>`. Define `DeliveryClaim = { id: string; userId: string; registrationId: string; registrationRevision: number; attemptId: string }` in the delivery repository; keep persistence row types local.

- [x] Write failing integration tests proving snapshots count only the owner, include archived-wallet history, exclude transfers and occurrence timestamps at/after cutoff, and remain unchanged on retry/backdated edits. Use one consistent aggregate statement for both ranges. Assert duplicate invocations create one snapshot/user/day and one delivery/registration/day.
- [x] Add worker tests with fake clock/provider: after-midnight date remains Dec 10; revoked/reassigned registrations suppress old sends; privacy changed after snapshot hides the body; accepted/unknown results are not retried; stale submitting claims become unknown; explicit transient failures retry with bounded delay; no sends at/after 00:59. Assert a crash before committing a claim does not lose pending work, and persisted attempts prevent replaying stale results onto a newer claim.
- [x] Run both targeted files; expect failure.
- [x] Add `notification_runs` keyed by day with discovery cursor and completion state; `notification_snapshots` keyed by user/day with fixed cutoff and four totals; `notification_deliveries` keyed by registration/day with user/snapshot reference, captured registration revision, attempt ID, status, nextAttemptAt, receipt ID and timestamps. Retain account cascade FKs, indexes for due work and numeric money representation consistent with existing reports.
- [x] Materialize in keyset pages of 200 registrations under a locked run row. Select only active registrations enabled by cutoff, store each snapshot once, insert deliveries idempotently, and advance cursor in the same transaction. Newly enabled registrations wait until next day. On account reassignment, captured revision prevents any pending old-owner delivery. Capture totals consistently in one aggregate query using existing report scope semantics.
- [x] Claim due pending/retryable rows with database row locking; commit `submitting` and a fresh attempt ID before external I/O. Re-read current account ownership, active state, revision and privacy before formatting/submission. Complete by matching attempt ID. Submitting records older than two minutes become unknown, without resubmission. Retry explicit transient responses after 1, 5, then 15 minutes, respecting a longer provider Retry-After and the deadline. Invalid destinations deactivate; accepted Expo submissions poll receipts on later invocations without resending.
- [x] Bound each invocation to 45 seconds of work, at most 200 discovered and 200 delivery attempts, concurrency 10, and 5-second provider deadlines. Subsequent minute ticks resume cursor/due rows, rather than depending on in-process timers. Return counts only, no financial/token logs. Include remaining backlog in operational output; the dispatch window is finite and excess volume requires measured capacity changes before release.
- [x] Implement Node-runtime `GET /api/cron/daily-summary` with fail-closed CRON_SECRET authorization. Choose Vercel Pro-compatible schedules `59 16 * * *` and `* 17 * * *` for that same route; window checks suppress the final 17:59 tick. This is a configuration prerequisite, not permission to upgrade/purchase a plan. Preserve existing `vercel.json` fields. If deployment is Hobby, leave live activation outstanding until a minute-level scheduler is configured; do not replace 23:59 with its hour-wide window.
- [x] Generate/review/apply migration only in test DB; run targeted tests plus typecheck. Commit with `feat: schedule durable daily summary dispatch`.

### Task 5: Add browser opt-in, service worker and sign-out cleanup

**Files:** Create `browser-client.ts`, `native-client.ts` (typed bridge transport only), `client.ts`, notification Settings card and `public/monetra-push-sw.js`. Modify existing `settings-view.tsx` and `app-shell.tsx`. Test `tests/unit/notification-client.test.ts`, `tests/unit/notification-service-worker.test.ts`, `tests/e2e/notifications.spec.ts`.

**Interfaces:** Produce browser/native clients implementing `getStatus(): Promise<DeviceStatus>`, `enable(): Promise<void>`, `disable(): Promise<void>`, `sendTest(): Promise<void>`. `client.ts` exports `getNotificationDeviceClient(): NotificationDeviceClient` and `prepareNotificationSignOut(): Promise<void>`; select native transport inside the trusted shell, browser transport otherwise. Native transport is unavailable until a handshake from Task 6 succeeds.

- [x] Write failing tests: permission requested only after explicit click; denied/unsupported states don't POST registration; enabled status requires server registration; server failure doesn't show success; disabled IDs are scoped to current account; sign-out rejects and retains session if server deactivation fails. Mock an already enabled browser whose permission was revoked and assert reconciliation deactivates its registration when reachable, with a visible retry state on failure.
- [x] Service worker tests run its script in a fake worker environment: valid push displays title/body/tag; test pushes display generic copy; malformed payloads never open arbitrary URLs; clicks focus/navigate same-origin clients or open the validated report path. Use waitUntil for asynchronous work; do not cache app/API data. Test expired push suppression and generic fallback rather than displaying malformed financial content.
- [x] Run targeted unit files; expect failure.
- [x] Implement consent-driven service worker registration and PushManager subscription with the public key; reuse an existing subscription. Store only current-account registration ID locally, reconcile it through the authenticated GET, and register token changes after established consent. Do not prompt or opt back in merely because a user visits/signs in. Disable server registration before local unsubscribe; clean up a newly created local subscription if server registration fails. Detect unsupported contexts and WebView separately.
- [x] Insert Settings card following current card/button/accessibility styles: exact fixed schedule, enable/disable/test, denied instructions, unsupported/native-app guidance, hide-amounts toggle saved account-wide. Disable duplicate actions while pending. Implement request-correlated bridge timeouts and safe error states for `native-client.ts`, never a browser push fallback inside the native shell.
- [x] Call `prepareNotificationSignOut()` before existing auth sign-out; stop sign-out and show a retry error on failure. On success clear local registration/bridge state. Verify notification data is cascaded by existing account deletion.
- [x] Run targeted unit tests and `pnpm test:e2e -- tests/e2e/notifications.spec.ts`; expect no permission prompt on page load, explicit enable flow, hide toggle and fail-safe sign-out. Inspect desktop/mobile Settings at current breakpoints; run typecheck. Commit with `feat: add browser notification opt-in controls`.

### Task 6: Integrate native permission, registration and tap navigation

**Files:** Create `apps/mobile/src/notifications.ts`, `apps/mobile/src/notification-bridge.ts`, `apps/mobile/eas.json`; modify `apps/mobile/src/website.tsx`, `apps/mobile/App.tsx`, `apps/mobile/app.json`, mobile package/lockfile, mobile `.env.example` and README. Test `tests/unit/mobile-notification-bridge.test.ts` and `tests/unit/mobile-notification-navigation.test.ts`.

**Interfaces:** Produce native `getNativeNotificationStatus(): Promise<DeviceStatus>`, `enableNativeNotifications(): Promise<{ token: string; os: 'android' | 'ios' }>`, `disableNativeNotifications(): Promise<void>` (local consent state), `handleNotificationBridgeMessage(raw: string, currentUrl: string, trustedOrigin: string): Promise<string | null>` (validated JSON response), and `notificationReportPath(data: unknown): string | null`. Bridge status reports a rotated token only for a previously consented installation; the website performs authenticated reconciliation.

- [x] Write failing pure-helper tests for malformed/oversized JSON, unknown channels/actions, non-top-frame or foreign-origin pages, callback injection, mismatched request IDs and invalid report dates. Assert native messages never contain session cookies/user-selected IDs. Add cold/warm tap state-machine tests: pending target survives WebView load, invalid targets drop, login is required, and a different account signing in does not inherit a previous account's pending target (discard on explicit sign-out/account change).
- [x] Run targeted unit files; expect failure.
- [x] Fetch current SDK-specific Expo notifications/build docs; install SDK-compatible packages using Expo's installer. Add notification plugin, stable explicit Android package/iOS bundle identifiers derived from project ownership at release setup, notification icon using existing brand assets, and environment-driven EAS project ID. Missing configuration yields unavailable status and documentation, not a fabricated live project identity. Add a development-client build profile and production profile; keep existing Expo Go preview usable for non-push features.
- [x] Implement permission and Android channel setup on user action, native token retrieval, foreground banner policy, and OS permission/token reconciliation on resume without prompting. Keep local device consent through app restarts; disable clears it. Forward native responses only into the trusted current top-level origin through a fixed event handler with JSON serialization, never executable payload callbacks.
- [x] Wire WebView onMessage/top-level navigation validation and native-ready handshake. The web client POSTs tokens using its existing authenticated session. Correlate responses, reset pending requests on navigation/sign-out, reject foreign origins, and prevent browser registration inside the shell. On resume, reconcile only the currently authenticated opted-in device; don't restore an old account registration automatically.
- [x] Handle last response at startup plus response listeners; queue validated date navigation until the trusted WebView is ready. Construct only `/reports?preset=custom&from=DAY&to=DAY`. For a signed-out cold start retain the safe pending date until login, with no financial data in the bridge. Clear stale targets on account change. Remove listeners on unmount.
- [x] Run mobile helper tests, `pnpm --filter @monetra/mobile typecheck`, `pnpm --filter @monetra/mobile export:ios`, and `pnpm --filter @monetra/mobile export:android`; expect pass. Document real-device development-build checks separately from Expo Go preview. Commit with `feat: enable native daily summary push notifications`.

### Task 7: Verify the complete feature and document release setup

**Files:** Create `docs/daily-summary-notifications.md`; update `.env.example`, mobile README and relevant deployment validation tests only where required. Extend notification integration/E2E tests for the whole flow.

**Interfaces:** Consume Tasks 1â€“6; no additional product behavior.

- [x] Add a failing end-to-end service integration scenario: opted-out account untouched; web and native registrations for one account receive identical snapshot totals; privacy removes totals for both; failed destination doesn't block the other; sign-out/account deletion prevent subsequent work. Assert worker logs/responses contain neither tokens nor financial bodies.
- [x] Run the scenario against the disposable test DB; confirm it fails for any remaining integration gaps, then fix only those gaps.
- [x] Write a setup guide for Web Push keys/contact, CRON_SECRET, production HTTPS, selected minute-level scheduler and finite batch capacity, Expo project/build identity, Android FCM and iOS APNs credentials, optional Expo access protection, and test build installation. Include safe secret storage, key rotation/re-enrollment, monitoring accepted/unknown/failed/backlog counts, and scheduler rollback by disabling its invocations. Use placeholder values, never `.env` secrets.
- [x] Run `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`, affected notification/settings/reports integration tests, the notification E2E file, mobile checks from Task 6, and `pnpm build`. Record any pre-existing failures separately; don't broaden unrelated code changes to mask them.
- [ ] With configured test credentials/devices, send generic test pushes and one controlled daily dispatch: desktop browser with tab closed; Android and iOS native development/release builds in background; cold and warm taps; permission denied; sign-out and changed-account flow. Check the 23:59 scheduler in a non-production test deployment without notifying real users. Record observed provider acceptance versus actual device display. If credentials/devices are unavailable, report these exact live checks as outstanding rather than marking them passed.
- [x] Check the final diff against every spec section, confirm no secrets, production data changes or unauthorized account configuration, and commit the guide/integration fixes with `docs: document daily notification release and verification`.

## Self-review

Coverage: summary/date/copy rules (1); authenticated settings, lifecycle and cascades (2, 5, 6); both providers and endpoint safety (3); snapshot consistency, bounded discovery/continuation, claims, retries/receipts and precise scheduler prerequisite (4); consent and worker clicks (5); trusted native bridge and cold/warm navigation (6); real-device evidence and release prerequisites (7). The five Review Focus cases have named tests in their owning tasks. Contracts above are the cross-task interfaces; internal row/query shapes remain implementation choices. No product code or dependencies have been changed while writing this plan.
