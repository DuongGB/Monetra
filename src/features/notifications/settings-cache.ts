import type { NotificationDeviceClient } from './client';
import { notificationApi } from './client-state';
import type { DeviceStatus, NotificationSettings, NotificationUnavailableReason } from './contract';

const CACHE_LIFETIME_MS = 60_000;

function createCachedValue<T>() {
  let value: T | undefined;
  let validUntil = 0;
  let pending: Promise<T> | undefined;
  let version = 0;

  function request(load: () => Promise<T>): Promise<T> {
    validUntil = 0;
    const requestVersion = ++version;
    pending = Promise.resolve()
      .then(load)
      .then((next) => {
        if (version === requestVersion) {
          value = next;
          validUntil = Date.now() + CACHE_LIFETIME_MS;
        }
        return next;
      })
      .finally(() => {
        if (version === requestVersion) pending = undefined;
      });
    return pending;
  }

  return {
    read(load: () => Promise<T>, force: boolean) {
      if (pending) return pending;
      if (!force && value !== undefined && Date.now() < validUntil) return Promise.resolve(value);
      return request(load);
    },
    replace(load: () => Promise<T>) {
      // A save supersedes an older GET; remounts await the save instead of fetching stale data.
      return request(load);
    },
  };
}

type DeviceSnapshot = { status: DeviceStatus; reason: NotificationUnavailableReason | null };

function createAccountCache(viewerId: string) {
  return {
    viewerId,
    settings: createCachedValue<NotificationSettings>(),
    device: createCachedValue<DeviceSnapshot>(),
    client: null as NotificationDeviceClient | null,
  };
}

let accountCache: ReturnType<typeof createAccountCache> | null = null;

function forAccount(viewerId: string) {
  if (accountCache?.viewerId !== viewerId) accountCache = createAccountCache(viewerId);
  return accountCache;
}

export function clearNotificationSettingsCache() {
  accountCache = null;
}

export function loadNotificationSettings(viewerId: string, force = false) {
  return forAccount(viewerId).settings.read(
    () => notificationApi<NotificationSettings>('settings'),
    force,
  );
}

export function saveNotificationSettings(
  viewerId: string,
  patch: Partial<Pick<NotificationSettings, 'hideAmounts' | 'notificationTime'>>,
) {
  return forAccount(viewerId).settings.replace(() =>
    notificationApi<NotificationSettings>('settings', 'PATCH', patch),
  );
}

export function invalidateNotificationDeviceStatus(viewerId: string) {
  forAccount(viewerId).device = createCachedValue<DeviceSnapshot>();
}

export function loadNotificationDeviceStatus(
  viewerId: string,
  client: NotificationDeviceClient,
  force = false,
) {
  const cache = forAccount(viewerId);
  if (cache.client !== client) {
    cache.client = client;
    cache.device = createCachedValue<DeviceSnapshot>();
  }
  return cache.device.read(
    async () => ({
      status: await client.getStatus(),
      reason: client.getUnavailableReason?.() ?? null,
    }),
    force,
  );
}
