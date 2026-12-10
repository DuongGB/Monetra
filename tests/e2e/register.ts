import { expect, type Page } from '@playwright/test';
import { config } from 'dotenv';

export function requireRegistrationTestSecret(): string {
  config({
    path: ['.env.development.local', '.env.local', '.env.development', '.env'],
    quiet: true,
  });
  const database = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)) {
    throw new Error('The Playwright registration fixture requires a local database');
  }
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('The Playwright registration fixture requires BETTER_AUTH_SECRET');
  return secret;
}

export async function register(page: Page, email: string, name: string, password: string) {
  const secret = requireRegistrationTestSecret();
  const { createRegistrationService } = await import('../../src/features/auth/registration');
  let code = '';
  const registration = createRegistrationService({
    now: Date.now,
    secret: () => secret,
    send: async (delivery) => {
      code = delivery.code;
      return 'accepted';
    },
  });
  expect((await registration.requestCode(email)).status).toBe('code');
  expect(code).toMatch(/^\d{6}$/);

  await page.goto('/register');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Gửi mã xác thực', exact: true }).click();
  await page.getByLabel('Mã xác thực', { exact: true }).fill(code);
  await page.getByLabel('Tên hiển thị', { exact: true }).fill(name);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Xác thực và đăng ký', exact: true }).click();
  await expect(page).toHaveURL('/');
}
