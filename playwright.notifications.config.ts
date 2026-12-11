import { defineConfig } from '@playwright/test';
import base from './playwright.config';
import path from 'node:path';
import 'dotenv/config';

// Notification E2E uses the disposable database, never the developer's app data.
const testDatabase = new URL(process.env.TEST_DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1'].includes(testDatabase.hostname) || !testDatabase.pathname.endsWith('_test') || (!process.env.MONETRA_NOTIFICATION_E2E && testDatabase.pathname === new URL(process.env.DATABASE_URL ?? '').pathname)) throw new Error('Notification E2E requires a distinct local test database');
process.env.MONETRA_NOTIFICATION_E2E = '1';
process.env.DATABASE_URL = testDatabase.toString();
process.env.BETTER_AUTH_URL = 'http://localhost:3007';
export default defineConfig({ ...base, workers: 1, testMatch: 'notifications.spec.ts', use: { ...base.use, baseURL: 'http://localhost:3007' }, webServer: { command: `"${process.execPath}" "${path.resolve('node_modules/next/dist/bin/next')}" dev --port 3007`, env: { DATABASE_URL: testDatabase.toString(), BETTER_AUTH_URL: 'http://localhost:3007', MONETRA_BUILD_DIR: '.superpowers/sdd/2026-12-11-user-notification-time/next-test' }, url: 'http://localhost:3007/login', reuseExistingServer: false, timeout: 120000 } });
