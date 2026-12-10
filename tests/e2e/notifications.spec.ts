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
  expect(await page.evaluate(() => (window as unknown as { __notificationPermissionCalls: number }).__notificationPermissionCalls)).toBe(0);
  await section.getByRole('button', { name: 'Bật thông báo trên thiết bị này' }).click();
  await expect(section.getByRole('status')).toContainText('Thông báo chưa được cho phép');
  await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/notifications/settings') && response.request().method() === 'PATCH' && response.ok()),
    section.getByLabel('Ẩn số tiền trong thông báo').check(),
  ]);
  await page.reload();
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
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/notifications-expo-go.png' });
});
