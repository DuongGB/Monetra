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
  if (!/test/i.test(database.pathname)) throw new Error('The Playwright registration fixture requires an isolated local test database');
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('The Playwright registration fixture requires BETTER_AUTH_SECRET');
  return secret;
}

export async function register(page: Page, email: string, name: string, password: string) {
  const secret = requireRegistrationTestSecret();
  const { createRegistrationService } = await import('../../src/features/auth/registration');
  const { db } = await import('../../src/db');
  const { sql } = await import('drizzle-orm');
  // Independent fixtures share one development IP. Quota behavior is exercised
  // separately in integration tests; do not carry a prior fixture's IP budget.
  await db.execute(sql`delete from rate_limit where key like 'auth:%:ip:development'`);
  let code = '';
  const registration = createRegistrationService({
    now: Date.now,
    secret: () => secret,
    enqueue: async (_tx, delivery) => {
      code = delivery.text.match(/\b\d{6}\b/)?.[0] || '';
      return 'fixture-delivery';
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
