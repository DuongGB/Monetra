import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationDeviceClient } from '@/features/notifications/client';
import { notificationApi } from '@/features/notifications/client-state';
import type { NotificationSettings } from '@/features/notifications/contract';
import {
  clearNotificationSettingsCache,
  invalidateNotificationDeviceStatus,
  loadNotificationDeviceStatus,
  loadNotificationSettings,
  saveNotificationSettings,
} from '@/features/notifications/settings-cache';

vi.mock('@/features/notifications/client-state', () => ({ notificationApi: vi.fn() }));

const settings: NotificationSettings = {
  hideAmounts: false,
  notificationTime: '08:00',
  nextNotificationAt: null,
  webPushPublicKey: null,
  nativeAvailable: false,
};

describe('notification settings navigation cache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    clearNotificationSettingsCache();
    vi.mocked(notificationApi).mockResolvedValue(settings);
  });

  afterEach(() => vi.useRealTimers());

  it('shares pending requests and reuses settings on remount until 60 seconds expire', async () => {
    const first = loadNotificationSettings('viewer-a');
    const second = loadNotificationSettings('viewer-a');
    expect(first).toBe(second);
    await first;
    await expect(loadNotificationSettings('viewer-a')).resolves.toEqual(settings);
    expect(notificationApi).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    await loadNotificationSettings('viewer-a');
    expect(notificationApi).toHaveBeenCalledTimes(2);
  });

  it('refreshes on external changes and retries failed loads instead of caching errors', async () => {
    await loadNotificationSettings('viewer-a');
    vi.mocked(notificationApi).mockRejectedValueOnce(new Error('offline'));
    await expect(loadNotificationSettings('viewer-a', true)).rejects.toThrow('offline');
    await loadNotificationSettings('viewer-a');
    expect(notificationApi).toHaveBeenCalledTimes(3);
  });

  it('keeps account data separate and clears it at sign-out', async () => {
    await loadNotificationSettings('viewer-a');
    const otherSettings = { ...settings, hideAmounts: true };
    vi.mocked(notificationApi).mockResolvedValueOnce(otherSettings);
    await expect(loadNotificationSettings('viewer-b')).resolves.toEqual(otherSettings);
    await expect(loadNotificationSettings('viewer-a')).resolves.toEqual(settings);
    clearNotificationSettingsCache();
    await loadNotificationSettings('viewer-a');
    expect(notificationApi).toHaveBeenCalledTimes(4);
  });

  it('retains saved values on remount even if an older GET completes afterward', async () => {
    let resolveInitial!: (value: NotificationSettings) => void;
    vi.mocked(notificationApi).mockReturnValueOnce(
      new Promise<NotificationSettings>((resolve) => {
        resolveInitial = resolve;
      }),
    );
    const initial = loadNotificationSettings('viewer-a');
    await Promise.resolve();
    const saved = { ...settings, notificationTime: '09:30' };
    vi.mocked(notificationApi).mockResolvedValueOnce(saved);
    const save = saveNotificationSettings('viewer-a', { notificationTime: '09:30' });
    expect(loadNotificationSettings('viewer-a')).toBe(save);
    await save;
    resolveInitial(settings);
    await initial;
    await expect(loadNotificationSettings('viewer-a')).resolves.toEqual(saved);
    expect(notificationApi).toHaveBeenCalledTimes(2);
  });

  it('does not let a previous account request overwrite the current account cache', async () => {
    let resolvePrevious!: (value: NotificationSettings) => void;
    vi.mocked(notificationApi).mockReturnValueOnce(
      new Promise<NotificationSettings>((resolve) => {
        resolvePrevious = resolve;
      }),
    );
    const previous = loadNotificationSettings('viewer-a');
    await Promise.resolve();
    const current = { ...settings, hideAmounts: true };
    vi.mocked(notificationApi).mockResolvedValueOnce(current);
    await loadNotificationSettings('viewer-b');
    resolvePrevious(settings);
    await previous;
    await expect(loadNotificationSettings('viewer-b')).resolves.toEqual(current);
    expect(notificationApi).toHaveBeenCalledTimes(2);
  });

  it('retries after a failed save instead of caching the optimistic change', async () => {
    await loadNotificationSettings('viewer-a');
    vi.mocked(notificationApi).mockRejectedValueOnce(new Error('save failed'));
    await expect(saveNotificationSettings('viewer-a', { hideAmounts: true })).rejects.toThrow(
      'save failed',
    );
    await expect(loadNotificationSettings('viewer-a')).resolves.toEqual(settings);
    expect(notificationApi).toHaveBeenCalledTimes(3);
  });

  it('reuses device checks but refreshes after device changes and client replacement', async () => {
    const client: NotificationDeviceClient = {
      getStatus: vi.fn().mockResolvedValue('enabled'),
      getUnavailableReason: () => null,
      enable: vi.fn(),
      disable: vi.fn(),
      sendTest: vi.fn(),
    };
    await loadNotificationDeviceStatus('viewer-a', client);
    await loadNotificationDeviceStatus('viewer-a', client);
    expect(client.getStatus).toHaveBeenCalledTimes(1);
    invalidateNotificationDeviceStatus('viewer-a');
    await loadNotificationDeviceStatus('viewer-a', client);
    expect(client.getStatus).toHaveBeenCalledTimes(2);
    const nativeClient = {
      ...client,
      getStatus: vi.fn().mockResolvedValue('unavailable'),
      getUnavailableReason: () => 'expo-go' as const,
    };
    await expect(loadNotificationDeviceStatus('viewer-a', nativeClient)).resolves.toEqual({
      status: 'unavailable',
      reason: 'expo-go',
    });
    expect(nativeClient.getStatus).toHaveBeenCalledTimes(1);
  });
});
