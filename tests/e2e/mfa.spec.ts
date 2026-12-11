import { test, expect } from '@playwright/test';

test('routes a password challenge to MFA without entering the app', async ({ page }) => {
  await page.route('**/api/auth/sign-in/email', route => route.fulfill({ json: { twoFactorRedirect: true } }));
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('mfa@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('legacy88');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/\/two-factor$/);
  await expect(page.getByRole('heading', { name: 'Xác thực hai bước' })).toBeVisible();
});
test('shows rejected MFA proof and supports recovery or cancellation on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/auth/two-factor/verify-totp', route => route.fulfill({ status: 401, json: { code: 'INVALID_CODE', message: 'Invalid code' } }));
  await page.goto('/two-factor');
  await page.getByLabel('Mã ứng dụng xác thực').fill('000000');
  await page.getByRole('button', { name: 'Xác thực và đăng nhập' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Mã không hợp lệ' })).toBeVisible();
  await page.getByLabel('Dùng mã khôi phục một lần').check();
  await expect(page.getByLabel('Mã khôi phục', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Quay lại đăng nhập' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
