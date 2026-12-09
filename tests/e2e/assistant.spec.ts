import { expect, test } from '@playwright/test';

for (const profile of [
  { name: 'desktop', viewport: { width: 1487, height: 1058 } },
  { name: 'mobile', viewport: { width: 390, height: 844 } },
]) {
  test(`verified chat and balance visibility on ${profile.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize(profile.viewport);
    await page.goto('/register');
    await page.getByLabel('Tên hiển thị', { exact: true }).fill('Monetra Assistant Test');
    await page
      .getByLabel('Email', { exact: true })
      .fill(
        `assistant-${profile.name}-${process.env.MONETRA_ASSISTANT_TEST_RUN_ID ?? Date.now()}@example.com`,
      );
    await page.getByLabel('Mật khẩu', { exact: true }).fill('password123');
    await page.getByRole('button', { name: 'Đăng ký' }).click();
    await expect(page).toHaveURL('/');
    if (profile.name === 'mobile') {
      // The server still knows the viewer even if the phone cannot refresh its session.
      await page.route('**/api/auth/get-session*', (route) => route.fulfill({ status: 503 }));
      const sessionCheck = page.waitForResponse(
        (response) => response.url().includes('/api/auth/get-session') && response.status() === 503,
      );
      await page.goto('/wallets');
      await sessionCheck;
      await expect(page.getByRole('heading', { name: 'Ví & tài khoản' })).toBeVisible();
      const walletLauncher = page.getByRole('button', { name: 'Mở trợ lý Monetra' });
      await expect(walletLauncher).toBeInViewport();
      await walletLauncher.click();
      const walletChat = page.getByRole('dialog', { name: 'Trợ lý Monetra' });
      await walletChat.getByRole('button', { name: 'Cách thêm giao dịch?' }).click();
      await expect(walletChat.getByRole('link', { name: 'Xem hướng dẫn' })).toBeVisible();
      await page.unroute('**/api/auth/get-session*');
      await page.goto('/');

      await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).first().click();
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    }

    const launcher = page.getByRole('button', { name: 'Mở trợ lý Monetra' });
    await launcher.click();
    const panel = page.getByRole('dialog', { name: 'Trợ lý Monetra' });
    await expect(panel).toBeInViewport();
    await expect(panel).toHaveCSS('opacity', '1');
    await page.screenshot({ path: testInfo.outputPath('starter.png') });

    const composer = panel.getByRole('textbox', { name: 'Câu hỏi' });
    if (profile.name === 'mobile') {
      await page.setViewportSize({ width: 568, height: 320 });
      await expect(panel.getByRole('button', { name: 'Cách thêm giao dịch?' })).toBeInViewport({
        ratio: 1,
      });
      await expect(composer).toBeInViewport({ ratio: 1 });
      await page.setViewportSize(profile.viewport);

      await composer.focus();
      const visibleBottom = await page.evaluate(() => {
        const viewport = window.visualViewport!;
        const height = 430;
        const offsetTop = 24;
        // Emulate a phone keyboard that covers the layout viewport and pans the visible area.
        Object.defineProperties(viewport, {
          height: { configurable: true, value: height },
          offsetTop: { configurable: true, value: offsetTop },
        });
        viewport.dispatchEvent(new Event('resize'));
        return height + offsetTop;
      });
      const send = panel.getByRole('button', { name: 'Gửi câu hỏi' });
      await expect
        .poll(() => send.evaluate((button) => button.getBoundingClientRect().bottom))
        .toBeLessThanOrEqual(visibleBottom);
      await page.evaluate(() => {
        const viewport = window.visualViewport!;
        Reflect.deleteProperty(viewport, 'height');
        Reflect.deleteProperty(viewport, 'offsetTop');
        viewport.dispatchEvent(new Event('resize'));
      });
    }

    await panel.getByRole('button', { name: 'Tổng số dư của tôi?' }).click();
    await expect(panel.getByText(/Tổng số dư của .* ví đang dùng/)).toBeVisible();
    await expect(panel.getByRole('link', { name: 'Xem ví' })).toHaveAttribute('href', '/wallets');
    await page.screenshot({ path: testInfo.outputPath('answer.png') });

    await composer.fill('Tháng này tôi đã chi bao nhiêu?');
    await composer.press('Enter');
    const reportLinks = panel.getByRole('link', { name: 'Xem báo cáo' });
    await expect(reportLinks).toHaveCount(1);

    await page.getByRole('button', { name: 'Ẩn số dư', exact: true }).first().click();
    await expect(panel.getByText('Số dư ví đang được ẩn.')).toBeVisible();
    await expect(panel.getByRole('link', { name: 'Xem ví' })).toHaveCount(0);
    await expect(reportLinks).toHaveCount(1);

    await composer.fill('Tháng này tôi đã chi bao nhiêu?');
    await composer.press('Enter');
    await expect(reportLinks).toHaveCount(2);
    await expect(panel.getByText(/Tổng chi:/)).toHaveCount(2);

    await composer.fill('Cách thêm giao dịch?');
    await page.route(
      '**/api/assistant',
      (route) =>
        route.fulfill({
          status: 503,
          json: { error: 'Vui lòng thử lại.' },
        }),
      { times: 1 },
    );
    await composer.press('Enter');
    await expect(panel.getByText('Vui lòng thử lại.')).toBeVisible();
    await expect(
      panel.getByRole('button', { name: 'Tháng này tôi đã chi bao nhiêu?' }),
    ).toBeVisible();
    await panel.getByRole('button', { name: 'Thử lại' }).click();
    await expect(panel.getByRole('link', { name: 'Xem hướng dẫn' })).toHaveAttribute(
      'href',
      '/guide#quick-transaction',
    );

    await composer.press('Escape');
    await expect(panel).toBeHidden();
    await expect(launcher).toBeFocused();
  });
}
