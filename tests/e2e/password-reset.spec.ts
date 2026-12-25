import { expect, test } from '@playwright/test';

test('requests a reset from the login screen using the entered email', async ({ page }) => {
  await page.route('**/api/auth/request-password-reset', (route) =>
    route.fulfill({ json: { status: true } }),
  );
  await page.goto('/login');
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByLabel('Email').fill('Reader@Example.com');
  const [request] = await Promise.all([
    page.waitForRequest('**/api/auth/request-password-reset', { timeout: 10_000 }),
    page.getByRole('button', { name: 'Gửi liên kết đặt lại' }).click(),
  ]);
  expect(request.postDataJSON()).toEqual({ email: 'reader@example.com' });
  await expect(page.getByRole('status')).toHaveText(
    'Nếu email này có tài khoản Monetra, bạn sẽ nhận được liên kết đặt lại mật khẩu.',
  );
  await page.getByRole('link', { name: 'Quay lại đăng nhập' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('accepts matching passwords from the reset link and returns to login', async ({ page }) => {
  await page.route('**/api/auth/reset-password', async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      token: 'example-token',
      newPassword: 'test passphrase 123',
    });
    await route.fulfill({ json: { status: true } });
  });
  await page.goto('/reset-password#token=example-token');
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('test passphrase 123');
  await page.getByLabel('Xác nhận mật khẩu mới').fill('different-password');
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Mật khẩu xác nhận không khớp.' }),
  ).toBeVisible();
  await page.getByLabel('Xác nhận mật khẩu mới').fill('test passphrase 123');
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Đã đặt lại mật khẩu. Vui lòng đăng nhập.')).toBeVisible();
});

test('offers to replace a rejected reset link', async ({ page }) => {
  await page.route('**/api/auth/reset-password', (route) =>
    route.fulfill({ status: 400, json: { code: 'INVALID_TOKEN' } }),
  );
  await page.goto('/reset-password#token=expired-token');
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('test passphrase 123');
  await page.getByLabel('Xác nhận mật khẩu mới').fill('test passphrase 123');
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'đã hết hạn' })).toBeVisible();
  await page.getByRole('link', { name: 'Yêu cầu liên kết mới' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});
