import { expect, test } from '@playwright/test';

test('shows an existing account notice when requesting a verification code', async ({ page }) => {
  await page.route('**/api/auth/registration', (route) => {
    const { action } = route.request().postDataJSON();
    expect(action).toBe('send');
    return route.fulfill({ json: { status: 'existing' } });
  });
  await page.goto('/register');
  await page.getByLabel('Email', { exact: true }).fill('existing@example.com');
  await page.getByRole('button', { name: 'Gửi mã xác thực', exact: true }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText(
    'Email này đã có tài khoản. Vui lòng đăng nhập.',
  );
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
  await expect(page.getByLabel('Mã xác thực', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Email', { exact: true })).toBeEditable();
});

test('shows the wait time when a new registration session hits the resend cooldown', async ({
  page,
}) => {
  await page.route('**/api/auth/registration', (route) =>
    route.fulfill({ json: { status: 'cooldown', availableAt: Date.now() + 120_000 } }),
  );
  await page.goto('/register');
  await page.getByLabel('Email', { exact: true }).fill('cooldown@example.com');
  await page.getByRole('button', { name: 'Gửi mã xác thực', exact: true }).click();

  await expect(page.getByRole('button', { name: /Gửi mã xác thực \([12]:\d{2}\)/ })).toBeDisabled();
});
