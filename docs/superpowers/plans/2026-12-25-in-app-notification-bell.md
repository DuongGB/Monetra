# In-App Notification Bell & 30-Day Retention Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an in-app Notification Bell in Monetra that delivers daily financial summaries independently of OS push permissions and automatically deletes notification data older than 30 days.

**Architecture:** Add a dedicated `in_app_notifications` table linked to `notification_snapshots`, decouple daily summary discovery/materialization from active OS push registrations, run bounded 30-day retention cleanup inside `runDailySummaryBatch`, expose authenticated `/api/notifications/inbox` + `/api/notifications/inbox/read` endpoints, and render a responsive `NotificationBell` (desktop popover + mobile bottom sheet) in `AppShell`.

**Tech Stack:** Next.js 16, React 19, TypeScript, Drizzle ORM + PostgreSQL, Zod, Tailwind CSS v4, Lucide icons, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-25-in-app-notification-bell-design.md`

## Global Constraints

- Do not break existing OS Web Push / Expo Push delivery or existing notification unit/integration tests.
- All user-facing copy is in Vietnamese with accurate Monetra terminology; no emojis in UI chrome.
- Respect `hideAmounts` privacy preference when formatting notification bodies.
- Preserve existing `AppShell` touch target sizes (`>= 40px` on mobile), keyboard accessibility (`Escape` closes popover/sheet), and `prefers-reduced-motion`.
- Never run destructive database resets or unapproved production migrations; keep cleanup strictly bounded to rows older than 30 days (`30 * 86_400_000` ms).

## Review Focus

- **User with zero OS push registrations:** `discoverOccurrences` and `materializePage` must still create `notification_occurrences`, `notification_snapshots`, and `in_app_notifications` on schedule without enqueueing push deliveries.
- **Cross-user isolation on inbox read:** `POST /api/notifications/inbox/read` with another user's notification UUID must not modify that row or leak its existence.
- **Idempotent duplicate runs:** Running `materializePage` multiple times for the same `(userId, day)` must not create duplicate `in_app_notifications` rows (`on conflict do nothing`).
- **30-day cleanup boundary & FK safety:** Rows aged 29 days 23 hours must be preserved; rows aged 30+ days must be deleted in safe FK order (`in_app_notifications` and `notification_deliveries` before `notification_occurrences` and unreferenced `notification_snapshots`).
- **Privacy toggle sync:** Toggling `hideAmounts` in Settings immediately masks amounts in `GET /api/notifications/inbox` without rewriting stored snapshots.

---

### Task 1: Schema, Migration & Contracts for `in_app_notifications`

**Files:**
- Modify: `src/db/schema/notifications.ts`
- Modify: `src/features/notifications/contract.ts`
- Modify: `src/features/notifications/schema.ts`
- Create: `drizzle/0015_in_app_notifications.sql` (via `pnpm db:generate` + backfill recent 30-day snapshots)
- Test: `tests/unit/notification-inbox-schema.test.ts`

**Interfaces:**
- Produces:
  - `inAppNotifications` Drizzle table in `src/db/schema/notifications.ts`
  - `InAppNotificationDto` (`{ id: string; kind: 'daily-summary'; day: string; title: string; body: string; href: string; readAt: string | null; createdAt: string }`) and `NotificationInboxResponse` (`{ items: InAppNotificationDto[]; unreadCount: number }`) in `src/features/notifications/contract.ts`
  - `markInboxReadSchema` in `src/features/notifications/schema.ts` (accepts `{ id: string }` UUID or `{ all: true }`, rejects empty/extra fields)

- [ ] **Step 1: Write failing unit tests for `markInboxReadSchema`**

Create `tests/unit/notification-inbox-schema.test.ts` asserting:
- `{ id: '11111111-1111-4111-8111-111111111111' }` parses cleanly.
- `{ all: true }` parses cleanly.
- `{}`, `{ all: false }`, `{ id: 'not-a-uuid' }`, and `{ id: '...', all: true }` fail validation.

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm exec vitest run tests/unit/notification-inbox-schema.test.ts`
Expected: FAIL because `markInboxReadSchema` is not exported yet.

- [ ] **Step 3: Add `inAppNotifications` table, DTO types, and `markInboxReadSchema`**

- In `src/db/schema/notifications.ts`, define `inAppNotifications` with columns `id`, `userId`, `kind` (default `'daily-summary'`), `day`, `snapshotId` (FK to `notificationSnapshots.id`, `onDelete: 'cascade'`), `readAt`, `createdAt`, plus `uniqueIndex('in_app_notification_owner_kind_day')`, `index('in_app_notification_owner_created')`, and `index('in_app_notification_created_at')`.
- In `src/features/notifications/contract.ts`, export `InAppNotificationDto` and `NotificationInboxResponse`.
- In `src/features/notifications/schema.ts`, export `markInboxReadSchema`.

- [ ] **Step 4: Generate Drizzle migration with 30-day backfill**

Run `pnpm db:generate` to create `drizzle/0015_*.sql` and update `drizzle/meta/_journal.json`, then append a safe idempotent `INSERT INTO in_app_notifications (...) SELECT ... FROM notification_snapshots WHERE cutoff >= now() - interval '30 days' ON CONFLICT (user_id, kind, day) DO NOTHING;` statement to the generated migration SQL.

- [ ] **Step 5: Run unit test to verify it passes**

Run: `pnpm exec vitest run tests/unit/notification-inbox-schema.test.ts`
Expected: PASS.

---

### Task 2: Decouple Daily Summary Generation & Add 30-Day Cleanup

**Files:**
- Modify: `src/features/notifications/occurrence-repository.ts`
- Modify: `src/features/notifications/queue-repository.ts`
- Modify: `src/features/notifications/repository.ts`
- Create: `src/features/notifications/cleanup-repository.ts`
- Modify: `src/features/notifications/worker.ts`
- Test: `tests/unit/notification-cleanup.test.ts`
- Test: `tests/integration/notification-inbox.integration.test.ts`

**Interfaces:**
- Consumes: `inAppNotifications` from `src/db/schema/notifications.ts`
- Produces:
  - `NOTIFICATION_RETENTION_DAYS = 30` and `getRetentionCutoff(now: Date): Date` in `src/features/notifications/cleanup-repository.ts`
  - `cleanupExpiredNotifications(now: Date, deadline?: number, batchLimit?: number): Promise<{ inApp: number; deliveries: number; occurrences: number; snapshots: number }>` in `src/features/notifications/cleanup-repository.ts`
  - `ensureInAppSchedule(userId: string, now?: Date): Promise<void>` in `src/features/notifications/repository.ts`

- [ ] **Step 1: Write failing unit test for `getRetentionCutoff`**

Create `tests/unit/notification-cleanup.test.ts` verifying `getRetentionCutoff(new Date('2026-12-25T01:00:00Z'))` equals `new Date('2026-11-25T01:00:00Z')` (exact 30-day delta) and rejects invalid dates.

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm exec vitest run tests/unit/notification-cleanup.test.ts`
Expected: FAIL because `cleanup-repository.ts` does not exist yet.

- [ ] **Step 3: Implement `cleanup-repository.ts` and hook into `worker.ts`**

- Implement `NOTIFICATION_RETENTION_DAYS = 30`, `getRetentionCutoff(now)`, and `cleanupExpiredNotifications(now, deadline, batchLimit = 500)` deleting rows older than `cutoff` in FK-safe order (`in_app_notifications` -> `notification_deliveries` -> `notification_occurrences` -> unreferenced `notification_snapshots`), bounded by `batchLimit` per table inside a single transaction with `setNotificationDbBudget`.
- Call `cleanupExpiredNotifications(clock(), workDeadline)` inside `runDailySummaryBatch` in `src/features/notifications/worker.ts` when `Date.now() < workDeadline - 1500`, swallowing cleanup errors so delivery ticks never fail.

- [ ] **Step 4: Decouple `occurrence-repository.ts`, `queue-repository.ts`, and `repository.ts` from OS push**

- In `occurrence-repository.ts`: always advance `next_notification_at` to the next day (`today_at` or `today_at + 1 day`) and insert into `notification_occurrences` without requiring an active `notification_registrations` row.
- In `queue-repository.ts` (`materializePage`):
  - Compute `notification_snapshots` for all due `candidates` (even when a candidate user has 0 active push registrations).
  - Insert one row per `(user_id, 'daily-summary', day)` into `in_app_notifications` with `on conflict (user_id, kind, day) do nothing`.
  - Enqueue `notification_deliveries` only for active `notification_registrations` where `r.enabled_at < o.scheduled_at`.
  - Mark `notification_occurrences.complete = true` once all active push registrations (if any) are paged.
- In `repository.ts`: export `ensureInAppSchedule(userId, now)` so authenticated users without `nextNotificationAt` get scheduled automatically.

- [ ] **Step 5: Run unit tests (new + existing notification worker/schedule tests)**

Run: `pnpm exec vitest run tests/unit/notification-cleanup.test.ts tests/unit/notification-worker.test.ts tests/unit/notification-schedule.test.ts`
Expected: PASS.

---

### Task 3: Inbox Repository, Service & API Routes

**Files:**
- Create: `src/features/notifications/inbox-repository.ts`
- Modify: `src/features/notifications/service.ts`
- Create: `src/app/api/notifications/inbox/route.ts`
- Create: `src/app/api/notifications/inbox/read/route.ts`
- Test: `tests/unit/notification-routes.test.ts` (extend or add focused test)

**Interfaces:**
- Consumes: `inAppNotifications`, `formatSummaryMessage`, `getSummaryReportPath`, `markInboxReadSchema`, `ensureInAppSchedule`
- Produces:
  - `listInAppNotifications(userId: string, limit?: number): Promise<NotificationInboxResponse>` in `src/features/notifications/inbox-repository.ts`
  - `markInAppNotificationsRead(userId: string, target: { id: string } | { all: true }, now?: Date): Promise<{ unreadCount: number }>` in `src/features/notifications/inbox-repository.ts`
  - `getNotificationInbox(userId: string): Promise<NotificationInboxResponse>` and `markNotificationInboxRead(userId: string, input: unknown): Promise<{ unreadCount: number }>` in `src/features/notifications/service.ts`
  - `GET /api/notifications/inbox` and `POST /api/notifications/inbox/read`

- [ ] **Step 1: Implement `inbox-repository.ts`**

- `listInAppNotifications(userId, limit = 30)`:
  - Calls `ensureInAppSchedule(userId)` if needed (or reads `hideAmounts` from `notification_settings`).
  - Queries newest `limit` rows from `in_app_notifications` inner-joined with `notification_snapshots` for `userId`, ordered by `createdAt desc`.
  - Queries total `unreadCount` (`count(*)` where `userId` and `readAt is null`).
  - Formats each item via `formatSummaryMessage` + `getSummaryReportPath(row.day)` respecting `hideAmounts`.
- `markInAppNotificationsRead(userId, target, now = new Date())`:
  - Updates `readAt = now` scoped strictly by `eq(inAppNotifications.userId, userId)` and `isNull(inAppNotifications.readAt)` (plus `eq(inAppNotifications.id, target.id)` when single-item).
  - Returns updated `{ unreadCount }`.

- [ ] **Step 2: Export service methods and create API route handlers**

- Add `getNotificationInbox` and `markNotificationInboxRead` to `src/features/notifications/service.ts`.
- Create `src/app/api/notifications/inbox/route.ts` (`GET`) and `src/app/api/notifications/inbox/read/route.ts` (`POST`) using `notificationRoute(request, ...)`.

- [ ] **Step 3: Run unit & typecheck verification**

Run: `pnpm typecheck; pnpm exec vitest run tests/unit/notification-routes.test.ts`
Expected: PASS.

---

### Task 4: `NotificationBell` UI Component & `AppShell` Integration

**Files:**
- Create: `src/features/notifications/components/notification-bell.tsx`
- Modify: `src/components/app-shell.tsx`

**Interfaces:**
- Consumes: `GET /api/notifications/inbox`, `POST /api/notifications/inbox/read`, `NotificationInboxResponse`, `InAppNotificationDto`
- Produces: `NotificationBell` component (`{ viewerId: string; size?: 'sm' | 'md'; align?: 'left' | 'right' }`)

- [ ] **Step 1: Build `NotificationBell` component**

- Fetches `/api/notifications/inbox` on mount, on `window` focus, and when opening the panel.
- Renders a Quiet Luxury icon button (`Bell` from `lucide-react`) matching `PrivacyToggleButton` / `ThemeToggle` sizing (`h-9 w-9` desktop / `h-10 w-10` mobile) with a subtle accent unread dot/badge when `unreadCount > 0`.
- On desktop (`md:`+): renders a clean anchored popover (`card-surface`, closes on `Escape` and outside click).
- On mobile (`< md`): renders a bottom sheet (`sheet-surface`, `animate-sheet-in`, backdrop click + `Escape` close).
- Handles loading skeleton, empty state, error state with retry button, item click (optimistic unread decrement + `POST /api/notifications/inbox/read` + `router.push(item.href)`), "Đánh dấu đã đọc tất cả" action, and "Cài đặt thông báo" link to `/settings`.

- [ ] **Step 2: Mount `NotificationBell` in `AppShell`**

- Place `<NotificationBell viewerId={viewerId} size="sm" align="left" />` in the Desktop Sidebar top bar beside `PrivacyToggleButton`.
- Place `<NotificationBell viewerId={viewerId} size="sm" align="right" />` in the Mobile Top Bar beside `PrivacyToggleButton` & `ThemeToggle`, and in the collapsed-sidebar Desktop Top Bar.

- [ ] **Step 3: Run full verification**

Run: `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`
Expected: All pass with 0 errors.

- [ ] **Step 4: Apply migration locally & verify visually in browser**

- Apply `drizzle/0015_*.sql` to the local dev DB (only after user confirmation if needed, or via `pnpm db:migrate`).
- Verify `NotificationBell` renders cleanly on desktop & mobile, shows backfilled `24/12` summary, marks read, and navigates to `/reports`.
