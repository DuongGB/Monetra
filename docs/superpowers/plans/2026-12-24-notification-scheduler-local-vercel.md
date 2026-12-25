# Notification Scheduler (Local Dev & Vercel Schedules) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Automatically trigger daily summary push notifications on both local development (`pnpm dev`) and Vercel Hobby production at \$0 cost using Next.js `instrumentation.ts` and Vercel Schedules (beta).

**Architecture:** On Vercel Hobby, `vercel.json` declares a static schedule (`*/15 * * * *`) calling `GET /api/cron/daily-summary` with Vercel's automatic `Authorization: Bearer <CRON_SECRET>` header (and the route also accepts `POST` for dashboard/manual triggers). On local development, `src/instrumentation.ts` dynamically loads a Node.js-only singleton poller (`src/features/notifications/dev-scheduler.ts`) that invokes `runDailySummaryBatch()` every 30 seconds with overlap protection and safe error handling.

**Tech Stack:** Next.js 16 App Router (`instrumentation.ts`), TypeScript, Vercel Schedules (beta), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-notification-scheduler-local-vercel-design.md`

## Global Constraints

- **\$0 / Vercel Hobby compatible:** `vercel.json` schedule must be `*/15 * * * *` (~2,880 runs/month < 5,000 Hobby limit) and must NOT set a custom `jitter` property.
- **No schema or worker logic changes:** reuse existing `runDailySummaryBatch()` in `src/features/notifications/worker.ts` without modifying DB schema, occurrence windows, or retry logic.
- **Strict environment isolation:** dev scheduler must NEVER start in production, preview, Edge runtime, or Vitest (`process.env.VITEST`), and must honor `NOTIFICATION_DEV_SCHEDULER=false`.
- **No secret/PII leakage:** error logs must never print `CRON_SECRET`, VAPID keys, push endpoints/tokens, or user financial data.
- **Vietnamese documentation style** matching `docs/daily-summary-notifications.md`.

## Review Focus

1. **Non-dev / test / opt-out environments:** `NODE_ENV !== 'development'`, `VITEST` set, or `NOTIFICATION_DEV_SCHEDULER=false` must return `null` and schedule zero timers (pinned in Task 1).
2. **HMR / repeated `register()` calls:** calling `startDevNotificationScheduler()` multiple times must reuse the singleton on `globalThis` and never spawn duplicate intervals (pinned in Task 1).
3. **Slow tick overlap:** if a `runDailySummaryBatch()` tick takes longer than 30 seconds, the next interval tick must be skipped until the in-flight tick settles (pinned in Task 1).
4. **Transient tick failure:** a rejected `runDailySummaryBatch()` promise must not cause an unhandled rejection, must report safely via `onError`, and must allow subsequent ticks to keep running (pinned in Task 1).
5. **Vercel Hobby schedule shape & `GET`/`POST` cron auth:** `vercel.json` must declare `schedules["daily-summary"]` at `*/15 * * * *` with `requestMethod: "GET"` and no custom `jitter`; `/api/cron/daily-summary` must authorize both `GET` and `POST` via `CRON_SECRET` and reject missing/wrong tokens with `401` (pinned in Task 2).

---

### Task 1: Local Dev Notification Scheduler & Next.js Instrumentation Hook

**Files:**
- Create: `src/features/notifications/dev-scheduler.ts`
- Create: `src/instrumentation.ts`
- Test: `tests/unit/notification-dev-scheduler.test.ts`

**Interfaces:**
- Consumes: `runDailySummaryBatch` from `@/features/notifications/worker`
- Produces:
  - `DevSchedulerHandle = { stop: () => void }` in `src/features/notifications/dev-scheduler.ts`
  - `DevSchedulerOptions = { intervalMs?: number; initialDelayMs?: number; runBatch?: () => Promise<unknown>; onError?: (error: unknown) => void; env?: NodeJS.ProcessEnv }`
  - `shouldRunDevNotificationScheduler(env?: NodeJS.ProcessEnv): boolean`
  - `startDevNotificationScheduler(options?: DevSchedulerOptions): DevSchedulerHandle | null`
  - `register(): Promise<void>` in `src/instrumentation.ts`

- [ ] **Step 1: Write failing unit tests in `tests/unit/notification-dev-scheduler.test.ts`**

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  shouldRunDevNotificationScheduler,
  startDevNotificationScheduler,
  type DevSchedulerHandle,
} from '@/features/notifications/dev-scheduler';

describe('dev notification scheduler', () => {
  let handle: DevSchedulerHandle | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    handle?.stop();
    handle = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('only enables in development when not in vitest and not explicitly disabled', () => {
    expect(shouldRunDevNotificationScheduler({ NODE_ENV: 'development' })).toBe(true);
    expect(shouldRunDevNotificationScheduler({ NODE_ENV: 'production' })).toBe(false);
    expect(shouldRunDevNotificationScheduler({ NODE_ENV: 'test' })).toBe(false);
    expect(shouldRunDevNotificationScheduler({ NODE_ENV: 'development', VITEST: 'true' })).toBe(false);
    expect(shouldRunDevNotificationScheduler({ NODE_ENV: 'development', NOTIFICATION_DEV_SCHEDULER: 'false' })).toBe(false);
  });

  it('returns null and schedules nothing when disabled by env', async () => {
    const runBatch = vi.fn().mockResolvedValue(undefined);
    handle = startDevNotificationScheduler({ env: { NODE_ENV: 'production' }, runBatch });
    expect(handle).toBeNull();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runBatch).not.toHaveBeenCalled();
  });

  it('runs after initial delay and then every interval', async () => {
    const runBatch = vi.fn().mockResolvedValue(undefined);
    handle = startDevNotificationScheduler({
      env: { NODE_ENV: 'development' },
      initialDelayMs: 5_000,
      intervalMs: 30_000,
      runBatch,
    });
    expect(handle).not.toBeNull();
    await vi.advanceTimersByTimeAsync(4_999);
    expect(runBatch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(runBatch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(runBatch).toHaveBeenCalledTimes(2);
  });

  it('reuses the global singleton across repeated calls (HMR safety)', async () => {
    const firstBatch = vi.fn().mockResolvedValue(undefined);
    const secondBatch = vi.fn().mockResolvedValue(undefined);
    handle = startDevNotificationScheduler({
      env: { NODE_ENV: 'development' },
      initialDelayMs: 5_000,
      intervalMs: 30_000,
      runBatch: firstBatch,
    });
    const secondHandle = startDevNotificationScheduler({
      env: { NODE_ENV: 'development' },
      initialDelayMs: 5_000,
      intervalMs: 30_000,
      runBatch: secondBatch,
    });
    expect(secondHandle).toBe(handle);
    await vi.advanceTimersByTimeAsync(35_000);
    expect(firstBatch).toHaveBeenCalledTimes(2);
    expect(secondBatch).not.toHaveBeenCalled();
  });

  it('skips overlapping ticks while a batch is still in flight', async () => {
    let resolveFirst!: () => void;
    const runBatch = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(() => new Promise<void>(resolve => { resolveFirst = resolve; }))
      .mockResolvedValue(undefined);

    handle = startDevNotificationScheduler({
      env: { NODE_ENV: 'development' },
      initialDelayMs: 5_000,
      intervalMs: 30_000,
      runBatch,
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(runBatch).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(runBatch).toHaveBeenCalledTimes(1);

    resolveFirst();
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(runBatch).toHaveBeenCalledTimes(2);
  });

  it('catches batch errors via onError and continues subsequent ticks', async () => {
    const err = new Error('db offline');
    const runBatch = vi.fn().mockRejectedValueOnce(err).mockResolvedValue(undefined);
    const onError = vi.fn();

    handle = startDevNotificationScheduler({
      env: { NODE_ENV: 'development' },
      initialDelayMs: 5_000,
      intervalMs: 30_000,
      runBatch,
      onError,
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(onError).toHaveBeenCalledWith(err);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(runBatch).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm exec vitest run --project unit tests/unit/notification-dev-scheduler.test.ts`
Expected: FAIL because `src/features/notifications/dev-scheduler.ts` does not exist.

- [ ] **Step 3: Implement `src/features/notifications/dev-scheduler.ts`**

Implement:
- `shouldRunDevNotificationScheduler(env: NodeJS.ProcessEnv = process.env): boolean` returning `env.NODE_ENV === 'development' && env.NOTIFICATION_DEV_SCHEDULER !== 'false' && !env.VITEST`.
- Singleton storage on `globalThis` keyed by `Symbol.for('monetra.devNotificationScheduler')`.
- `startDevNotificationScheduler(options: DevSchedulerOptions = {}): DevSchedulerHandle | null`:
  - Returns `null` if `!shouldRunDevNotificationScheduler(options.env ?? process.env)`.
  - Returns existing handle if singleton is already active.
  - Schedules `setTimeout` (`initialDelayMs = 5_000`) and `setInterval` (`intervalMs = 30_000`), calling `.unref?.()` on both timers.
  - Guards `tick()` with `inFlight` boolean; catches errors and invokes `options.onError ?? (() => console.warn('[notifications] Dev scheduler tick failed.'))` (never logging secrets or payloads).
  - `stop()` clears both timers and deletes the `globalThis` singleton slot.

- [ ] **Step 4: Create `src/instrumentation.ts`**

Implement `export async function register(): Promise<void>`:
- Check `if (process.env.NEXT_RUNTIME !== 'nodejs') return;`.
- Check `if (process.env.NODE_ENV !== 'development' || process.env.NOTIFICATION_DEV_SCHEDULER === 'false' || process.env.VITEST) return;`.
- Dynamically `const { startDevNotificationScheduler } = await import('@/features/notifications/dev-scheduler');` and call `startDevNotificationScheduler()`.

- [ ] **Step 5: Run unit tests to verify they pass**

Run: `pnpm exec vitest run --project unit tests/unit/notification-dev-scheduler.test.ts`
Expected: PASS (all 6 tests green).

- [ ] **Step 6: Commit**

```bash
git add src/features/notifications/dev-scheduler.ts src/instrumentation.ts tests/unit/notification-dev-scheduler.test.ts
git commit -m "feat(notifications): add local dev auto-scheduler via Next.js instrumentation"
```

---

### Task 2: Vercel Schedules Config, Cron Route `POST` Support & Documentation

**Files:**
- Modify: `vercel.json:1-10`
- Modify: `src/app/api/cron/daily-summary/route.ts:1-12`
- Modify: `.env.example:25-32`
- Modify: `docs/daily-summary-notifications.md:29-56`
- Test: `tests/unit/notification-cron-config.test.ts`

**Interfaces:**
- Consumes: `runDailySummaryBatch` from `@/features/notifications/worker`
- Produces:
  - `schedules["daily-summary"]` in `vercel.json`
  - `GET(request: Request): Promise<Response>` and `POST(request: Request): Promise<Response>` in `src/app/api/cron/daily-summary/route.ts`

- [ ] **Step 1: Write failing unit tests in `tests/unit/notification-cron-config.test.ts`**

```ts
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/notifications/worker', () => ({
  runDailySummaryBatch: vi.fn(),
}));

import { runDailySummaryBatch } from '@/features/notifications/worker';
import { GET, POST } from '@/app/api/cron/daily-summary/route';

describe('vercel schedules & daily-summary cron route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    process.env.CRON_SECRET = 'test-cron-secret-value-123456';
    vi.mocked(runDailySummaryBatch).mockResolvedValue({
      discovered: 0,
      attempted: 0,
      accepted: 0,
      remaining: false,
    });
  });

  it('declares a Hobby-compatible 15-minute schedule in vercel.json without custom jitter', () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
      schedules?: Record<string, { schedule?: string; path?: string; requestMethod?: string; jitter?: unknown }>;
    };
    const job = config.schedules?.['daily-summary'];
    expect(job).toEqual({
      schedule: '*/15 * * * *',
      path: '/api/cron/daily-summary',
      requestMethod: 'GET',
    });
    expect(job?.jitter).toBeUndefined();
  });

  it('rejects unauthorized GET and POST requests with 401', async () => {
    const unauthGet = await GET(new Request('https://monetra.test/api/cron/daily-summary'));
    const unauthPost = await POST(new Request('https://monetra.test/api/cron/daily-summary', { method: 'POST' }));
    expect(unauthGet.status).toBe(401);
    expect(unauthPost.status).toBe(401);
    expect(runDailySummaryBatch).not.toHaveBeenCalled();
  });

  it('runs the daily summary batch for authorized GET and POST requests', async () => {
    const headers = { authorization: 'Bearer test-cron-secret-value-123456' };
    const getRes = await GET(new Request('https://monetra.test/api/cron/daily-summary', { headers }));
    const postRes = await POST(new Request('https://monetra.test/api/cron/daily-summary', { method: 'POST', headers }));
    expect(getRes.status).toBe(200);
    expect(postRes.status).toBe(200);
    expect(runDailySummaryBatch).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm exec vitest run --project unit tests/unit/notification-cron-config.test.ts`
Expected: FAIL because `vercel.json` has no `schedules` block and `route.ts` does not export `POST`.

- [ ] **Step 3: Add `schedules["daily-summary"]` to `vercel.json`**

Add to `vercel.json` (preserving all existing keys):
```json
  "schedules": {
    "daily-summary": {
      "schedule": "*/15 * * * *",
      "path": "/api/cron/daily-summary",
      "requestMethod": "GET"
    }
  }
```

- [ ] **Step 4: Export `POST` alias in `src/app/api/cron/daily-summary/route.ts`**

Extract `async function handle(request: Request)` containing the existing `timingSafeEqual` `CRON_SECRET` check and `runDailySummaryBatch()` call, and export both `GET = handle` and `POST = handle` (keeping `runtime = 'nodejs'` and `maxDuration = 60`).

- [ ] **Step 5: Update `.env.example` and `docs/daily-summary-notifications.md`**

- In `.env.example`: update the daily summary comment to mention Vercel Schedules (`*/15 * * * *` on Hobby) and add optional `# NOTIFICATION_DEV_SCHEDULER=false` comment for opting out of local dev polling.
- In `docs/daily-summary-notifications.md`: update the scheduler section to explain:
  1. **Vercel Schedules (default, \$0 on Hobby)**: configured in `vercel.json` at `*/15 * * * *` (~2,880 runs/month < 5,000 Hobby limit, 0–15 min jitter, fits inside Monetra's 1-hour delivery window). Requires `CRON_SECRET` and `WEB_PUSH_*` set in Vercel env vars followed by a new deployment.
  2. **Local development**: `src/instrumentation.ts` automatically runs `runDailySummaryBatch()` every 30s during `pnpm dev` (disable with `NOTIFICATION_DEV_SCHEDULER=false`).
  3. **Optional 1-minute precision**: upgrade to Vercel Pro (`* * * * *`) or keep an external scheduler (`cron-job.org`).

- [ ] **Step 6: Run unit tests, typecheck, and lint**

Run:
```powershell
pnpm exec vitest run --project unit tests/unit/notification-cron-config.test.ts tests/unit/notification-dev-scheduler.test.ts; pnpm test:unit; pnpm typecheck; pnpm lint
```
Expected: All unit tests PASS, `tsc --noEmit` exits 0, `eslint .` exits 0.

- [ ] **Step 7: Commit**

```bash
git add vercel.json src/app/api/cron/daily-summary/route.ts .env.example docs/daily-summary-notifications.md tests/unit/notification-cron-config.test.ts
git commit -m "feat(notifications): configure Vercel Schedules and document local/Hobby setup"
```
