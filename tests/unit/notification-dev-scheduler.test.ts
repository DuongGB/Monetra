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
      .mockImplementationOnce(() => new Promise<void>((resolve) => { resolveFirst = resolve; }))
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

  it('logs a safe error name/code by default without throwing', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const err = Object.assign(new Error('postgres://secret@host/db'), { code: 'ECONNREFUSED' });
    const runBatch = vi.fn().mockRejectedValueOnce(err);

    handle = startDevNotificationScheduler({
      env: { NODE_ENV: 'development' },
      initialDelayMs: 5_000,
      intervalMs: 30_000,
      runBatch,
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(warnSpy).toHaveBeenCalledWith('[notifications] Dev scheduler tick failed (Error:ECONNREFUSED).');
  });
});

describe('instrumentation register', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('skips starting the dev scheduler outside nodejs development runtime', async () => {
    const { register } = await import('@/instrumentation');
    const schedulerMod = await import('@/features/notifications/dev-scheduler');
    const spy = vi.spyOn(schedulerMod, 'startDevNotificationScheduler').mockReturnValue(null);

    vi.stubEnv('NEXT_RUNTIME', 'edge');
    vi.stubEnv('NODE_ENV', 'development');
    await register();
    expect(spy).not.toHaveBeenCalled();

    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('NODE_ENV', 'production');
    await register();
    expect(spy).not.toHaveBeenCalled();

    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('NODE_ENV', 'development');
    await register();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
