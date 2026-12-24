export type DevSchedulerHandle = {
  stop: () => void;
};

export type DevSchedulerOptions = {
  intervalMs?: number;
  initialDelayMs?: number;
  runBatch?: () => Promise<unknown>;
  onError?: (error: unknown) => void;
  env?: NodeJS.ProcessEnv;
};

const SCHEDULER_KEY = Symbol.for('monetra.devNotificationScheduler');
const DEFAULT_INITIAL_DELAY_MS = 5_000;
const DEFAULT_INTERVAL_MS = 30_000;

type GlobalWithScheduler = typeof globalThis & {
  [SCHEDULER_KEY]?: DevSchedulerHandle;
};

export function shouldRunDevNotificationScheduler(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === 'development' && env.NOTIFICATION_DEV_SCHEDULER !== 'false' && !env.VITEST;
}

function formatSafeError(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' && code.length > 0 ? `${error.name}:${code}` : error.name;
  }
  return 'UnknownError';
}

export function startDevNotificationScheduler(options: DevSchedulerOptions = {}): DevSchedulerHandle | null {
  const env = options.env ?? process.env;
  if (!shouldRunDevNotificationScheduler(env)) return null;

  const store = globalThis as GlobalWithScheduler;
  if (store[SCHEDULER_KEY]) return store[SCHEDULER_KEY];

  const initialDelayMs = options.initialDelayMs ?? DEFAULT_INITIAL_DELAY_MS;
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  const runBatch = options.runBatch ?? (async () => {
    const { runDailySummaryBatch } = await import('./worker');
    return runDailySummaryBatch();
  });
  const onError = options.onError ?? ((error: unknown) => {
    console.warn(`[notifications] Dev scheduler tick failed (${formatSafeError(error)}).`);
  });

  let inFlight = false;
  let stopped = false;
  let intervalTimer: ReturnType<typeof setInterval> | null = null;

  const tick = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      await runBatch();
    } catch (error) {
      onError(error);
    } finally {
      inFlight = false;
    }
  };

  const initialTimer = setTimeout(() => {
    if (stopped) return;
    void tick();
    intervalTimer = setInterval(() => {
      void tick();
    }, intervalMs);
    intervalTimer.unref?.();
  }, initialDelayMs);
  initialTimer.unref?.();

  const handle: DevSchedulerHandle = {
    stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(initialTimer);
      if (intervalTimer) {
        clearInterval(intervalTimer);
        intervalTimer = null;
      }
      if (store[SCHEDULER_KEY] === handle) {
        delete store[SCHEDULER_KEY];
      }
    },
  };

  store[SCHEDULER_KEY] = handle;
  return handle;
}
