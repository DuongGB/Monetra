import { expect, test } from '@playwright/test';

test('uses neutral registration instructions for an email-code request', async ({ page }) => {
  await page.route('**/api/auth/registration', (route) => {
    const { action } = route.request().postDataJSON();
    expect(action).toBe('send');
    return route.fulfill({ json: { status: 'code', expiresAt: Date.now() + 300_000 } });
  });
  await page.goto('/register');
  await page.getByLabel('Email', { exact: true }).fill('existing@example.com');
  await page.getByRole('button', { name: 'Gửi mã xác thực', exact: true }).click();
  await expect(page.getByText('Đã yêu cầu email xác thực.', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
  await expect(page.getByLabel('Mã xác thực', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Email', { exact: true })).not.toBeEditable();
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
