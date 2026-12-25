# In-App Notification Bell & 30-Day Retention Design

## Intent & Why

Monetra currently delivers daily financial summaries exclusively through OS Web Push (`public/monetra-push-sw.js`) and Expo Push. When OS/browser notifications are muted, blocked by Focus Assist / Do Not Disturb, or interrupted by clock/network issues, users have no place inside Monetra to view their daily summaries.

This feature adds an **in-app Notification Bell** that works **independently of OS push permissions** and automatically prunes notification history older than **30 days** to keep the database lightweight.

## Goals

- Provide a Notification Bell in `AppShell` (desktop sidebar top bar, collapsed-sidebar top bar, and mobile top bar) with an unread indicator dot/badge.
- Open a **Popover** on desktop and a **Bottom Sheet / Dialog** on mobile listing recent daily summary notifications (up to 30 days).
- Allow users to click a notification to mark it read and navigate directly to that day's report (`/reports?preset=custom&from=YYYY-MM-DD&to=YYYY-MM-DD`), or mark all as read.
- Respect the user's `hideAmounts` privacy preference when rendering notification bodies.
- Generate daily summaries for the in-app bell even when the user has **no active OS push device** registered, while keeping existing Web/Expo Push delivery intact for registered devices.
- Automatically delete notification records older than **30 days** (`in_app_notifications`, `notification_deliveries`, `notification_occurrences`, and unreferenced `notification_snapshots`) inside the existing scheduled batch worker.
- Backfill recent `notification_snapshots` (within the last 30 days) into `in_app_notifications` during migration so existing summaries (such as today's) appear immediately.

## Non-Goals & Anti-Goals

- **Non-goal:** Real-time WebSocket/SSE push streaming — lightweight fetch on app load + window focus (matching `NotificationSettingsCard`) is sufficient for once-daily summaries.
- **Non-goal:** Adding new notification categories beyond `daily-summary` in this iteration (though the schema supports future `kind` values cleanly).
- **Anti-goal:** Polling every few seconds or adding heavy client state; cluttering the Quiet Luxury top bar with loud red counters when there are no unread items.

## Approaches Considered

### Approach A (Selected): Dedicated `in_app_notifications` table + decoupled scheduler + 30-day cleanup
- **Schema:** Add `in_app_notifications` (`id`, `user_id`, `kind`, `day`, `snapshot_id`, `read_at`, `created_at`) with unique index `(user_id, kind, day)` and index `(user_id, created_at desc)`.
- **Trade-off:** Adds one small table and Drizzle migration, in exchange for clean separation between push delivery queues and UI inbox state, easy extensibility for future notification types, and clean retention pruning.

### Approach B (Rejected): Add `read_at` directly to `notification_occurrences`
- **Trade-off:** Smaller schema diff (1 column), but couples UI inbox state to an internal worker orchestration table and blocks supporting non-daily-summary notifications later.

## Architecture & Data Model

### 1. Database Schema (`src/db/schema/notifications.ts`)
Add table `in_app_notifications`:
- `id`: `uuid` PK (`defaultRandom()`)
- `userId`: `text` FK -> `user.id` (`onDelete: 'cascade'`), not null
- `kind`: `text` (`'daily-summary'`), not null, default `'daily-summary'`
- `day`: `text` (`YYYY-MM-DD`), not null
- `snapshotId`: `uuid` FK -> `notification_snapshots.id` (`onDelete: 'cascade'`), not null
- `readAt`: `timestamp` (`withTimezone: true`), nullable
- `createdAt`: `timestamp` (`withTimezone: true`), not null, default `now()`
- Indexes:
  - `uniqueIndex('in_app_notification_owner_kind_day').on(userId, kind, day)`
  - `index('in_app_notification_owner_created').on(userId, createdAt)`
  - `index('in_app_notification_created_at').on(createdAt)` (for fast 30-day cleanup)

### 2. Decoupled Daily Summary Generation (`occurrence-repository.ts`, `queue-repository.ts`, `repository.ts`)
- **Schedule initialization:** Ensure authenticated users have a `notification_settings` row with `next_notification_at` populated (without requiring an active push registration).
- **`discoverOccurrences(now)`:** Advance `next_notification_at` to the next day regardless of whether active OS push registrations exist, and insert into `notification_occurrences` for every due user (not gated by `notification_registrations`).
- **`materializePage(now, limit)`:**
  - Always create/reuse `notification_snapshots` for every due `notification_occurrences` row and insert the corresponding row into `in_app_notifications` (`on conflict do nothing`).
  - Continue enqueueing `notification_deliveries` only for active `notification_registrations` where `r.enabled_at < o.scheduled_at`.

### 3. Automatic 30-Day Data Retention (`cleanup-repository.ts` + `worker.ts`)
- Run `cleanupExpiredNotifications(now, deadline)` at the end of `runDailySummaryBatch(now)` when remaining time budget permits (`Date.now() < workDeadline`).
- Cutoff: `now - 30 days` (`30 * 86_400_000` ms).
- Bounded deletion order (safe with foreign keys, max 500 rows per table per tick so cleanup never slows down due deliveries):
  1. Delete from `in_app_notifications` where `created_at < cutoff`.
  2. Delete from `notification_deliveries` where `scheduled_at < cutoff`.
  3. Delete from `notification_occurrences` where `scheduled_at < cutoff`.
  4. Delete from `notification_snapshots` where `cutoff < cutoffDate` and not referenced by any remaining `in_app_notifications` or `notification_deliveries`.

### 4. API Endpoints (`src/app/api/notifications/inbox/`)
- `GET /api/notifications/inbox`
  - Auth-guarded (`getSessionUserId()`).
  - Queries up to 30 newest `in_app_notifications` joined with `notification_snapshots` for the current user, plus `hideAmounts` from `notification_settings`.
  - Formats `title`, `body`, and `href` (`/reports?preset=custom&from=<day>&to=<day>`) using existing `formatSummaryMessage` + `getSummaryReportPath` so copy matches OS Push identically.
  - Returns `{ items: InAppNotificationDto[], unreadCount: number }`.
- `POST /api/notifications/inbox/read`
  - Auth-guarded + Zod validated (`{ id: uuid }` or `{ all: true }`).
  - Sets `read_at = now()` where `read_at is null` and `user_id = sessionUserId`.
  - Returns `{ unreadCount: number }`.

### 5. UI & Interaction (`NotificationBell` in `src/features/notifications/components/notification-bell.tsx`, wired into `AppShell`)
- **Placement:**
  - Desktop Sidebar top bar: beside `PrivacyToggleButton` and collapse toggle.
  - Collapsed-sidebar desktop top bar: beside `PrivacyToggleButton` and `ThemeToggle`.
  - Mobile top bar: beside `PrivacyToggleButton`, `ThemeToggle`, and utility menu button (`40x40` touch target).
- **Unread indicator:** Subtle accent dot (or compact badge when `unreadCount > 0`) on the Bell icon; no badge when `unreadCount === 0`.
- **Panel:**
  - Desktop: Floating popover anchored cleanly to the bell button (closes on Escape / outside click).
  - Mobile: Bottom sheet (`sheet-surface`, `animate-sheet-in`) for thumb-friendly iOS/mobile UX.
- **States:** Loading skeleton, Empty state ("Chưa có thông báo nào — Tổng kết hằng ngày sẽ xuất hiện tại đây vào giờ bạn đã chọn."), Error state with retry, Populated list with unread dot, relative/formatted date, summary text, "Đánh dấu đã đọc tất cả", and link to Settings (`/settings`).
- **Refresh:** Fetch on mount and when the browser tab regains focus (`window.addEventListener('focus', ...)`).

## Testing Strategy

- **Unit tests:**
  - `in-app` formatting & `hideAmounts` behavior.
  - 30-day cutoff calculation.
  - Inbox read schema validation.
- **Integration tests:**
  - Decoupled discovery/materialization creates `in_app_notifications` even with 0 active push registrations.
  - `GET /api/notifications/inbox` and `POST /api/notifications/inbox/read` (single + mark-all + cross-user isolation).
  - `cleanupExpiredNotifications` deletes rows older than 30 days while preserving rows within 30 days.
- **Verification:** `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`, and visual verification in browser (desktop & mobile).
