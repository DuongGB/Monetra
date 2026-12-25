import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { eq, inArray } from 'drizzle-orm';
import type { Db } from '../../src/db';
import {
  account,
  categories,
  session,
  transactions,
  user,
  userPreferences,
  wallets,
} from '../../src/db/schema';
import { register, requireRegistrationTestSecret } from './register';

test('user profile, personalization preferences, password change, and sign-in flow', async ({
  page,
}) => {
  const email = `e2e-settings-${Date.now()}@example.com`;
  const initialPassword = 'test passphrase 123';
  const newPassword = 'new test passphrase 456';

  const waitForPreferencesSave = () =>
    page.waitForResponse(
      (res) => res.url().includes('/settings') && res.request().method() === 'POST' && res.ok(),
    );

  // 1. Register a fresh user
  await register(page, email, 'Người Dùng Ban Đầu', initialPassword);

  // 2. Navigate to /settings and update display name
  await page.goto('/settings');
  await page.getByLabel('Tên hiển thị', { exact: true }).fill('Minh Anh');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByText('Đã cập nhật tên hiển thị.').first()).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Tên hiển thị', { exact: true })).toHaveValue('Minh Anh');

  // 3. Select Dark theme ('Tối') and verify .dark persists across reload
  const darkThemeButton = page
    .getByRole('group', { name: 'Giao diện', exact: true })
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
  const currentPasswordField = page.locator('#settings-current-password');
  const newPasswordField = page.getByLabel('Mật khẩu mới', { exact: true });
  const confirmationField = page.getByLabel('Xác nhận mật khẩu mới', { exact: true });
  await expect(currentPasswordField).toHaveAttribute('type', 'password');
  await expect(newPasswordField).toHaveAttribute('type', 'password');
  await expect(confirmationField).toHaveAttribute('type', 'password');
  await expect(currentPasswordField).toHaveAttribute('autocomplete', 'current-password');
  await expect(newPasswordField).toHaveAttribute('autocomplete', 'new-password');
  await expect(confirmationField).toHaveAttribute('autocomplete', 'new-password');
  await page.getByRole('button', { name: 'Hiện mật khẩu hiện tại', exact: true }).click();
  await expect(currentPasswordField).toHaveAttribute('type', 'text');
  await expect(newPasswordField).toHaveAttribute('type', 'password');
  await expect(confirmationField).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Ẩn mật khẩu hiện tại', exact: true }).click();
  await expect(currentPasswordField).toHaveAttribute('type', 'password');
  await currentPasswordField.fill(initialPassword);
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(newPassword);
  await confirmationField.fill('mismatched-password');
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(confirmationField).toHaveAttribute('aria-invalid', 'true');
  await expect(confirmationField).toHaveAttribute(
    'aria-describedby',
    'settings-confirm-password-error',
  );
  await expect(page.locator('#settings-confirm-password-error')).toHaveText(
    'Xác nhận mật khẩu không khớp.',
  );
  await page.getByLabel('Xác nhận mật khẩu mới', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page.getByText('Đã đổi mật khẩu thành công.').first()).toBeVisible();

  // 11. Sign out, verify redirect to /login, sign back in with new password
  const mobileMenu = page.getByRole('button', { name: 'Mở menu tiện ích', exact: true });
  if (await mobileMenu.isVisible()) await mobileMenu.click();
  await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL('/');
});

const deletionTest = test.extend<{
  deletion: { db: Db; email: string; otherEmail: string; otherDevice: Page };
}>({
  deletion: async ({ browser, baseURL }, runTest) => {
    requireRegistrationTestSecret();
    const { db } = await import('../../src/db');
    const id = randomUUID();
    const email = `e2e-delete-${id}@example.com`;
    const otherEmail = `e2e-delete-other-${id}@example.com`;
    const otherDevice = await browser.newPage({ baseURL });
    try {
      await runTest({ db, email, otherEmail, otherDevice });
    } finally {
      try {
        const fixtureUsers = db
          .select({ id: user.id })
          .from(user)
          .where(inArray(user.email, [email, otherEmail]));
        await db.delete(transactions).where(inArray(transactions.userId, fixtureUsers));
        await db.delete(user).where(inArray(user.email, [email, otherEmail]));
      } finally {
        await otherDevice.close();
      }
    }
  },
});

deletionTest(
  'account deletion requires confirmation and removes only the signed-in account',
  async ({ page, deletion }) => {
    const { db, email, otherEmail, otherDevice } = deletion;
    const password = 'test passphrase 123';
    await register(page, email, 'Tài khoản thử nghiệm', password);

    const [owner] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
    if (!owner) throw new Error('Registration did not create the test account');
    const otherId = `other-${owner.id}`;
    await db.insert(user).values({ id: otherId, email: otherEmail, name: 'Other account' });
    const [source, destination, otherWallet] = await db
      .insert(wallets)
      .values([
        { userId: owner.id, name: 'Source', type: 'cash' },
        { userId: owner.id, name: 'Destination', type: 'bank' },
        { userId: otherId, name: 'Other wallet', type: 'cash' },
      ])
      .returning({ id: wallets.id });
    const [expense, income, otherCategory] = await db
      .insert(categories)
      .values([
        { userId: owner.id, name: 'Expense', kind: 'expense', icon: 'circle', color: '#000000' },
        { userId: owner.id, name: 'Income', kind: 'income', icon: 'circle', color: '#000000' },
        {
          userId: otherId,
          name: 'Other expense',
          kind: 'expense',
          icon: 'circle',
          color: '#000000',
        },
      ])
      .returning({ id: categories.id });
    if (!source || !destination || !otherWallet || !expense || !income || !otherCategory) {
      throw new Error('Could not create the account deletion fixtures');
    }
    const occurredAt = new Date();
    const otherTransactions = () =>
      db.select({ id: transactions.id }).from(transactions).where(eq(transactions.userId, otherId));
    const [, , , otherTransaction] = await db
      .insert(transactions)
      .values([
        {
          userId: owner.id,
          walletId: source.id,
          categoryId: expense.id,
          type: 'expense',
          amount: 100,
          occurredAt,
        },
        {
          userId: owner.id,
          walletId: source.id,
          categoryId: income.id,
          type: 'income',
          amount: 500,
          occurredAt,
        },
        {
          userId: owner.id,
          walletId: source.id,
          toWalletId: destination.id,
          type: 'transfer',
          amount: 200,
          occurredAt,
        },
        {
          userId: otherId,
          walletId: otherWallet.id,
          categoryId: otherCategory.id,
          type: 'expense',
          amount: 300,
          occurredAt,
        },
      ])
      .returning({ id: transactions.id });
    await db
      .insert(userPreferences)
      .values({ userId: owner.id, defaultWalletId: source.id })
      .onConflictDoUpdate({ target: userPreferences.userId, set: { defaultWalletId: source.id } });

    await otherDevice.goto('/login');
    await otherDevice.getByLabel('Email', { exact: true }).fill(email);
    await otherDevice.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await otherDevice.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(otherDevice).toHaveURL('/');

    await page.goto('/settings');
    const trigger = page.getByRole('button', { name: 'Xóa tài khoản', exact: true });
    const dialog = page.getByRole('alertdialog');
    const confirmation = dialog.locator('#settings-delete-account-confirmation');
    const confirm = dialog.getByRole('button', { name: 'Xóa tài khoản', exact: true });
    await trigger.click();
    await expect(confirm).toBeDisabled();
    await confirmation.fill('DELETE');
    await expect(confirm).toBeDisabled();
    await confirmation.fill('delete');
    await dialog.getByLabel('Mật khẩu hiện tại').fill(password);
    await expect(confirm).toBeEnabled();
    await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(
      await db.select().from(transactions).where(eq(transactions.userId, owner.id)),
    ).toHaveLength(3);

    await trigger.click();
    await expect(confirmation).toHaveValue('');
    await confirmation.fill('delete');
    await dialog.getByLabel('Mật khẩu hiện tại').fill(password);
    await confirm.click();
    await expect(page).toHaveURL('/login');
    await otherDevice.goto('/settings');
    await expect(otherDevice).toHaveURL('/login');

    expect(
      await db
        .select({ id: user.id })
        .from(user)
        .where(inArray(user.id, [owner.id, otherId])),
    ).toEqual([{ id: otherId }]);
    expect(await db.select().from(transactions).where(eq(transactions.userId, owner.id))).toEqual(
      [],
    );
    expect(await db.select().from(wallets).where(eq(wallets.userId, owner.id))).toEqual([]);
    expect(await db.select().from(categories).where(eq(categories.userId, owner.id))).toEqual([]);
    expect(
      await db.select().from(userPreferences).where(eq(userPreferences.userId, owner.id)),
    ).toEqual([]);
    expect(await db.select().from(account).where(eq(account.userId, owner.id))).toEqual([]);
    expect(await db.select().from(session).where(eq(session.userId, owner.id))).toEqual([]);
    expect(await otherTransactions()).toEqual([otherTransaction]);
  },
);

deletionTest(
  'a stale account confirmation preserves both accounts and keeps keyboard focus in the dialog',
  async ({ page, deletion }) => {
    const { db, email, otherEmail, otherDevice } = deletion;
    await register(page, email, 'Tài khoản ban đầu', 'test passphrase 123');
    await register(otherDevice, otherEmail, 'Tài khoản đang đăng nhập', 'test passphrase 123');

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Xóa tài khoản', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.locator('#settings-delete-account-confirmation').fill('delete');
    await dialog.getByLabel('Mật khẩu hiện tại').fill('test passphrase 123');

    // Changing accounts in another tab replaces the shared session cookie.
    await page.context().addCookies(await otherDevice.context().cookies());

    const resumeRequest = Promise.withResolvers<void>();
    await page.route('**/settings', async (route) => {
      if (route.request().method() === 'POST') await resumeRequest.promise;
      await route.continue();
    });

    try {
      await dialog.getByRole('button', { name: 'Xóa tài khoản', exact: true }).click();
      await expect(dialog.locator('#settings-delete-account-confirmation')).toBeDisabled();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      );
    } finally {
      resumeRequest.resolve();
    }

    await expect(dialog.getByRole('alert')).toHaveText(
      'Tài khoản đăng nhập đã thay đổi. Vui lòng tải lại Cài đặt.',
    );
    await expect(dialog.getByRole('button', { name: 'Hủy', exact: true })).toBeFocused();
    const remaining = await db
      .select({ email: user.email })
      .from(user)
      .where(inArray(user.email, [email, otherEmail]));
    expect(remaining).toHaveLength(2);
  },
);
