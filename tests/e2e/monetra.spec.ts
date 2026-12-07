import { expect, test } from '@playwright/test';

test('register, manage wallets, record income/expense/transfer, and verify reports', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Người Dùng Test');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('password123');
  await page.getByRole('button', { name: 'Đăng ký' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByText('Tổng quan').first()).toBeVisible();

  // Create a Bank wallet
  await page.goto('/wallets');
  await page.getByRole('button', { name: 'Thêm ví' }).click();
  await page.getByLabel('Tên ví').fill('Vietcombank');
  await page.getByLabel('Số dư ban đầu (VND)').fill('1000000');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Vietcombank')).toBeVisible();
  await expect(page.getByText('1.000.000 ₫').first()).toBeVisible();

  // Add an expense (50k) from Vietcombank via quick-add button
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await page.getByLabel(/Số tiền/).fill('50k');
  await page.getByLabel('Ví', { exact: true }).selectOption({ label: 'Vietcombank' });
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(page.getByText('Đã lưu giao dịch.').first()).toBeVisible();
  await expect(page.getByText('950.000 ₫').first()).toBeVisible();

  // Add an income (200k) to Vietcombank
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await page.getByRole('tab', { name: 'Thu nhập' }).click();
  await page.getByLabel(/Số tiền/).fill('200k');
  await page.getByLabel('Ví', { exact: true }).selectOption({ label: 'Vietcombank' });
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(page.getByText('1.150.000 ₫').first()).toBeVisible();

  // Transfer 150k from Vietcombank to Tiền mặt
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await page.getByRole('tab', { name: 'Chuyển ví' }).click();
  await page.getByLabel(/Số tiền/).fill('150k');
  await page.getByLabel('Từ ví', { exact: true }).selectOption({ label: 'Vietcombank' });
  await page.getByLabel('Đến ví', { exact: true }).selectOption({ label: 'Tiền mặt' });
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(page.getByText('1.000.000 ₫').first()).toBeVisible();
  await expect(page.getByText('150.000 ₫').first()).toBeVisible();

  // Check reports shows 200.000 ₫ income, 50.000 ₫ expense, 150.000 ₫ net, and 100% breakdown (transfer excluded)
  await page.goto('/reports');
  await expect(page.getByText('200.000 ₫').first()).toBeVisible();
  await expect(page.getByText('50.000 ₫').first()).toBeVisible();
  await expect(page.getByText('150.000 ₫').first()).toBeVisible();
  await expect(page.getByText('100%').first()).toBeVisible();
});
