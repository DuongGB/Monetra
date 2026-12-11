import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  use: {
    baseURL: process.env.MONETRA_E2E_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: process.env.MONETRA_E2E_SERVER_COMMAND || 'pnpm dev',
    url: `${process.env.MONETRA_E2E_BASE_URL || 'http://localhost:3000'}/login`,
    reuseExistingServer: !process.env.CI && !process.env.MONETRA_E2E_BASE_URL,
    timeout: 60_000,
  },
});
