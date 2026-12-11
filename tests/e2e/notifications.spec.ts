import { expect, test } from '@playwright/test';
import { register } from './register';

test('notification controls preserve consent and account privacy on desktop and phone', async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0;
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' });
    Notification.requestPermission = async () => { calls++; return 'denied'; };
    Object.defineProperty(window, '__notificationPermissionCalls', { get: () => calls });
  });
  await register(page, `notifications-${Date.now()}@example.com`, 'Notification Test', 'password123');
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
  await register(page, `notifications-expo-go-${Date.now()}@example.com`, 'Expo Go Test', 'password123');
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
  await register(page, `notifications-status-failure-${Date.now()}@example.com`, 'Status Failure', 'password123');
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
  await register(page, `notifications-delayed-status-${Date.now()}@example.com`, 'Delayed Status', 'password123');
  await page.goto('/settings');
  const section = page.getByRole('region', { name: 'Thông báo tổng kết hằng ngày' });
  await section.getByLabel('Giờ nhận thông báo', { exact: true }).fill('10:30');
  await section.getByRole('button', { name: 'Lưu giờ' }).click();
  await expect(section.getByRole('status')).toContainText('Đã lưu giờ');
  await page.evaluate(() => (window as unknown as { __flushNotificationStatuses(): void }).__flushNotificationStatuses());
  await expect(section.getByRole('button', { name: 'Bật thông báo trên thiết bị này' })).toBeEnabled();
});
