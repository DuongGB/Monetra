import { expect, test } from '@playwright/test';
import { register } from './register';

test.describe('mobile notification inbox', () => {
  test.use({ viewport: { width: 382, height: 833 }, hasTouch: true, isMobile: true });

  const item = {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Monetra · Tổng kết 24/12',
    body: 'Thu 0 ₫',
    createdAt: new Date().toISOString(),
    readAt: null,
    href: '/reports?preset=custom&from=2026-12-24&to=2026-12-24',
  };

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/notifications/inbox', route =>
      route.fulfill({ json: { items: [item], unreadCount: 1 } }),
    );
    await page.route('**/api/notifications/inbox/read', route =>
      route.fulfill({ json: { unreadCount: 0 } }),
    );
    await register(page, `inbox-${Date.now()}@example.com`, 'Mobile Inbox', 'test passphrase 123');
    await page.getByRole('button', { name: 'Thông báo (1 chưa đọc)' }).tap();
  });

  test('tapping a notification sends its ID and opens its report', async ({ page }) => {
    const inbox = page.getByRole('dialog', { name: 'Hộp thư thông báo' });
    const read = page.waitForRequest('**/api/notifications/inbox/read');
    await inbox.getByText(item.title).tap();
    expect((await read).postDataJSON()).toEqual({ id: item.id });
    await expect(page).toHaveURL(item.href);
  });

  test('marking all read clears the badge and keeps the inbox open', async ({ page }) => {
    const inbox = page.getByRole('dialog', { name: 'Hộp thư thông báo' });
    const read = page.waitForRequest('**/api/notifications/inbox/read');
    await inbox.getByRole('button', { name: 'Đọc tất cả' }).tap();
    expect((await read).postDataJSON()).toEqual({ all: true });
    await expect(page.getByRole('button', { name: 'Thông báo', exact: true })).toBeVisible();
    await expect(inbox).toBeVisible();
  });
});

test('notification controls preserve consent and account privacy on desktop and phone', async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0;
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' });
    Notification.requestPermission = async () => { calls++; return 'denied'; };
    Object.defineProperty(window, '__notificationPermissionCalls', { get: () => calls });
  });
  await register(page, `notifications-${Date.now()}@example.com`, 'Notification Test', 'test passphrase 123');
  await page.goto('/settings');
  const section = page.getByRole('region', { name: 'Thông báo tổng kết hằng ngày' });
  await expect(section.getByRole('button', { name: 'Bật thông báo trên thiết bị này' })).toBeEnabled();
  await expect(section.getByLabel('Giờ nhận thông báo', { exact: true })).toHaveValue('00:00');
  await section.getByLabel('Giờ nhận thông báo', { exact: true }).fill('08:00');
  await section.getByRole('button', { name: 'Lưu giờ' }).click();
  await expect(section.getByRole('status')).toContainText('Đã lưu giờ');
  expect(await page.evaluate(() => (window as unknown as { __notificationPermissionCalls: number }).__notificationPermissionCalls)).toBe(0);
  await section.getByRole('button', { name: 'Bật thông báo trên thiết bị này' }).click();
  await expect(section.getByRole('status')).toContainText('Thông báo chưa được cho phép');
  await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/notifications/settings') && response.request().method() === 'PATCH' && response.ok()),
    section.getByLabel('Ẩn số tiền trong thông báo').check(),
  ]);
  await page.reload();
  await expect(section.getByLabel('Giờ nhận thông báo', { exact: true })).toHaveValue('08:00');
  await expect(section.getByLabel('Ẩn số tiền trong thông báo')).toBeChecked();
  await page.setViewportSize({ width: 1440, height: 1100 });
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/notifications-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await section.scrollIntoViewIfNeeded();
  await expect(section).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/notifications-mobile.png' });
});

test('Expo Go shows that push is not enabled and explains the required installed build', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, '__monetraNotificationNonce', { value: 'test-native-nonce' });
    Object.defineProperty(window, 'ReactNativeWebView', { value: { postMessage(raw: string) {
      const request = JSON.parse(raw);
      const reply = { channel: request.channel, requestId: request.requestId, status: request.action === 'status' ? 'unavailable' : 'disabled', ...(request.action === 'status' ? { unavailableReason: 'expo-go' } : {}) };
      queueMicrotask(() => window.dispatchEvent(new CustomEvent('monetra-notification-response', { detail: reply })));
    } } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page, `notifications-expo-go-${Date.now()}@example.com`, 'Expo Go Test', 'test passphrase 123');
  await page.goto('/settings');
  const section = page.getByRole('region', { name: 'Thông báo tổng kết hằng ngày' });
  await expect(section.getByText('Chưa bật', { exact: true })).toBeVisible();
  await expect(section.getByText(/Expo Go không hỗ trợ thông báo đẩy/)).toBeVisible();
  await expect(section.getByRole('button', { name: 'Không thể bật trong Expo Go' })).toBeDisabled();
  const settingsUrl = '**/api/notifications/settings';
  await page.route(settingsUrl, async route => {
    if (route.request().method() === 'PATCH') await route.fulfill({ status: 500, json: { error: 'Simulated save failure' } });
    else await route.continue();
  });
  await section.getByLabel('Giờ nhận thông báo', { exact: true }).fill('19:00');
  await section.getByRole('button', { name: 'Lưu giờ' }).click();
  await expect(section.getByRole('status')).toContainText('Không thể lưu giờ');
  await expect(section.getByLabel('Giờ nhận thông báo', { exact: true })).toHaveValue('00:00');
  await page.unroute(settingsUrl);
  await section.getByLabel('Giờ nhận thông báo', { exact: true }).fill('21:30');
  await section.getByRole('button', { name: 'Lưu giờ' }).click();
  await expect(section.getByRole('status')).toContainText('Đã lưu giờ');
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/notifications-expo-go.png' });
});

test('account time remains editable when device status cannot be checked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, '__monetraNotificationNonce', { value: 'test-native-nonce' });
    Object.defineProperty(window, 'ReactNativeWebView', { value: { postMessage(raw: string) {
      const request = JSON.parse(raw);
      const reply = { channel: request.channel, requestId: request.requestId, status: 'unavailable', ...(request.action === 'status' ? { error: 'Simulated device status failure' } : {}) };
      queueMicrotask(() => window.dispatchEvent(new CustomEvent('monetra-notification-response', { detail: reply })));
    } } });
  });
  await register(page, `notifications-status-failure-${Date.now()}@example.com`, 'Status Failure', 'test passphrase 123');
  await page.goto('/settings');
  const section = page.getByRole('region', { name: 'Thông báo tổng kết hằng ngày' });
  await expect(section.getByText('Chưa xác định', { exact: true })).toBeVisible();
  const input = section.getByLabel('Giờ nhận thông báo', { exact: true });
  await expect(input).toBeEnabled();
  await input.fill('09:15');
  await section.getByRole('button', { name: 'Lưu giờ' }).click();
  await expect(section.getByRole('status')).toContainText('Đã lưu giờ');
  await page.reload();
  await expect(input).toHaveValue('09:15');
});

test('saving the time does not discard an outstanding initial device check', async ({ page }) => {
  await page.addInitScript(() => {
    const pending: Array<() => void> = [];
    Object.defineProperty(window, '__flushNotificationStatuses', { value: () => pending.splice(0).forEach(reply => reply()) });
    Object.defineProperty(window, '__monetraNotificationNonce', { value: 'test-native-nonce' });
    Object.defineProperty(window, 'ReactNativeWebView', { value: { postMessage(raw: string) {
      const request = JSON.parse(raw);
      const reply = () => window.dispatchEvent(new CustomEvent('monetra-notification-response', { detail: { channel: request.channel, requestId: request.requestId, status: request.action === 'status' ? 'prompt' : 'disabled' } }));
      if (request.action === 'status') pending.push(reply); else queueMicrotask(reply);
    } } });
  });
  await register(page, `notifications-delayed-status-${Date.now()}@example.com`, 'Delayed Status', 'test passphrase 123');
  await page.goto('/settings');
  const section = page.getByRole('region', { name: 'Thông báo tổng kết hằng ngày' });
  await section.getByLabel('Giờ nhận thông báo', { exact: true }).fill('10:30');
  await section.getByRole('button', { name: 'Lưu giờ' }).click();
  await expect(section.getByRole('status')).toContainText('Đã lưu giờ');
  await page.evaluate(() => (window as unknown as { __flushNotificationStatuses(): void }).__flushNotificationStatuses());
  await expect(section.getByRole('button', { name: 'Bật thông báo trên thiết bị này' })).toBeEnabled();
});

test('clicking browser test requests a local notification and shows a popup without the push API', async ({ page }) => {
  await register(page, `notifications-local-test-${Date.now()}@example.com`, 'Local Notification Test', 'test passphrase 123');
  const response = await page.request.get('/api/auth/get-session');
  const session = await response.json();
  expect(typeof session.user.id).toBe('string');
  const registrationId = '11111111-1111-4111-8111-111111111111';
  await page.route('**/api/notifications/registrations/**', route => route.fulfill({ json: { id: registrationId, platform: 'web', active: true, revision: 1 } }));
  let pushApiCalls = 0;
  await page.route('**/api/notifications/test', route => {
    pushApiCalls++;
    return route.fulfill({ status: 409, json: { error: 'Remote push unavailable' } });
  });
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/monetra-push-sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
  });
  // OS display is simulated in headless Chromium; the real Settings click,
  // service-worker lookup, and visible in-app popup are exercised together.
  await page.addInitScript(({ userId, id }) => {
    localStorage.setItem('monetra-notification-device', JSON.stringify({ userId, id }));
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' });
    const previews: Array<{ title: string; options?: NotificationOptions }> = [];
    Object.defineProperty(window, '__localNotificationPreviews', { value: previews });
    ServiceWorkerRegistration.prototype.showNotification = async (title, options) => { previews.push({ title, options }); };
    PushManager.prototype.getSubscription = async () => ({
      endpoint: 'https://push.example.test/test',
      toJSON: () => ({ keys: { auth: 'test-auth', p256dh: 'test-key' } }),
    }) as unknown as PushSubscription;
  }, { userId: session.user.id, id: registrationId });
  await page.goto('/settings');
  const section = page.getByRole('region', { name: 'Thông báo tổng kết hằng ngày' });
  const button = section.getByRole('button', { name: 'Gửi thông báo thử' });
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.getByText('Monetra · Thông báo thử', { exact: true })).toBeVisible();
  await expect(page.getByText('Monetra · Thông báo thử', { exact: true })).toBeInViewport();
  await expect(section.getByRole('status')).toContainText('Đã yêu cầu hiển thị');
  const previews = () => page.evaluate(() => (window as unknown as { __localNotificationPreviews: Array<{ title: string; options: NotificationOptions & { renotify: boolean } }> }).__localNotificationPreviews);
  expect(await previews()).toEqual([expect.objectContaining({ title: 'Monetra', options: expect.objectContaining({ body: 'Đây là thông báo thử trên thiết bị này.', renotify: true }) })]);
  await button.click();
  await expect(section.getByRole('status')).toContainText('Đã yêu cầu hiển thị');
  await expect.poll(async () => (await previews()).length).toBe(2);
  expect(pushApiCalls).toBe(0);
  await page.screenshot({ path: 'test-results/notifications-local-test.png' });
});
