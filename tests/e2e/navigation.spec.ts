import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { categories, transactions, user, userPreferences, wallets } from '../../src/db/schema';
import { register, requireRegistrationTestSecret } from './register';

test('clearing the default wallet uses the last-used wallet without refreshing visited pages', async ({
  page,
}) => {
  requireRegistrationTestSecret();
  const { db } = await import('../../src/db');
  const email = `e2e-navigation-${randomUUID()}@example.com`;
  let ownerId: string | undefined;

  try {
    await register(page, email, 'Navigation Test', 'test passphrase 123');
    const [owner] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
    if (!owner) throw new Error('Registration did not create the test account');
    ownerId = owner.id;
    const [preferred, lastUsed] = await db
      .insert(wallets)
      .values([
        { userId: ownerId, name: 'Preferred wallet', type: 'cash' },
        { userId: ownerId, name: 'Last used wallet', type: 'bank' },
      ])
      .returning({ id: wallets.id });
    if (!preferred || !lastUsed) throw new Error('Navigation test wallets were not created');
    const [category] = await db
      .insert(categories)
      .values({
        userId: ownerId,
        name: 'Navigation expense',
        kind: 'expense',
        icon: 'Tag',
        color: '#123456',
      })
      .returning({ id: categories.id });
    if (!category) throw new Error('Navigation test category was not created');
    await db.insert(transactions).values({
      userId: ownerId,
      type: 'expense',
      amount: 1000,
      walletId: lastUsed.id,
      categoryId: category.id,
      occurredAt: new Date(),
    });
    await db
      .insert(userPreferences)
      .values({ userId: ownerId, defaultWalletId: preferred.id })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: { defaultWalletId: preferred.id },
      });

    // Load the saved default into the layout, then navigate through links so it stays mounted.
    await page.goto('/');
    await page.locator('aside').getByRole('link', { name: 'Cài đặt', exact: true }).click();
    const defaultWallet = page.getByLabel('Ví mặc định khi thêm giao dịch', { exact: true });
    await expect(defaultWallet).toHaveValue(preferred.id);
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes('/settings') &&
          response.request().method() === 'POST' &&
          response.ok(),
      ),
      defaultWallet.selectOption(''),
    ]);
    await expect(defaultWallet).toHaveValue('');

    await page.getByRole('button', { name: 'Thêm giao dịch', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Ví', { exact: true })).toHaveValue(lastUsed.id);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    const dashboardRequests: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (request.method() === 'GET' && url.pathname === '/' && request.headers().rsc === '1') {
        dashboardRequests.push(request.url());
      }
    });
    await page.locator('aside').getByRole('link', { name: 'Tổng quan', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
    // Development navigation bypasses the production page-cache behavior.
    if (process.env.MONETRA_TEST_PRODUCTION === '1') {
      expect(dashboardRequests).toEqual([]);
    }

    const notificationRequests: string[] = [];
    const settingsPageRequests: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith('/api/notifications/')) {
        notificationRequests.push(request.method() + ' ' + url.pathname);
      }
      if (
        request.method() === 'GET' &&
        url.pathname === '/settings' &&
        request.headers().rsc === '1'
      ) {
        settingsPageRequests.push(request.url());
      }
    });
    await page.locator('aside').getByRole('link', { name: 'Cài đặt', exact: true }).click();
    const notificationTime = page.getByLabel('Giờ nhận thông báo', { exact: true });
    await expect(notificationTime).toBeEnabled();
    expect(notificationRequests).toEqual([]);
    if (process.env.MONETRA_TEST_PRODUCTION === '1') expect(settingsPageRequests).toEqual([]);
    await notificationTime.fill('09:30');
    await page.getByRole('button', { name: 'Lưu giờ', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Đã lưu giờ' })).toBeVisible();
    await page.locator('aside').getByRole('link', { name: 'Tổng quan', exact: true }).click();
    notificationRequests.length = 0;
    await page.locator('aside').getByRole('link', { name: 'Cài đặt', exact: true }).click();
    await expect(notificationTime).toHaveValue('09:30');
    await expect(notificationTime).toBeEnabled();
    expect(notificationRequests).toEqual([]);
    if (process.env.MONETRA_TEST_PRODUCTION === '1') expect(settingsPageRequests).toEqual([]);

    // A hard reload must retain the persisted automatic selection and its fallback.
    await page.goto('/settings');
    await expect(defaultWallet).toHaveValue('');
    await page.getByRole('button', { name: 'Thêm giao dịch', exact: true }).first().click();
    await expect(dialog.getByLabel('Ví', { exact: true })).toHaveValue(lastUsed.id);
    await dialog.getByLabel(/Số tiền/).fill('2000');
    await dialog.getByRole('button', { name: 'Lưu giao dịch', exact: true }).click();
    await expect(dialog).toBeHidden();
    await page.locator('aside').getByRole('link', { name: 'Tổng quan', exact: true }).click();
    await expect(page.getByText(/-3\.000\s*₫/).first()).toBeVisible();
  } finally {
    if (ownerId) await db.delete(transactions).where(eq(transactions.userId, ownerId));
    await db.delete(user).where(eq(user.email, email));
  }
});
