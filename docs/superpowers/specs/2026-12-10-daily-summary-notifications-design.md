# Daily summary push notifications

Date: 2026-12-10
Status: Builder checked; awaiting user approval

## Intent

Give users a daily reminder of how much they earned and spent, compared with yesterday, without opening Monetra. The user selected native phone push plus browser push, with sending scheduled for 11:59 PM every day. Email is excluded.

## Goals and constraints

- Send a Vietnamese daily income and expense summary to opted-in Android/iOS app installations and supported browsers.
- Use Vietnam time (`Asia/Ho_Chi_Minh`), consistent with existing reports. The schedule and timezone are fixed for this version.
- Schedule server dispatch for 23:59 (16:59 UTC). Device connectivity, permissions, focus modes, and push services determine when a banner actually appears; an exact on-screen arrival time cannot be guaranteed.
- Use existing transaction ownership and reporting semantics. All wallets count, including historical transactions in archived wallets; transfers do not count as income or expense.
- Keep the current Expo WebView app and website architecture.
- Existing users receive nothing until they enable notifications on a device. No automatic permission prompt on sign-in.

Non-goals: email, transaction-by-transaction alerts, an in-app notification inbox, configurable delivery time/timezone, budgeting advice, or rebuilding the mobile app.

Avoid misleading comparisons, cross-account delivery, repeated sends from overlapping scheduler invocations, and notification permission prompts on every visit.

## Approaches

1. **Native phone push plus browser push (selected).** One server summary calculation and delivery ledger, with separate native and web delivery adapters. Covers the existing mobile app and desktop browsers and matches the requested Messenger-style notification. Requires mobile builds, platform credentials, and browser subscription handling.
2. **Browser push only (not selected).** Less native integration, but does not provide notification delivery through the existing phone app. Phone browser support and installation requirements differ by platform.

Implementation choice proposed by the author: Expo push for native installations and standards-based Web Push for browsers. Keep providers behind small adapters; there is no need for an additional all-in-one notification vendor.

## Summary content and date rules

The scheduled instant is the cutoff: 23:59:00 Vietnam time. The report describes the day so far at that cutoff, rather than claiming to include the last minute of the calendar day. Today's range is [local midnight, cutoff); yesterday's range is its full local calendar day. Use transaction occurrence timestamps, not creation dates. Exclude future-dated transactions after the cutoff. Late or backdated edits after a snapshot do not resend that day's notification.

Create one immutable per-user snapshot when processing that date. Read both ranges consistently. Retries reuse it. Delayed processing uses the original date and cutoff, never the wall clock's new date. Historical data entered before snapshot creation can affect its totals; the app has no requirement to reconstruct database state as it existed at 23:59.

Proposed copy, using the existing currency formatting:

```text
Monetra · Tổng kết 10/12 đến 23:59
Thu 500.000 ₫ — tăng 100.000 ₫ so với hôm qua
Chi 200.000 ₫ — giảm 50.000 ₫ so với hôm qua
```

Amount differences are the required comparison; percentages are omitted to keep banners short and avoid undefined comparisons against zero. Equal values say `không đổi`. A zero-transaction day still sends a summary with zero totals. Copy says what Monetra has recorded; it does not infer unrecorded activity. Operating systems may truncate the preview, so tapping opens Reports filtered to the summary's calendar date. Reports can reflect later edits, while the delivered notification remains a snapshot.

## Permission and settings experience

Add a notification section to existing Settings using its current visual components:

```text
Thông báo tổng kết hằng ngày
23:59 mỗi ngày · Giờ Việt Nam
[Bật thông báo trên thiết bị này]
[Ẩn số tiền trong thông báo: off]
```

After successful enablement, offer `Tắt trên thiết bị này` and `Gửi thông báo thử`. The test action sends a generic confirmation without financial totals and is rate limited. Device enablement is independent: enabling a desktop browser does not silently enable a phone. Each enabled installation/browser receives one delivery attempt stream for that day's summary. Users who enable both the native app and browser on one phone may receive both; the app cannot reliably identify them as the same physical device.

Financial amounts appear in the notification by default, matching the request. Proposed privacy control: an account-level hide-amounts preference replaces the entire financial body with `Tổng kết thu chi hôm nay đã sẵn sàng.` and applies to all devices. The existing hide-balances-in-app preference remains independent and is not silently repurposed.

Only request OS/browser permission after the user selects Enable. Show denied or unsupported states and plain instructions to change device/browser settings. Do not mark notifications enabled until permission and authenticated registration succeed. Disabling a device deactivates it on the server and unsubscribes locally where supported.

## Browser delivery

Register a same-origin service worker and a browser push subscription after explicit consent. Persist subscriptions against the authenticated account. Show an OS notification from the service worker, including when the Monetra tab is closed, subject to browser/OS support. Notification clicks focus an existing same-origin Monetra window or open the date-filtered report. Accept only the intended report route and validated date, not arbitrary payload URLs.

On unsupported mobile browsers, show the native-app option instead of implying delivery is available. The mobile WebView uses native registration and does not also register browser push.

## Native delivery and account binding

Add native notification support to the Expo shell. Bridge Settings enable/disable/status requests through the trusted same-origin WebView, while registering the push token through the website's authenticated server endpoint. Never trust a client-supplied user ID or forward session secrets through the bridge. Validate bridge message shapes and the current top-level origin before acting. Native code requests permission, returns the registration token, and handles notification taps; the server binds registration to the current authenticated account.

Handle cold-start and warm-start taps, loading only the same-origin Reports date route after the WebView is ready. If signed out, require login before showing financial data. Reconcile rotated tokens, revoked permission, and account changes when the app resumes.

On sign-out, deactivate this installation/browser's registration before completing sign-out; if deactivation fails, keep the session and show a retryable error rather than leaving a financial notification registered to a signed-out shared device. Registration ownership is unique per endpoint/token and must be reassigned safely on an account switch. Account deletion removes preferences, registrations, and delivery records. Already accepted push messages cannot be recalled.

## Server data and delivery

Add a feature area for notification settings, registrations, daily snapshots, dispatch, and delivery adapters, following existing service/repository boundaries. Add migrations for account notification privacy settings, per-device registrations, per-user/date snapshots, and per-registration/date delivery records.

- Unique endpoint/token registration; delivery uniqueness on registration and summary date; snapshot uniqueness on user and summary date.
- Store registration platform, active state, timestamps, and required provider subscription fields. Treat tokens and endpoints as sensitive and omit them and financial bodies from logs.
- Register, disable, change privacy preference, and send test endpoints require a current session, ownership checks, input validation, and the project's same-origin protections. Web Push sender must reject malformed/unsafe endpoints and prevent requests to private/internal networks, including redirects and DNS resolution behavior.
- Authenticate the scheduled route with a dedicated server-only secret; fail closed if missing. No user-facing endpoint may initiate unrestricted bulk sends.
- Query active registrations in bounded pages. Persist snapshots and claims transactionally so concurrent runs cannot create competing sends. Check active registration/account/privacy again before submitting a push.
- Persist pending/submitting/accepted/failed/unknown outcomes, provider receipts where available, and attempt times. Retry definite transient failures with bounded backoff until 00:59 Vietnam time on the following date. Never send old-day catch-up summaries beyond that deadline.
- For ambiguous provider timeouts or a crash after submission, record an unknown result and do not blindly resend: exactly-once delivery across third-party push services is not guaranteed. Use stable notification IDs/tags where supported to reduce visible duplicates.
- Deactivate permanently invalid/unregistered destinations. Retry only affected destinations, never an already accepted delivery. An accepted provider submission does not prove a banner appeared.
- Use authenticated scheduled retry invocations within the retry window; do not rely on a long-running request or in-process timers. The implementation plan must select a scheduler configuration with minute-level dispatch and retry support, bounded work per invocation, and a continuation strategy for large batches.

## Scheduling and release prerequisites

The existing `vercel.json` has no scheduled job. A traditional Vercel Cron schedule for the first run would be `59 16 * * *`. Its Hobby timing window does not meet a 23:59 dispatch target. Before release, verify that the deployed scheduler supports minute-level dispatch and recurring retry invocations; use a suitable Vercel plan or a configured external scheduler. Do not silently weaken the timing requirement or purchase services.

Native delivery requires configured Android/iOS push credentials, an Expo project identity, and installable development/release builds. Expo Go is not the remote-push test target. Browser delivery requires HTTPS and configured Web Push keys/contact details. Credentials and live account configuration are deployment prerequisites; implementation must document them without embedding secrets or claiming unverified live delivery.

## Validation and completion

Test date boundaries and delayed invocation after midnight, income/expense/transfer accounting, zero and unchanged comparisons, stable snapshots, overlapping runs, bounded retries, unknown submission outcomes, invalid destinations, ownership reassignment, sign-out cleanup, and privacy suppression. Check permission denial and unsupported browser states. Exercise native bridge origin/message validation and both notification tap launch paths.

Run appropriate web/mobile type checks and existing affected checks. Validate real browser push and native development/release push using configured test devices when credentials are available. Otherwise explicitly report live-device verification as outstanding; do not equate mocked adapter tests with working push.

## Calls left to the builder

Choose exact migration/table/route names, adapter packages, worker batching and continuation details, notification icons within current branding, and tests that best fit the repo. Read installed Next.js guidance and fetch current Expo/Web Push/scheduler documentation before implementing. All behavior described as proposed above is the author's recommendation and is subject to design approval; no additional behavior is attributed to the user's agreement.

## Documentation consulted

- Expo remote push requirements: https://docs.expo.dev/push-notifications/what-you-need-to-know/
- Expo notifications: https://docs.expo.dev/versions/latest/sdk/notifications/
- Vercel Cron timing and plan restrictions: https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing
- Vercel scheduling options: https://vercel.com/docs/schedules

Context7 served current Expo documentation because SDK 58 documentation was not indexed. Confirm compatibility with the installed SDK during implementation.
