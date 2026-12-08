import { expect, test } from '@playwright/test';

test('user profile, personalization preferences, password change, and sign-in flow', async ({
  page,
}) => {
  const email = `e2e-settings-${Date.now()}@example.com`;
  const initialPassword = 'password123';
  const newPassword = 'newpassword456';

  const waitForPreferencesSave = () =>
    page.waitForResponse(
      (res) => res.url().includes('/settings') && res.request().method() === 'POST' && res.ok(),
    );

  // 1. Register a fresh user
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị', { exact: true }).fill('Người Dùng Ban Đầu');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(initialPassword);
  await page.getByRole('button', { name: 'Đăng ký' }).click();

  await expect(page).toHaveURL('/');

  // 2. Navigate to /settings and update display name
  await page.goto('/settings');
  await page.getByLabel('Tên hiển thị', { exact: true }).fill('Minh Anh');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByText('Đã cập nhật tên hiển thị.').first()).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Tên hiển thị', { exact: true })).toHaveValue('Minh Anh');

  // 3. Select Accent Color 'Xanh dương' and verify data-accent="blue"
  await Promise.all([
    waitForPreferencesSave(),
    page.getByRole('button', { name: 'Xanh dương' }).click(),
  ]);
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue');

  // 4. Toggle Privacy Mode switch and verify aria-checked="true"
  const privacySwitch = page.getByRole('switch', { name: /Ẩn số dư mặc định/ });
  await Promise.all([waitForPreferencesSave(), privacySwitch.click()]);
  await expect(privacySwitch).toHaveAttribute('aria-checked', 'true');

  // 5. Select default transaction type 'Thu nhập'
  const incomeOption = page.getByRole('button', { name: 'Thu nhập', exact: true });
  await Promise.all([waitForPreferencesSave(), incomeOption.click()]);
  await expect(incomeOption).toHaveAttribute('aria-pressed', 'true');

  // 6. Navigate to / and verify accent + masked balance
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue');
  await expect(page.getByLabel('Số dư đang ẩn').first()).toBeVisible();

  // 7. Open 'Thêm giao dịch' sheet, verify 'Thu nhập' tab is selected, close with Escape
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await expect(page.getByRole('tab', { name: 'Thu nhập' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // 8. Navigate back to /settings and change password
  await page.goto('/settings');
  await page.getByLabel('Mật khẩu hiện tại', { exact: true }).fill(initialPassword);
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(newPassword);
  await page.getByLabel('Xác nhận mật khẩu mới', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page.getByText('Đã đổi mật khẩu thành công.').first()).toBeVisible();

  // 9. Sign out, verify redirect to /login, sign back in with new password
  await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL('/');
});
