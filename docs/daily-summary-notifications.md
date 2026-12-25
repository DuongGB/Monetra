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
| `CRON_SECRET` | Long random secret bound to Vercel Schedules (and any optional external scheduler) for `/api/cron/daily-summary`. |
| `EXPO_ACCESS_TOKEN` | Optional server-only token if Expo push access protection is enabled; unnecessary for browser push. |
| `NOTIFICATION_DEV_SCHEDULER` | Optional local-only flag; set to `false` to disable the `pnpm dev` auto-scheduler. |

Generate one VAPID key pair with the installed `web-push` package's `generateVAPIDKeys()` and retain it across deployments. Rotating the key pair requires re-enrolling browser subscriptions. Never commit or log private keys, subscription endpoints/tokens, financial bodies, or authorization headers. After changing Vercel environment variables, create a new deployment.

## Scheduler setup (Vercel Schedules & Local Dev)

Every user's chosen time is stored in the database; a single shared scheduler checks due work without creating per-user remote jobs.

### Production on Vercel (default, free on Hobby)

`vercel.json` declares a static **Vercel Schedule** (`daily-summary`) running every 15 minutes (`*/15 * * * *`, ~2,880 runs/month, within Hobby's 5,000 runs/month limit) targeting `GET /api/cron/daily-summary`. The route also accepts `POST` for manual dashboard runs.

1. Configure `CRON_SECRET`, `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, and `WEB_PUSH_SUBJECT` in Vercel Project Settings.
2. Create a new production deployment so Vercel binds `CRON_SECRET` to the schedule and automatically sends `Authorization: Bearer <CRON_SECRET>`.
3. Because Vercel Hobby enforces a 15-minute jitter window, production notifications arrive within 0–15 minutes of the user's selected time (well inside Monetra's 1-hour delivery window).
4. If you need 1-minute precision, either upgrade to Vercel Pro and change the schedule to `* * * * *`, or point an external scheduler (such as [cron-job.org](https://cron-job.org/)) at `GET https://YOUR-PRODUCTION-DOMAIN/api/cron/daily-summary` every minute with `Authorization: Bearer YOUR_CRON_SECRET`.

### Local development (`pnpm dev`)

`src/instrumentation.ts` starts a Node.js-only development scheduler (`src/features/notifications/dev-scheduler.ts`) that runs `runDailySummaryBatch()` 5 seconds after boot and then every 30 seconds while `NODE_ENV === 'development'`. Set `NOTIFICATION_DEV_SCHEDULER=false` in `.env.local` to disable it. It never runs in production, preview, Edge runtime, or Vitest.

A successful tick returns aggregate `discovered`, `attempted`, `accepted`, and `remaining` fields. No due users means zero work and is normal. `remaining: true` means later ticks continue work, including receipt checks. A 401 indicates a missing/mismatched `CRON_SECRET`; 500 indicates worker failure.

## Persistence, retries, and bounds

Account settings store the chosen time and next due instant. Each unique account/report-day occurrence retains its scheduled instant, expiry, and registration cursor, so later due accounts remain discoverable after earlier work completes. Discovery advances schedules under the same row lock used by time edits. Migration initializes existing active accounts to the next future midnight; registration initializes future scheduling for newly opted-in accounts.

Each tick discovers at most 200 registrations and claims deliveries in groups of four. Worker database statements have timeouts capped at two seconds and lock waits at one second, shortened further near the deadline. The worker targets a 20-second budget and stops starting provider/receipt work when insufficient time remains. Due sends run before receipt polling; locked receipt rows are skipped. Durable cursors and the delivery ledger allow later ticks to continue. Do not replace this with in-process timers, detached background requests, or full-table unbounded loops. A one-hour window is finite; monitor backlog and capacity before scaling user/device counts.

An occurrence's send window is [selected delivery time, delivery time + one hour). Retries use delays of 1, 5, and 15 minutes from provider completion, honoring longer Retry-After. Expired outages skip historical reports and advance to a future occurrence. A late 23:59 occurrence can continue after midnight while another account's new 00:00 occurrence has a different report date.

Unique device/report-date records prevent duplicate attempts across concurrent ticks and time edits. Unknown provider outcomes and stale submitting claims are not blindly replayed. Permanently invalid destinations are deactivated. Late accepted Expo receipts are checked independently of send expiry in bounded batches of 25 for up to 24 hours. Revocation/reassignment still serializes with an in-flight send, and ownership/revision/consent/privacy are checked at submission. Sign-out cleanup does not clear the session if deactivation fails. Accepted pushes cannot be recalled.

## Migration and rollout

Review `0010_user_notification_time.sql` in addition to existing notification migrations, and apply through the established production deployment workflow. It adds account scheduling, durable occurrences, and delivery due/expiry columns. Existing snapshots become version 1; new complete-day snapshots use version 2. Existing delivery uniqueness remains across versions, so previously attempted partial-day reports are not duplicated. Legacy pending/retryable deliveries become failed; ambiguous submitting deliveries become unknown. Accepted history and receipts remain intact. No destructive history deletion is required.

Apply the migration before the updated worker starts. Pause the old scheduler during rollout. Deploy the updated `vercel.json` schedule (and verify `CRON_SECRET` is bound in Vercel Project Settings), or configure/test your optional external minute job after deployment. Local automated verification migrates only a distinct disposable local test database, not the application's normal database.

To stop dispatch, pause or remove the Vercel Schedule (and any optional external job); users can still disable devices. Rollback requires pausing the scheduler and reviewing old-worker compatibility with the new rows; do not simply reactivate the old 23:59 worker or drop the added data. Retain existing history until a retention policy is explicitly chosen. Account deletion cascades notification preferences, occurrences, registrations, snapshots and deliveries.

## Native builds

The existing Expo WebView architecture is retained. Configure `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_EAS_PROJECT_ID`, Android package and iOS bundle identifiers in `apps/mobile/app.config.ts`, and Android `GOOGLE_SERVICES_JSON` when needed. Configure FCM/APNs credentials in the application owner's platform accounts. Use the existing development/production EAS profiles and a supported real phone. No credentials or external accounts are created by this change.

## Verification

Run schedule/summary/worker unit tests, notification integration tests against the disposable test database, settings browser tests, web/mobile type checks, lint, and a production build. `playwright.notifications.config.ts` uses the distinct local test database so the UI check does not migrate or alter the app database. Browser permission/Expo Go tests simulate device responses; they do not establish live delivery.

Release checks still require configured provider credentials, the active Vercel Schedule (or optional external job), and opted-in devices: previous-day boundaries, custom times, privacy, closed-tab delivery, native background delivery, taps, permission revocation, sign-out/account switch, duplicate scheduler invocations, and job outage recovery. Keep live checks separate from mock-provider test evidence.
