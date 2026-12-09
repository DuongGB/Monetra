import { expect, test } from '@playwright/test';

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
