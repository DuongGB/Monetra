# Daily summary notifications

Each account chooses one daily notification time in **Cài đặt → Thông báo tổng kết hằng ngày → Giờ nhận thông báo**. The default is **00:00 Vietnam time** (`Asia/Ho_Chi_Minh`). Saving the time applies to all opted-in devices and does not enable notifications or request permission.

## What the summary contains

The selected time controls sending only. At both 00:00 and 08:00 on December 12, the summary covers **December 11, 00:00 inclusive through December 12, 00:00 exclusive**, compared with the complete preceding day, December 10. Yesterday's last minute and fractional seconds are included; today's midnight and later transactions are excluded. Income/expense use occurrence dates across all wallets, including archived wallets; transfers are excluded. Zero-transaction days still send zero totals.

The first materialization freezes one full-day snapshot per account/report date. Backdated entries made before materialization count; later edits do not resend or change retries. Tapping opens Reports for the summary date, where later edits may make totals differ. Provider acceptance is submission evidence, not proof of a visible device banner. Delivery can be delayed by the scheduler, provider, device connectivity, and OS notification settings.

## Enable and change settings

Use **Bật thông báo trên thiết bị này** and allow permission. In a browser, **Gửi thông báo thử** immediately requests a local system notification and shows an in-app popup. It does not call FCM or the test-send API, so server cooldowns and connectivity do not block this display preview. Repeated clicks request another banner for the same test notification. Browser/OS settings can still suppress the system banner; the in-app popup remains visible. This preview does not verify remote daily delivery. Installed native apps retain the server test push, limited to once per minute per registration. **Ẩn số tiền trong thông báo** applies account-wide. Device enablement is independent: a browser and installed app can both receive notifications on the same phone.

Select an HH:mm time and press **Lưu giờ**. A changed time schedules its next strictly future occurrence. If that report date has already been queued, it will not be queued again at a different time; the next effective occurrence is shown in Settings. A queued occurrence retains its original retry deadline. Saving an unchanged time or privacy alone does not move the schedule. Enabling a new device joins a future occurrence; no historical catch-up is sent.

Permission blocked, unsupported browser, unknown status, Expo Go, and a missing native project have separate explanations. Account time remains editable when the current device cannot receive push. Browser push requires a supported secure context. Expo Go is a website preview target; use a configured installed development/release build for native push.

## Server environment

Set deployment variables in secret storage; `.env.example` lists their names. For local use, put actual values in `.env.local` and restart. Editing `.env.example` alone does not configure the application.

| Variable | Value |
| --- | --- |
| `WEB_PUSH_PUBLIC_KEY` | Public VAPID key; returned to authenticated browser settings. |
| `WEB_PUSH_PRIVATE_KEY` | Matching private VAPID key, server only. |
| `WEB_PUSH_SUBJECT` | Real operator contact, e.g. `mailto:you@your-domain.com`. |
| `CRON_SECRET` | Long random secret shared only with the external scheduler. |
| `EXPO_ACCESS_TOKEN` | Optional server-only token if Expo push access protection is enabled; unnecessary for browser push. |

Generate one VAPID key pair with the installed `web-push` package's `generateVAPIDKeys()` and retain it across deployments. Rotating the key pair requires re-enrolling browser subscriptions. Never commit or log private keys, subscription endpoints/tokens, financial bodies, or authorization headers. After changing Vercel environment variables, create a new deployment.

## External scheduler setup (cron-job.org)

`vercel.json` deliberately has no built-in cron entry. Every user's time is stored in the database; a single shared external job checks due work every minute. No remote job is created per user.

1. Deploy the application and migration with the server environment configured.
2. Sign into [cron-job.org](https://cron-job.org/) and create a job named **Monetra daily summaries**.
3. Set URL to `https://YOUR-PRODUCTION-DOMAIN/api/cron/daily-summary`, using the stable HTTPS production domain rather than a preview deployment URL.
4. Choose **Every minute** (`* * * * *`). An every-minute tick needs no UTC conversion; the app computes each account's time in Vietnam time.
5. In advanced request settings use **GET** and add the custom header `Authorization` with value `Bearer YOUR_CRON_SECRET`. Use the exact value configured on the server; do not put it in the URL.
6. Enable failure notifications and save. Use the service's test/run action, then inspect its execution history for a successful HTTP response. Make sure production protection/firewall settings permit the authenticated request to reach the route; an HTML login page is not a successful tick.
7. A successful response has aggregate `discovered`, `attempted`, `accepted`, and `remaining` fields. No due users means zero work and is normal. `remaining: true` means later ticks continue work, including receipt checks.
8. On a controlled opted-in test account, select a future time, verify a test push, then verify the scheduled summary's date/totals. Check a closed browser tab and notification tap. Do not test bulk dispatch against unrelated production users.

The [service FAQ](https://cron-job.org/en/faq/) documents minute calls, custom headers, a 30-second request timeout, possible delays, and automatic deactivation after repeated failures. Monitor the job, not just its initial setup. A 401 indicates a missing/mismatched cron secret; 500 indicates worker failure; redirects or HTML indicate the request did not reach the route. Avoid publishing stored scheduler headers or financial data in screenshots.

This repository prepares the endpoint and instructions. It does not create a scheduler account, activate a live job, buy a plan, or verify real device delivery. Legacy Vercel Hobby Cron permits daily jobs with hour-level timing and cannot supply this shared minute tick; see [Vercel limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing).

## Persistence, retries, and bounds

Account settings store the chosen time and next due instant. Each unique account/report-day occurrence retains its scheduled instant, expiry, and registration cursor, so later due accounts remain discoverable after earlier work completes. Discovery advances schedules under the same row lock used by time edits. Migration initializes existing active accounts to the next future midnight; registration initializes future scheduling for newly opted-in accounts.

Each tick discovers at most 200 registrations and claims deliveries in groups of four. Worker database statements have timeouts capped at two seconds and lock waits at one second, shortened further near the deadline. The worker targets a 20-second budget and stops starting provider/receipt work when insufficient time remains. Due sends run before receipt polling; locked receipt rows are skipped. Durable cursors and the delivery ledger allow later ticks to continue. Do not replace this with in-process timers, detached background requests, or full-table unbounded loops. A one-hour window is finite; monitor backlog and capacity before scaling user/device counts.

An occurrence's send window is [selected delivery time, delivery time + one hour). Retries use delays of 1, 5, and 15 minutes from provider completion, honoring longer Retry-After. Expired outages skip historical reports and advance to a future occurrence. A late 23:59 occurrence can continue after midnight while another account's new 00:00 occurrence has a different report date.

Unique device/report-date records prevent duplicate attempts across concurrent ticks and time edits. Unknown provider outcomes and stale submitting claims are not blindly replayed. Permanently invalid destinations are deactivated. Late accepted Expo receipts are checked independently of send expiry in bounded batches of 25 for up to 24 hours. Revocation/reassignment still serializes with an in-flight send, and ownership/revision/consent/privacy are checked at submission. Sign-out cleanup does not clear the session if deactivation fails. Accepted pushes cannot be recalled.

## Migration and rollout

Review `0010_user_notification_time.sql` in addition to existing notification migrations, and apply through the established production deployment workflow. It adds account scheduling, durable occurrences, and delivery due/expiry columns. Existing snapshots become version 1; new complete-day snapshots use version 2. Existing delivery uniqueness remains across versions, so previously attempted partial-day reports are not duplicated. Legacy pending/retryable deliveries become failed; ambiguous submitting deliveries become unknown. Accepted history and receipts remain intact. No destructive history deletion is required.

Apply the migration before the updated worker starts. Pause the old scheduler during rollout. Configure/test the external minute job after deployment, and ensure the former daily Vercel job is absent. Local automated verification migrates only a distinct disposable local test database, not the application's normal database.

To stop dispatch, disable the external job; users can still disable devices. Rollback requires pausing the scheduler and reviewing old-worker compatibility with the new rows; do not simply reactivate the old 23:59 worker or drop the added data. Retain existing history until a retention policy is explicitly chosen. Account deletion cascades notification preferences, occurrences, registrations, snapshots and deliveries.

## Native builds

The existing Expo WebView architecture is retained. Configure `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_EAS_PROJECT_ID`, Android package and iOS bundle identifiers in `apps/mobile/app.config.ts`, and Android `GOOGLE_SERVICES_JSON` when needed. Configure FCM/APNs credentials in the application owner's platform accounts. Use the existing development/production EAS profiles and a supported real phone. No credentials or external accounts are created by this change.

## Verification

Run schedule/summary/worker unit tests, notification integration tests against the disposable test database, settings browser tests, web/mobile type checks, lint, and a production build. `playwright.notifications.config.ts` uses the distinct local test database so the UI check does not migrate or alter the app database. Browser permission/Expo Go tests simulate device responses; they do not establish live delivery.

Release checks still require configured provider credentials, the external job, and opted-in devices: previous-day boundaries, custom times, privacy, closed-tab delivery, native background delivery, taps, permission revocation, sign-out/account switch, duplicate scheduler invocations, and job outage recovery. Keep live checks separate from mock-provider test evidence.
