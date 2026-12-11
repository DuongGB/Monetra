import 'dotenv/config';
import { assertIsolatedTestDatabase } from './database-safety';
import { beforeEach, vi } from 'vitest';
assertIsolatedTestDatabase(process.env, true);
const originalFetch = globalThis.fetch;
beforeEach(() => {
  vi.stubEnv('AUTH_EMAIL_KEY_VERSION', 'v1');
  vi.stubEnv('AUTH_EMAIL_ENCRYPTION_KEY', 'pLQhEN2YBz4c7/XU9mSvaZ0gCnkJHroR6f1KOV8dWeI=');
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    if (String(input).startsWith('https://api.pwnedpasswords.com/range/')) return Promise.resolve(new Response(`${'A'.repeat(35)}:0\r\n`));
    return originalFetch(input, init);
  });
});
