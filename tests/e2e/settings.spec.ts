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
  await expect(page.locator('aside')).toContainText('Minh Anh');

  // 3. Select Dark theme ('Tối') and verify .dark persists across reload
  const darkThemeButton = page
    .getByRole('group', { name: 'Giao diện' })
    .getByRole('button', { name: 'Tối', exact: true });
  await Promise.all([waitForPreferencesSave(), darkThemeButton.click()]);
  await expect(darkThemeButton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);

  // 4. Create a new wallet 'Vietcombank' on /wallets
  await page.goto('/wallets');
  await page.getByRole('button', { name: 'Thêm ví' }).click();
  const walletDialog = page.getByRole('dialog');
  await walletDialog.getByLabel('Tên ví', { exact: true }).fill('Vietcombank');
  await walletDialog.getByLabel('Số dư ban đầu (VND)', { exact: true }).fill('2500000');
  await walletDialog.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã thêm ví mới.').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vietcombank' })).toBeVisible();

  // 5. Return to /settings: select accent 'Xanh dương', Privacy Mode, default wallet 'Vietcombank', and default type 'Thu nhập'
  await page.goto('/settings');

  await Promise.all([
    waitForPreferencesSave(),
    page.getByRole('button', { name: 'Xanh dương' }).click(),
  ]);
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue');

  const privacySwitch = page.getByRole('switch', { name: /Ẩn số dư mặc định/ });
  await Promise.all([waitForPreferencesSave(), privacySwitch.click()]);
  await expect(privacySwitch).toHaveAttribute('aria-checked', 'true');

  const defaultWalletSelect = page.getByLabel('Ví mặc định khi thêm giao dịch', { exact: true });
  await Promise.all([
    waitForPreferencesSave(),
    defaultWalletSelect.selectOption({ label: 'Vietcombank' }),
  ]);
  await expect(defaultWalletSelect.locator('option:checked')).toHaveText('Vietcombank');

  const incomeOption = page.getByRole('button', { name: 'Thu nhập', exact: true });
  await Promise.all([waitForPreferencesSave(), incomeOption.click()]);
  await expect(incomeOption).toHaveAttribute('aria-pressed', 'true');

  // 6. Navigate to / and verify accent + masked balance
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(page.getByLabel('Số dư đang ẩn').first()).toBeVisible();

  // 7. Open 'Thêm giao dịch' sheet, verify 'Vietcombank' AND 'Thu nhập' are pre-populated, and create a transaction
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  const txDialog = page.getByRole('dialog');
  await expect(txDialog.getByRole('tab', { name: 'Thu nhập' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(txDialog.getByLabel('Ví', { exact: true }).locator('option:checked')).toHaveText(
    'Vietcombank',
  );
  await txDialog.getByLabel(/Số tiền/).fill('500000');
  await txDialog.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(txDialog).toBeHidden();

  // 8. On /wallets, verify balances are masked when Privacy Mode is on, and quick eye button unmasks them
  await page.goto('/wallets');
  await expect(page.getByLabel('Số dư đang ẩn').first()).toBeVisible();
  await page.getByRole('button', { name: 'Hiện số dư' }).first().click();
  await expect(page.getByLabel('Số dư đang ẩn')).toHaveCount(0);
  await expect(page.getByText(/3\.000\.000/).first()).toBeVisible();

  // 9. On /transactions, verify transaction amounts are NOT masked even when Privacy Mode is on
  await page.goto('/transactions');
  await expect(page.getByLabel('Số dư đang ẩn')).toHaveCount(0);
  await expect(page.getByText(/\+500\.000/).first()).toBeVisible();

  // 10. Navigate back to /settings and change password
  await page.goto('/settings');
  await page.getByLabel('Mật khẩu hiện tại', { exact: true }).fill(initialPassword);
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(newPassword);
  await page.getByLabel('Xác nhận mật khẩu mới', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page.getByText('Đã đổi mật khẩu thành công.').first()).toBeVisible();

  // 11. Sign out, verify redirect to /login, sign back in with new password
  await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL('/');
});
