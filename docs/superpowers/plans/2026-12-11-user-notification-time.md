# User-selected notification time Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let each account choose a daily time to receive yesterday's complete totals, default 00:00 Vietnam time.

**Architecture:** Store next due instants with account preferences; atomically materialize per-account/report-day occurrences and device delivery pages. A shared external minute tick performs bounded discovery, sends, and receipt checks through the existing protected endpoint.

**Tech Stack:** Existing Next.js/React, Drizzle/PostgreSQL, Web Push/Expo, Vitest and Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-11-user-notification-time-design.md`

## Global Constraints

- Default 00:00; HH:mm minute precision; Asia/Ho_Chi_Minh; account scope, device consent independent.
- Yesterday [00:00, next 00:00), compared with the preceding full day; immutable snapshots.
- One-hour retry window from delivery due time; unique device/report day; no unknown-outcome replay.
- External GET every minute with Authorization Bearer CRON_SECRET; no minute Vercel Hobby cron.
- Maximum 200 discovered registrations, four send connections, five-second provider requests, 20-second work budget.

## Review Focus

- A clock change concurrent with occurrence creation must not create two occurrences for one report day (Task 2 integration).
- A new device at the due instant is excluded, while older devices continue (Task 2 integration).
- Legacy partial snapshots must not enter full-day messages or duplicate accepted reports (Task 2 integration).
- An unfinished occurrence near midnight must coexist with a different report day (Tasks 2/3 integration).
- A failed status check must not prevent changing account time (Task 4 browser).

## Task 1: Calendar rules and preference schema

**Files:** `src/features/notifications/schedule.ts` (new), `summary.ts`, `contract.ts`, `schema.ts`, `tests/unit/notification-schedule.test.ts` (new), `notification-summary.test.ts`.

**Interfaces:** `nextNotificationAt(time: string, now: Date): Date`; `getOccurrence(scheduledAt: Date): { day: string; expiresAt: Date }`; `getSummaryWindow(day: string)` returns full-day bounds; `formatSummaryMessage(summary, hideAmounts, expiresAt)` takes occurrence expiry independently. Settings add `notificationTime: string`, `nextNotificationAt: string | null`; PATCH accepts optional time/privacy but at least one.

- [x] Write failing assertions for 00:00/08:00 previous-day identity, exact midnight exclusion, next strictly future time/month/year/leap-day transitions, HH:mm validation and partial PATCH behavior.
- [x] Run targeted unit tests; observe failures against old rules.
- [x] Implement pure schedule functions, contract, schema, full-day summary wording and independent expiry.
- [x] Run targeted unit tests; expect all pass.

## Task 2: Durable account preferences and occurrences

**Files:** notification DB schema, generated `drizzle/0010_*` migration and metadata, `repository.ts`, `service.ts`, settings route, `occurrence-repository.ts` (new), `queue-repository.ts`, `delivery-repository.ts`; integration helpers and notification integration tests.

**Interfaces:** `readNotificationPreferences(userId)`; `writeNotificationPreferences(userId, patch, now?)`; `ensureNotificationSchedule(userId, now?)`. `materializePage(now: Date, limit: number)` discovers due accounts and resumes occurrences, returns `{ discovered, complete }`; `claimDeliveries(now, limit)` claims across unexpired occurrences; `hasRemainingDeliveries(now)` reports current work. Delivery rows persist scheduledAt/expiresAt; occurrence unique user/day stores cursor/complete. Existing registration APIs retained.

- [x] Add failing integration tests for per-user times/defaults, unchanged saves, racing save/discovery, no active devices, new-device cutoff, duplicates, paging, later due accounts, expired outage, cross-midnight expiry, and legacy transition.
- [x] Implement settings/next-time storage and additive migration. Legacy snapshots remain version 1; new full-day snapshots version 2. Existing delivery uniqueness suppresses previously attempted report days, even when snapshot semantics change. Pending legacy rows expire and are not sent.
- [x] Replace global discovery with per-account occurrences and bounded resumable registration pages. Serialize schedule advancement and settings edits on settings rows; maintain registration locks at send time.
- [x] Use delivery expiry for payload TTL/retries; preserve receipts/revocation/privacy. Apply migration only to the verified disposable test database.
- [x] Run notification integration suites; expect all pass.

## Task 3: Bounded minute worker

**Files:** `worker.ts`, notification worker unit tests, end-to-end notification flow integration tests, `vercel.json`.

**Interfaces:** `runDailySummaryBatch(now?)` returns aggregate discovered/attempted/accepted/remaining; discovery/claim interfaces from Task 2. Keep existing cron authentication.

- [x] Update failing orchestration tests for any-minute discovery, different report days, receipt checks, a discovery-consumed budget, and provider-completion retry timing.
- [x] Implement 20-second budget with guarded discovery/receipt/sends and reserved completion time. Stop starting stages when insufficient budget remains; later ticks resume.
- [x] Remove daily Vercel cron configuration; retain deployment settings.
- [x] Run unit and notification flow integration tests; expect all pass.

## Task 4: Time setting, deployment instructions, complete verification

**Files:** `notification-settings-card.tsx`, `status-view.ts`, `tests/e2e/notifications.spec.ts`, `playwright.notifications.config.ts`, `docs/daily-summary-notifications.md`, `.env.example`, verification note.

**Interfaces:** Existing settings endpoint now returns and accepts Task 1 fields. Labeled `Gio nhan thong bao` time input (Vietnamese accents), explicit save, independent device status fetching, accessible status/error feedback.

- [x] Add browser tests for default, save/reload, privacy preserving time, failed save recovery, and editing time despite unavailable device status without prompting notification permission.
- [x] Implement time form using existing styles, keep current device and privacy controls; update yesterday wording and Expo Go explanation.
- [x] Document cron-job.org minute GET, Bearer header, stable production domain, migration/deploy/activation sequence, logs and failure alerts. Do not activate external resources or claim live delivery.
- [x] Run full unit/integration suites, type checks, lint, browser checks and production build. Inspect screenshots at desktop/mobile widths.
- [x] Dispatch one fresh whole-change reviewer; resolve important findings with failing regression tests then a green suite. Record results and limitations.

## Execution notes

User approved implementation with the design. Execute inline to keep the dependent schema/worker/UI changes together; preserve the shared workspace and use scoped commits after verification. External account activation is separate from local implementation. Record task evidence and any rulings in `.superpowers/sdd/2026-12-11-user-notification-time/progress.md`.
