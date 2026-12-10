import { defineConfig } from '@playwright/test';
import base from './playwright.config';
import path from 'node:path';
export default defineConfig({ ...base, testMatch: 'notifications.spec.ts', use: { ...base.use, baseURL: 'http://localhost:3007' }, webServer: { command: `"${process.execPath}" "${path.resolve('node_modules/next/dist/bin/next')}" dev --port 3007`, env: { MONETRA_BUILD_DIR: '.superpowers/sdd/2026-12-10-daily-summary-notifications/next-test' }, url: 'http://localhost:3007/login', reuseExistingServer: false, timeout: 120000 } });
