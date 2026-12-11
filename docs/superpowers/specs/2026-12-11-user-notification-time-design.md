# User-selected daily notification time

Date: 2026-12-11
Status: Approved by the user on 2026-12-11

## Intent and agreed requirements

Users choose when their daily summary arrives. The selected time controls delivery only: at both 00:00 and 08:00 today, the notification summarizes yesterday's complete calendar day. This explicitly replaces the earlier rolling 24-hour interpretation and the original 23:59 partial-day design.

- Default delivery time is 00:00.
- Keep Asia/Ho_Chi_Minh (Vietnam, UTC+07) as the timezone.
- Use an external scheduler with the existing Vercel deployment; the user selected this recommended approach.
- Retain browser and native delivery, per-device opt-in, account privacy settings, and links to Reports.

Author's proposals for approval: one daily time per account, shared by all enabled devices; minute precision; saving a time schedules its next future occurrence without immediately sending missed summaries. Existing users move to the new 00:00 default at rollout without automatically enabling devices.

## Goals, non-goals, and failure conditions

Goals: persist a user preference, send the correct previous-day totals when due, continue safely across minute ticks, and provide concrete external scheduler setup instructions.

Non-goals: user-authored cron expressions, multiple notifications per day, per-device times, timezone selection, email, historical catch-up, paid-plan upgrades, and a new mobile architecture. Infrastructure details and secrets stay out of the product settings flow.

Failure conditions include missing transactions at calendar boundaries, sending today's transactions, duplicate submissions from overlapping ticks or time edits, cross-account delivery, and treating provider acceptance as proof of an OS banner.

## Approaches

1. **External scheduler and shared due-work endpoint (selected).** Every minute an external service calls the existing authenticated endpoint. The database determines which accounts and deliveries are due. Compatible with the existing Hobby deployment, but an operator must configure the external account/job.
2. **Vercel Pro Cron.** The same shared endpoint runs every minute inside Vercel. Fewer external services, but requires the paid plan. The user chose the external alternative.

Do not create a remote cron job for every user or change deployment configuration when a user saves a time.

Author's provider choice: document cron-job.org as the reference setup, keeping the endpoint compatible with any authenticated HTTP scheduler. Its FAQ confirms minute-frequency calls, custom headers, a 30-second request timeout, and possible execution delays. No punctuality guarantee is promised.

## Settings and API

Extend the existing notification card with a labeled native time input and explicit save button, using the established styles. Keep the enable, disable, test, and amount privacy controls.

```text
Thong bao tong ket hang ngay
Gio nhan thong bao: [00:00]  [Luu gio]
Gio Viet Nam. Tong ket thu chi cua ngay hom qua.
[Existing device enable / test / disable controls]
[Existing hide-amounts checkbox]
```

Implementation uses proper Vietnamese accents. Saving a time does not request permission or enable any device. Time remains editable when this device cannot receive push. Show loading, save success, validation, and failure states; preserve the last saved value on failure and announce status accessibly. Time input uses 24-hour HH:mm with one-minute precision.

Add `notificationTime` to authenticated settings GET/PATCH and its contract. PATCH accepts either or both of `notificationTime` and `hideAmounts`, rejects empty/unknown payloads and invalid times, and updates only supplied fields. Existing privacy-only requests continue to work. Keep current authentication and same-origin protections. Return the saved settings and enough information to explain the next scheduled occurrence; never return private sender credentials.

## Calendar and content semantics

For a scheduled occurrence on Vietnam date D:

- Summary day is D minus one day.
- Summary range is [yesterday 00:00, today 00:00). This includes yesterday's entire last minute, including fractional seconds; excludes exactly today's midnight.
- Compare against the complete calendar day before yesterday, preserving existing income/expense amount comparisons and excluding transfers. Archived-wallet transactions still count.
- Example: delivery at 08:00 on December 12 summarizes December 11 and compares with December 10. At 00:00 on December 12 it uses the same ranges.
- Snapshot on first materialization, reusing immutable totals for retries and all devices for that account/report day. Backdated changes made before materialization count; changes afterward do not cause a resend. Existing report links can show later edits.
- Copy identifies the summary date without `den 23:59` or ambiguous `hom nay`. Comparison says `so voi ngay truoc do`. Hidden-amount copy also identifies the prior-day report without financial values.
- The summary cutoff is midnight ending the report day. Delivery due time and expiry are separate values; expiry is scheduled delivery time plus one hour, not report cutoff plus one hour.

## Scheduling, edits, and device eligibility

Persist each account's saved time and next due instant. A missing preference reads as 00:00. Migration and registration paths establish durable scheduling for accounts with active devices, even if they never open Settings. Accounts without active devices must not accumulate catch-up work. Enabling a device joins the next strictly future occurrence; registration at or after an occurrence cannot receive that occurrence.

On a changed time, compute the next strictly future occurrence in Vietnam time, serialized against job creation. If the chosen time is still ahead today, that occurrence may run today; otherwise schedule tomorrow. Saving an unchanged time or changing only privacy must not move the next due instant.

An occurrence already materialized remains scheduled with its original due instant and retry deadline. Saving a new time changes future work, not already queued work. Preserve a maximum of one delivery per device and summary day across time changes, including accepted, unknown, and permanently failed attempts. A later time today must not regenerate a second summary already queued today. Snapshots for a report day remain fixed. Explain these rules in operator documentation; the UI can show the next effective occurrence after deduplication.

Select registrations that were active and enabled before the scheduled instant, then revalidate owner, revision, consent, and privacy before provider submission using existing safeguards. Account switches, revocation, and sign-out keep their existing protections. A time edit never grants device consent.

An occurrence may be discovered or retried only during [scheduled instant, scheduled instant + one hour). If an outage lasts beyond expiry, advance to the next future occurrence, skip stale work, and do not send accumulated historical reports. At local midnight, a late 23:59 occurrence still refers to its original report day; a new 00:00 occurrence can coexist for another account and report day.

## Durable worker and data changes

The current global notification_runs row keyed only by report day and its one-shot UUID cursor cannot discover accounts becoming due later that day. Replace active discovery with durable per-account occurrences (unique account/report day), their scheduled/expiry instants, and resumable device pagination. This can be an additive table; preserve old run history without relying on it for new discovery.

Persist account preferences/next due instant, occurrence claims/cursors, and delivery scheduled/expiry instants with an additive reviewed migration. Preserve unique device/report-day delivery and account/report-day snapshot constraints. Initialize existing opted-in accounts for their next future midnight, with no retroactive sends. Already pending legacy 23:59 deliveries expire without being replayed under new semantics; accepted history remains unchanged. Version or otherwise distinguish legacy snapshots whose cutoff was 23:59 so a new full-day run cannot silently reuse them. The builder must choose an explicit migration strategy that prevents both duplicate old/new delivery for one report day and reuse of partial-day totals.

Each tick:

1. Claim bounded due accounts and atomically create their unique occurrence and advance their next due instant, serialized with settings edits. Skip expired occurrences without looping through an unbounded backlog.
2. Resume oldest eligible occurrence discovery, materialize full-day snapshots, and queue bounded pages of eligible devices. A tick processes at most 200 registrations in total. Pagination is per occurrence; later due users must not be hidden behind a completed global cursor.
3. Claim due pending/retryable deliveries across all unexpired occurrences, including different report days around midnight. Order fairly by due instant, use SKIP LOCKED, and preserve ownership/revision locks and conditional completion.
4. Submit in groups of at most four, keeping the six-connection pool constraints. Preserve retry backoff (1, 5, 15 minutes and provider Retry-After), invalid-destination handling, and no automatic replay of unknown submissions.
5. Check bounded late Expo receipts independently of the notification send window, preserving current semantics.

Target an application budget of 20 seconds per tick, reserving enough time for a five-second provider request and completion/response before the external 30-second timeout. Bound discovery and receipt work as well as send work. Do not preclaim work that cannot be processed, self-invoke routes, or rely on detached execution after the response. Return only aggregate counts and a remaining-work indicator; later minute ticks continue from durable state. Do not expose financial totals, tokens, endpoints, or secrets to scheduler logs.

Index due-account, occurrence, and delivery lookups. Preserve database statement timeouts and bounded transaction sizes. Fairness and capacity must be checked with multi-page and mixed-time tests; a one-hour send window remains finite under overload.

## External scheduler and rollout

Reference job configuration:

- URL: `https://<deployment-domain>/api/cron/daily-summary`.
- Method: GET.
- Schedule: every minute (`* * * * *`); timezone does not affect an every-minute tick.
- Custom header: `Authorization: Bearer <CRON_SECRET>` matching the server environment.
- Use the stable HTTPS production domain. Keep existing timing-safe authorization and fail-closed behavior.

Remove the legacy daily cron entry from vercel.json when switching to the external job so it no longer suggests full scheduling is provided by Vercel. Do not add a minute cron expression to Hobby. Prepare setup, manual test, logs, and failure-alert instructions without creating accounts, buying plans, or claiming the live job is active. Live activation requires access to the user's scheduler account and deployment; ask for that only after the application and instructions are reviewable.

Rollout order: configure sender/cron credentials, review and apply migration through the established deployment workflow, deploy the updated worker and settings, configure/test the external job, then verify controlled device delivery. A successful generic test does not verify scheduled content. Stopping the external job stops new dispatch; device disable continues to work. Rollback requires pausing the scheduler and avoiding the old worker against new full-day rows; retain old history and do not drop schema/data as an automatic rollback.

## Verification

- Unit: HH:mm validation/default, Vietnam calendar boundaries (month/year/leap day), midnight and 08:00 producing yesterday's same ranges, content wording, next-occurrence computation, expiry independent of cutoff, unchanged-time saves.
- Integration on the disposable test database: preference isolation/partial updates; different users at different times; default migration; new-device eligibility; time edits before/after sending; a settings-edit/tick race; duplicate and overlapping ticks; more than one device page; later due accounts after earlier completion; retry crossing midnight; an expired outage; stable snapshots and provider TTL; legacy snapshot transition; existing ownership/revocation/privacy and receipt protections.
- Browser: default time, save/reload, invalid input, failure recovery, privacy-only save preserving time, and device consent remaining independent. Inspect desktop/mobile layouts and accessible labels/status messages.
- Run relevant suites, web/mobile type checks and lint, and production build as appropriate. Read installed Next.js guides before implementation touching routes/UI, and fetch relevant library documentation before new API use.
- Live release checks require the deployed endpoint, configured external job, and opted-in devices. Report these separately from mocked tests. No secret contents in evidence.

## Builder decisions and sources

Builder chooses exact schema names, internal occurrence representation, indexes, bounded query structure, and UI layout within existing components, while preserving all behavior above. Proposed account scope, edit/expiry behavior, provider, and migration policies are author's calls for user review, not prior user statements.

- Existing code: notification-settings-card.tsx, schema.ts, repository.ts, summary.ts, queue-repository.ts, delivery-repository.ts, worker.ts, settings and cron routes, notification database schema, notification tests.
- Vercel legacy Cron limits: https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing (checked 2026-12-11).
- cron-job.org capabilities, timeout, and timing limitations: https://cron-job.org/en/faq/ (checked 2026-12-11).
