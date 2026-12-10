# Daily summary notifications

Monetra sends daily income and expense totals, compared with yesterday, to each opted-in browser and native app installation. Dispatch starts at **23:59 Vietnam time**. The snapshot stops at 23:59:00; it does not include the final minute of the day. Provider/device delays can affect when a notification appears.

## Enable on a device

Open **Cài đặt → Thông báo tổng kết hằng ngày → Bật thông báo trên thiết bị này** and allow notifications. Permission is requested only after that action. Use **Gửi thông báo thử** for a generic confirmation, limited to once per minute per registration. **Ẩn số tiền trong thông báo** applies account-wide; device enablement is independent. Days with no transactions still send zero totals.

Phone users should use the native Monetra app for native push. Supported browsers use Web Push; browser/OS support and local notification settings determine availability. A browser and native app enabled on one phone can both notify. Notification taps open Reports for the indicated date; later transaction edits can make the report differ from the original snapshot.

Settings shows a device status explicitly: **Đang bật** means enabled, **Đang tắt** means off, **Đã chặn quyền** means permission is blocked, and **Chưa xác định** means the status could not be checked. An error is not presented as a confirmed off state. In Expo Go, Settings shows **Chưa bật** and explains that remote push cannot be enabled in Expo Go. Reload Expo Go to receive updated status messaging; use a configured development/release build to enable actual push. A build missing its Expo project configuration reports that separate setup issue instead of a generic retry message.

## Server configuration

Configure these in the deployment's secret storage, using `.env.example` as the reference:

| Name | Purpose |
| --- | --- |
| `CRON_SECRET` | Long random secret used only by the scheduler and server. |
| `WEB_PUSH_PUBLIC_KEY` | Public VAPID key, exposed to authenticated browser settings. |
| `WEB_PUSH_PRIVATE_KEY` | Private VAPID key; keep server-only. |
| `WEB_PUSH_SUBJECT` | Real `mailto:` contact or HTTPS contact URL for the application operator. |
| `EXPO_ACCESS_TOKEN` | Optional server-only Expo access token if push access protection is enabled. |

Generate Web Push keys using the installed package's `generateVAPIDKeys()` utility in a trusted local terminal. Store the private output directly in secret storage; do not commit it or paste it into issue logs. Production browser push requires HTTPS. Changing the public key requires existing browsers to disable and re-enable their subscriptions; retain the old sender key during any planned migration or explicitly re-enroll devices.

Apply database migrations through the established deployment workflow, after reviewing `0008_chief_princess_powerful.sql` and `0009_rare_baron_zemo.sql`. Implementation verification applies these only to the disposable local test database. Account deletion cascades registrations, preferences, snapshots and delivery records. Run discovery rows contain no user data.

## Scheduler

`vercel.json` contains one daily `GET /api/cron/daily-summary` invocation at `59 16 * * *` UTC (23:59 Vietnam time), which is compatible with Vercel Hobby's once-per-day restriction. Requests require `Authorization: Bearer <CRON_SECRET>`; missing configuration fails closed. The page-login proxy deliberately leaves this endpoint to its own secret check.

**Hobby compatibility does not guarantee 23:59 delivery.** Hobby invokes daily jobs within the scheduled hour, rather than guaranteeing the configured minute. The worker deliberately sends nothing before 23:59 or at/after 00:59; a Hobby invocation outside that window therefore does not send a summary. The single daily invocation also cannot provide frequent continuation/retries or timely checks for late Expo receipts. The summary cutoff and expiry are unchanged.

To meet the full timing/retry requirement while hosting on Hobby, configure an external scheduler to call the same authenticated endpoint: `59 16 * * *` for initial dispatch, `* 17 * * *` for continuation/retries, and `5 * * * *` for receipt polling (all UTC). These frequent expressions must not be added to Hobby's `vercel.json`. A suitable Vercel plan can support them instead. No upgrade, external account, or live external schedule is provisioned by this fix. Use the existing delivery ledger rather than introducing another delivery mechanism.

Each invocation discovers at most 200 eligible registrations using set-based persistence and attempts at most 200 deliveries in groups of four. Queue statements have a five-second database timeout. Four guarded send connections leave room in the production six-connection pool for revocation and completion. The worker checks its work deadline before claiming another group, leaving untouched work pending. Remaining discovery continues from a durable cursor on the next tick. Monitor backlog and measure throughput before enabling this for a large user population; the one-hour delivery window is finite. Newly enabled devices join the next daily run rather than receiving historical catch-up messages.

Definite transient failures retry after 1, 5, then 15 minutes from provider completion, respecting a longer provider Retry-After and the expiry. Unknown submissions and stale submitting claims are not blindly replayed: push services cannot guarantee exactly-once visible delivery. Accepted Expo tickets are checked in bounded batches of 25, starting 15 minutes after acceptance, with future polling opportunities during the next 24 hours. Receipt polling never authorizes a new summary send outside its window. Permanent unregistration deactivates the destination. Provider acceptance proves submission, not that a user saw a banner. An accepted message cannot be recalled on sign-out.

## Native builds

`apps/mobile/app.config.ts` reads:

- `EXPO_PUBLIC_API_URL`: the HTTPS Monetra deployment origin.
- `EXPO_PUBLIC_EAS_PROJECT_ID`: the actual Expo/EAS project ID.
- `EXPO_PUBLIC_ANDROID_PACKAGE`: the Android identifier owned by this application.
- `EXPO_PUBLIC_IOS_BUNDLE_IDENTIFIER`: the iOS bundle identifier owned by this application.
- `GOOGLE_SERVICES_JSON`: build-time path to the supplied Firebase Android configuration, when needed.

The public values are build configuration, not secrets. Configure Android FCM V1 credentials and iOS APNs signing credentials in the app owner's Expo/platform accounts. These accounts and credentials are not created by implementation. Set identifiers before building; never publish using a placeholder identifier.

Use the `development` profile in `apps/mobile/eas.json` for an installable development client and `production` for release builds. Expo Go remains usable for website previews but is not the remote-push test target. Build, install on a real device, sign in, and enable notifications from Settings. Missing project/device/build support shows unavailable status instead of pretending registration succeeded.

The native shell stores local consent and the last confirmed token with SecureStore. The cached token remains available for cleanup even if permission is revoked or Expo token lookup is unavailable. The website binds tokens to the authenticated account; no session secret crosses the bridge. Requests carry a main-frame nonce and correlation ID (including HTTP preview support), and native handling checks the deployment origin. Safe report navigation is independent of refreshing Expo tokens after account binding has been checked.

Sign-out deactivates the device before clearing the session; a cleanup error leaves the user signed in so it can be retried. A possession-based authenticated release endpoint deactivates a surviving subscription after its local account binding is lost, before a different account can treat that device as disabled; it reveals no previous owner. Browser and native token rotation use a conditional owner/active/revision update so delayed status refreshes cannot undo an explicit disable. A registration lock spans final ownership validation and provider submission: revocation/reassignment waits for an already in-flight send, rather than completing first and allowing old-account totals to be submitted afterward.

## Verification and operations

Run web/mobile type checks, notification unit/integration tests, and native JS exports. `tests/e2e/notifications.spec.ts` verifies consent and privacy controls; its permission denial is simulated and does not verify delivery through an external push service.

Before release, verify a generic test notification and a controlled daily run on desktop with the tab closed, Android background, iOS background, and cold/warm taps. Check denied permission, revoked permission, hide amounts, sign-out, account switch, and duplicate scheduler invocations. Use test users/devices only. Check that the scheduler runs at 23:59 and continues due work after midnight without changing the summary date.

Keep provider credentials, tokens, endpoints and financial bodies out of logs. Monitor counts/statuses in `notification_runs` and `notification_deliveries`, including accepted, unknown, invalid, failed and due backlog. Investigate unknown outcomes rather than resetting them to pending. Disable scheduled invocations to stop new daily dispatches; users can still disable devices. Rollback does not recall accepted pushes. Expire historical snapshots/delivery records according to an explicitly chosen retention policy; this version retains them until account deletion.

Live browser/native delivery, native permission banners and real 23:59 scheduler timing require configured credentials, devices and a test deployment. Mocked providers and successful JS exports do not establish those release checks.
