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
