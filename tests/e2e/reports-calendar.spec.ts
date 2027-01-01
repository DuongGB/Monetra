import { expect, test } from '@playwright/test';
import { register } from './register';

test('keeps paginated transactions scoped to the selected wallet', async ({ page }) => {
  const email = 'calendar-pages-' + Date.now() + '@example.com';
  await register(page, email, 'Calendar Pages', 'test passphrase 123');
  const { db } = await import('../../src/db');
  const { sql } = await import('drizzle-orm');
  await db.execute(
    sql`insert into wallets (user_id,name,type) select id,'Empty','cash' from "user" where email=${email}`,
  );
  await db.execute(sql`insert into transactions (user_id,wallet_id,category_id,type,amount,occurred_at,note)
    select w.user_id,w.id,(select id from categories where user_id=w.user_id and kind='expense' limit 1),
    'expense',case when i=50 then 999999999999 else 20000 end, timestamptz '2026-03-15 10:00+07'+i*interval '1 minute',
    case when i=0 then 'Old wallet row' else 'Receipt '||i end
    from wallets w join "user" u on w.user_id=u.id cross join generate_series(0,50) i
    where u.email=${email} and w.name='Tiền mặt'`);
  await page.goto('/reports?view=calendar&date=2026-03-15');
  const more = page.getByRole('button', { name: 'Tải thêm', exact: true });
  await more.click();
  await expect(page.getByText('Old wallet row')).toBeVisible();
  await page.reload();
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(more).toBeVisible();
  expect(await page.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  let release!: () => void;
  const delay = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/reports?*', async (route) => {
    if (route.request().method() === 'POST') await delay;
    await route.continue();
  });
  await more.click();
  await expect(page.getByText('Đang tải…', { exact: true }).first()).toBeVisible();
  await page.getByLabel('Lọc theo ví').selectOption({ label: 'Empty' });
  release();
  await expect(page.getByText('Chưa có giao dịch trong ngày')).toBeVisible();
  await expect(page.getByText('Old wallet row')).toHaveCount(0);
});

test('switches report views and selects a day without losing filters', async ({ page }) => {
  await register(
    page,
    'calendar-' + Date.now() + '@example.com',
    'Calendar Test',
    'test passphrase 123',
  );
  await page.goto('/reports?preset=last_month');
  await page.getByRole('link', { name: 'Lịch', exact: true }).click({ timeout: 5000 });
  await expect(page.getByRole('button', { name: 'Hôm nay' })).toBeVisible();
  await page.goto('/reports?view=calendar&preset=last_month&date=2026-12-15');
  await page.getByLabel('Lọc theo ví').selectOption({ label: 'Tiền mặt' });
  await expect(page).toHaveURL(/walletId=/);
  await page.getByLabel('Lọc theo danh mục').selectOption({ index: 1 });
  await expect(page).toHaveURL(/categoryId=/);
  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await expect(page).toHaveURL(/date=2027-01-/);
  await page.goBack();
  await expect(page).toHaveURL(/date=2026-12-15/);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.getByRole('button', { name: /^16\/12\/2026/ }).press('Enter');
  await expect(page).toHaveURL(/date=2026-12-16/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ngày 16/12/2026' })).toBeVisible();
  await expect(page.getByLabel('Lọc theo danh mục')).not.toHaveValue('');
  expect(await page.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('link', { name: 'Biểu đồ' }).click();
  await expect(page.getByRole('button', { name: 'Tháng trước', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/preset=last_month/);
  await page.goto(
    '/reports?view=calendar&date=invalid&walletId=11111111-1111-4111-8111-111111111111',
  );
  await expect(page.getByLabel('Lọc theo ví')).toHaveValue('');
  await expect(page.locator('[aria-current=date]')).toHaveAttribute('aria-pressed', 'true');
});
