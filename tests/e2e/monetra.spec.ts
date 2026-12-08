import { expect, test } from '@playwright/test';

test('register, manage wallets, record income/expense/transfer, and verify reports', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto('/register');
  await page.getByLabel('Tên hiển thị', { exact: true }).fill('Người Dùng Test');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Đăng ký' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByText('Tổng quan').first()).toBeVisible();

  // Create a Bank wallet
  await page.goto('/wallets');
  await page.getByRole('button', { name: 'Thêm ví' }).click();
  await page.getByLabel('Tên ví').fill('Vietcombank');
  await page.getByLabel('Số dư ban đầu (VND)').fill('1000000');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();

  const vcbCard = page.locator('div.rounded-2xl', {
    has: page.getByRole('heading', { name: 'Vietcombank', exact: true }),
  });
  const cashCard = page.locator('div.rounded-2xl', {
    has: page.getByRole('heading', { name: 'Tiền mặt', exact: true }),
  });
  await expect(vcbCard).toBeVisible();
  await expect(vcbCard.getByText('1.000.000 ₫', { exact: true })).toBeVisible();

  // Add an expense (50k) from Vietcombank via quick-add button
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await page.getByLabel(/Số tiền/).fill('50k');
  await page.getByLabel('Ví', { exact: true }).selectOption({ label: 'Vietcombank' });
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(page.getByText('Đã lưu giao dịch.').first()).toBeVisible();
  await expect(vcbCard.getByText('950.000 ₫', { exact: true })).toBeVisible();

  // Add an income (200k) to Vietcombank
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await page.getByRole('tab', { name: 'Thu nhập' }).click();
  await page.getByLabel(/Số tiền/).fill('200k');
  await page.getByLabel('Ví', { exact: true }).selectOption({ label: 'Vietcombank' });
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(vcbCard.getByText('1.150.000 ₫', { exact: true })).toBeVisible();

  // Transfer 150k from Vietcombank to Tiền mặt
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await page.getByRole('tab', { name: 'Chuyển ví' }).click();
  await page.getByLabel(/Số tiền/).fill('150k');
  await page.getByLabel('Từ ví', { exact: true }).selectOption({ label: 'Vietcombank' });
  await page.getByLabel('Đến ví', { exact: true }).selectOption({ label: 'Tiền mặt' });
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(vcbCard.getByText('1.000.000 ₫', { exact: true })).toBeVisible();
  await expect(cashCard.getByText('150.000 ₫', { exact: true })).toBeVisible();

  // Check reports shows 200.000 ₫ income, 50.000 ₫ expense, 150.000 ₫ net, and 100% breakdown (transfer excluded)
  await page.goto('/reports');
  const incomeCard = page.locator('div.rounded-2xl', { hasText: 'Tổng thu' });
  const expenseCard = page.locator('div.rounded-2xl', { hasText: 'Tổng chi' });
  const netCard = page.locator('div.rounded-2xl', { hasText: 'Chênh lệch' });
  await expect(incomeCard.getByText('200.000 ₫', { exact: true })).toBeVisible();
  await expect(expenseCard.getByText('50.000 ₫', { exact: true })).toBeVisible();
  await expect(netCard.getByText('150.000 ₫', { exact: true })).toBeVisible();

  const breakdownTable = page.locator('table');
  await expect(breakdownTable.getByText('50.000 ₫', { exact: true })).toBeVisible();
  await expect(breakdownTable.getByText('100%', { exact: true })).toBeVisible();
});
