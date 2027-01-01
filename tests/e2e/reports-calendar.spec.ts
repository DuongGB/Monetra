import { expect, test } from '@playwright/test';
import { register } from './register';

test('keeps peak-day labels readable in both themes', async ({ page }) => {
  const email = 'calendar-contrast-' + Date.now() + '@example.com';
  await register(page, email, 'Calendar Contrast', 'test passphrase 123');
  const { db } = await import('../../src/db');
  const { sql } = await import('drizzle-orm');
  await db.execute(sql`insert into transactions (user_id,wallet_id,category_id,type,amount,occurred_at)
    select w.user_id,w.id,c.id,c.kind::text::transaction_type,35000,timestamptz '2099-03-15 10:00+07'
    from wallets w join "user" u on w.user_id=u.id join categories c on c.user_id=u.id
    where u.email=${email} and w.name='Tiền mặt'`);
  await page.goto('/reports?view=calendar&date=2099-03-01');
  const peak = page.getByRole('button', { name: /^15\/03\/2099/ });
  for (const dark of [false, true]) {
    await page.evaluate((dark) => document.documentElement.classList.toggle('dark', dark), dark);
    const ratios = await peak.evaluate(async (button) => {
      await Promise.all(
        button.getAnimations({ subtree: true }).map((animation) => animation.finished),
      );
      // Resolve CSS colors (including color-mix) to sRGB before computing WCAG contrast.
      const ctx = document.createElement('canvas').getContext('2d')!;
      function luminance(color: string) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return [0.2126, 0.7152, 0.0722].reduce((total, weight, i) => {
          const channel = ctx.getImageData(0, 0, 1, 1).data[i]! / 255;
          return (
            total +
            weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
          );
        }, 0);
      }
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, 1, 1);
      const bg = luminance(getComputedStyle(button).backgroundColor);
      return Array.from(button.children, (child) => {
        const fg = luminance(getComputedStyle(child).color);
        return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
      });
    });
    expect(ratios).toHaveLength(3);
    expect.soft(Math.min(...ratios), JSON.stringify({ dark, ratios })).toBeGreaterThanOrEqual(4.5);
  }
});

test('creates, moves and deletes a filtered transaction from a day', async ({ page }) => {
  await register(
    page,
    'calendar-edit-' + Date.now() + '@example.com',
    'Calendar Test',
    'test passphrase 123',
  );
  await page.goto('/reports?view=calendar&date=2026-12-15');
  const panel = page.getByRole('region', { name: 'Giao dịch trong ngày' });
  const wallet = page.getByLabel('Lọc theo ví');
  await wallet.selectOption({ label: 'Tiền mặt' });
  await expect(page).toHaveURL(/walletId=/);
  const category = page.getByLabel('Lọc theo danh mục');
  const id = await category
    .locator('option')
    .filter({ hasText: /^−/ })
    .last()
    .getAttribute('value');
  await category.selectOption(id!);
  await expect(page).toHaveURL(/categoryId=/);
  await panel.getByRole('button', { name: 'Thêm', exact: true }).click({ timeout: 5000 });
  await expect(page.locator('#tx-date')).toHaveValue(/^15\/12\/2026/);
  await expect(page.locator('#tx-category')).toHaveValue(id!);
  await expect(page.locator('#tx-wallet')).toHaveValue(await wallet.inputValue());
  const amount = page.getByLabel(/Số tiền/);
  await amount.fill('0');
  await page.locator('#tx-note').fill('Calendar coffee');
  const save = page.getByRole('button', { name: 'Lưu giao dịch' });
  await save.click();
  await expect(page.locator('#tx-note')).toHaveValue('Calendar coffee');
  await amount.fill('35k');
  await save.click();
  const row = panel.getByText('Calendar coffee');
  await expect(panel.getByText('Chi 35.000 ₫')).toBeVisible();
  await row.click();
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await page.locator('#tx-date').fill('01/01/2027 09:00');
  await page.getByRole('button', { name: 'Cập nhật', exact: true }).click();
  await expect(row).toHaveCount(0);
  await expect(panel.getByText('Chi 0 ₫')).toBeVisible();
  await expect(page).toHaveURL(/date=2026-12-15/);
  await page.getByRole('button', { name: 'Tháng sau' }).click();
  await page.getByRole('button', { name: /^01\/01\/2027/ }).click();
  for (const confirm of ['Hủy', 'Xóa giao dịch']) {
    await row.click();
    await page.getByRole('button', { name: 'Xóa', exact: true }).click();
    await page.getByRole('button', { name: confirm, exact: true }).click();
  }
  await expect(row).toHaveCount(0);
  await expect(panel.getByText('Chi 0 ₫')).toBeVisible();
  await expect(page.getByText('Chưa có khoản chi')).toBeVisible();
});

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
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  expect(
    await page
      .locator('[aria-pressed=true]')
      .filter({ hasText: '15' })
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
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
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(),
  );
  expect.soft(new URL(page.url()).searchParams.get('date')).toBe(today);
  expect(new URL(page.url()).searchParams.get('preset')).toBe('last_month');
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
  expect(new URL(page.url()).searchParams.get('date')).toBe(today);
});
