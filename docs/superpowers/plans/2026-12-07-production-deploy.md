# Production Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Monetra safe and deployable to Vercel + Neon for a small, whitelisted group of users, with automatic migrations on `main`.

**Architecture:** Small pure modules (`allowed-emails`, `postgres-options`, `validate-deploy-env`, `security-headers`) carry the logic and are unit-tested; thin wiring in `auth.ts`, `db/index.ts`, `next.config.ts` and a `vercel-build` script consumes them. Rate limiting uses Better Auth's database storage (new additive `rate_limit` table).

**Tech Stack:** Next.js 16, Better Auth 1.7.29, Drizzle ORM 0.45 + drizzle-kit 0.31, postgres.js 4, Vitest 5, Playwright, pnpm 12, Node 22.

**Spec:** `docs/superpowers/specs/2026-12-07-production-deploy-design.md`

## Global Constraints

- Package manager: `pnpm` (CI pins v12). Never use npm/yarn.
- Node 22. Existing `build`, `dev`, `test:*` scripts must keep working unchanged.
- No new runtime dependencies.
- Migrations must be additive only (no drops/renames).
- User-facing copy is Vietnamese. Rejected sign-up message, verbatim: `Email này không được phép đăng ký.`
- Secrets are never committed. `.env` stays git-ignored.
- `ALLOWED_EMAILS`: comma-separated, case-insensitive, trimmed; production + empty → deny all; non-production + unset → allow all.
- Production postgres options, verbatim: `{ max: 3, prepare: false, idle_timeout: 20 }`. Non-production: `{ max: 10 }`.
- Rate limits: global `window: 60, max: 100`; `/sign-in/email` `window: 60, max: 5`; `/sign-up/email` `window: 60, max: 3`.
- Vercel region `sin1`; only `main` deploys.
- Before Next.js-specific changes, read the relevant file under `node_modules/next/dist/docs/` (per `AGENTS.md`).

## Review Focus

1. Whitelist entry with uppercase/spaces (e.g. ` Vo@Gmail.com `) must match `vo@gmail.com` typed at sign-up → covered in Task 1 tests.
2. Production with `ALLOWED_EMAILS` accidentally blank or only commas (`","`) must deny everyone, not allow everyone → Task 1 test `", ,"` in production.
3. Rejected sign-up must not leave a partial user, wallet, or categories behind → Task 2 integration test asserts zero rows in `user` and `wallets`.
4. Local dev `.env` without `ALLOWED_EMAILS` must keep E2E registration working → Task 1 non-production test + Task 7 full E2E run.
5. A `BETTER_AUTH_URL` of `http://...` or a short secret in production must fail the build, not deploy → Task 5 tests.

## Spec Adjustments (discovered while planning)

- **Error message (spec §2.1):** the hook throws `APIError('FORBIDDEN', { message: 'Email này không được phép đăng ký.' })`. `auth-form.tsx` already renders `res.error.message`, so **no form change is needed** (one fewer file).
- **Rate limit `enabled` (spec §2.2):** keep Better Auth's default (enabled only when `NODE_ENV === 'production'`) instead of forcing `true`. Server-side test calls do not pass through the rate limiter, and forcing it on would throttle local E2E. Verification is the manual smoke test (spec §5.3). Task 3 commits the spec update.

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/allowed-emails.ts` (new) | Parse whitelist + decide if an email may sign up |
| `src/lib/auth.ts` | Wire whitelist hook, rate limit, IP headers |
| `src/db/schema/auth.ts` | Add `rateLimit` table |
| `drizzle/0001_*.sql` (generated) | Additive migration for `rate_limit` |
| `src/db/postgres-options.ts` (new) | Pool options per environment |
| `src/db/index.ts` | Use `getPostgresOptions` |
| `drizzle.config.ts` | Prefer `DATABASE_URL_UNPOOLED` |
| `scripts/lib/validate-deploy-env.mjs` + `.d.mts` (new) | Pure env validation for deploy |
| `scripts/vercel-build.mjs` (new) | Validate → migrate (prod) → build |
| `vercel.json` (new) | Region, build command, branch rules |
| `src/lib/security-headers.ts` (new) | Header list |
| `next.config.ts` | `headers()` using the list |
| `.env.example`, `package.json` | New vars / script |
| `docs/DEPLOYMENT.md` (new) | Vietnamese operator guide + smoke test |
| `tests/unit/*.test.ts`, `tests/integration/auth-signup.integration.test.ts` (new) | Tests |

## Prerequisites (before Task 1)

- Local Postgres running: `docker compose up -d` and `.env` present (already exists).
- `pnpm install` done; `pnpm test:unit` passes on the current `dev` branch.

---

### Task 1: Email whitelist module

**Files:**
- Create: `src/lib/allowed-emails.ts`
- Test: `tests/unit/allowed-emails.test.ts`

**Interfaces:**
- Produces: `parseAllowedEmails(raw: string | undefined): Set<string>`; `isEmailAllowed(email: string, options: { raw: string | undefined; isProduction: boolean }): boolean`; `EMAIL_NOT_ALLOWED_MESSAGE: 'Email này không được phép đăng ký.'`

- [ ] **Step 1: Write the failing test**

```ts
// tests/unit/allowed-emails.test.ts
import { describe, expect, it } from 'vitest';
import { isEmailAllowed, parseAllowedEmails } from '@/lib/allowed-emails';

describe('parseAllowedEmails', () => {
  it('splits, trims, lowercases and drops empty entries', () => {
    expect(parseAllowedEmails(' A@x.com , ,b@Y.com,')).toEqual(new Set(['a@x.com', 'b@y.com']));
  });

  it('returns an empty set for undefined or blank input', () => {
    expect(parseAllowedEmails(undefined).size).toBe(0);
    expect(parseAllowedEmails('   ').size).toBe(0);
  });
});

describe('isEmailAllowed', () => {
  const raw = ' Vo@Gmail.com , me@example.com';

  it('allows listed emails regardless of case and surrounding spaces', () => {
    expect(isEmailAllowed('  vo@gmail.COM ', { raw, isProduction: true })).toBe(true);
  });

  it('rejects emails not in the list', () => {
    expect(isEmailAllowed('stranger@example.com', { raw, isProduction: true })).toBe(false);
    expect(isEmailAllowed('stranger@example.com', { raw, isProduction: false })).toBe(false);
  });

  it('denies everyone in production when the list is unset, blank, or only separators', () => {
    expect(isEmailAllowed('me@example.com', { raw: undefined, isProduction: true })).toBe(false);
    expect(isEmailAllowed('me@example.com', { raw: '', isProduction: true })).toBe(false);
    expect(isEmailAllowed('me@example.com', { raw: ', ,', isProduction: true })).toBe(false);
  });

  it('allows everyone outside production when the list is unset or blank', () => {
    expect(isEmailAllowed('anyone@example.com', { raw: undefined, isProduction: false })).toBe(true);
    expect(isEmailAllowed('anyone@example.com', { raw: '  ', isProduction: false })).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run --project unit tests/unit/allowed-emails.test.ts`
Expected: FAIL — cannot resolve `@/lib/allowed-emails`.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/lib/allowed-emails.ts
export const EMAIL_NOT_ALLOWED_MESSAGE = 'Email này không được phép đăng ký.';

export function parseAllowedEmails(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.length > 0),
  );
}

export function isEmailAllowed(
  email: string,
  options: { raw: string | undefined; isProduction: boolean },
): boolean {
  const allowed = parseAllowedEmails(options.raw);
  if (allowed.size === 0) {
    return !options.isProduction;
  }
  return allowed.has(email.trim().toLowerCase());
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run --project unit tests/unit/allowed-emails.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/allowed-emails.ts tests/unit/allowed-emails.test.ts
git commit -m "feat(auth): add email whitelist module"
```

---

### Task 2: Enforce whitelist at sign-up

**Files:**
- Modify: `src/lib/auth.ts` (whole file shown below)
- Test: `tests/integration/auth-signup.integration.test.ts`

**Interfaces:**
- Consumes: `isEmailAllowed`, `EMAIL_NOT_ALLOWED_MESSAGE` from Task 1; `resetTestDb` from `tests/helpers/db.ts`.
- Produces: sign-up over `POST /api/auth/sign-up/email` returns HTTP 403 with `{ message: 'Email này không được phép đăng ký.' }` for non-whitelisted emails.

- [ ] **Step 1: Write the failing test**

Uses `auth.handler` with a real `Request` so the full Better Auth pipeline (including hooks) runs, without depending on Next's request scope.

```ts
// tests/integration/auth-signup.integration.test.ts
import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { user, wallets } from '@/db/schema';
import { auth } from '@/lib/auth';
import { resetTestDb } from '../helpers/db';

const BASE_URL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';

function signUp(email: string) {
  return auth.handler(
    new Request(`${BASE_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE_URL },
      body: JSON.stringify({ name: 'Test', email, password: 'password123' }),
    }),
  );
}

describe('sign-up email whitelist', () => {
  const originalAllowed = process.env.ALLOWED_EMAILS;

  beforeEach(async () => {
    await resetTestDb();
    process.env.ALLOWED_EMAILS = 'Allowed@Example.com';
  });

  afterEach(() => {
    if (originalAllowed === undefined) delete process.env.ALLOWED_EMAILS;
    else process.env.ALLOWED_EMAILS = originalAllowed;
  });

  afterAll(async () => {
    await closeDb();
  });

  it('rejects a non-whitelisted email with 403 and creates no user or seed data', async () => {
    const res = await signUp('stranger@example.com');

    expect(res.status).toBe(403);
    const body = (await res.json()) as { message?: string };
    expect(body.message).toBe('Email này không được phép đăng ký.');

    expect(await db.select().from(user).where(eq(user.email, 'stranger@example.com'))).toHaveLength(0);
    expect(await db.select().from(wallets)).toHaveLength(0);
  });

  it('accepts a whitelisted email (case-insensitive) and seeds default data', async () => {
    const res = await signUp('allowed@example.com');

    expect(res.status).toBe(200);
    const [created] = await db.select().from(user).where(eq(user.email, 'allowed@example.com'));
    expect(created).toBeDefined();
    expect(await db.select().from(wallets).where(eq(wallets.userId, created!.id))).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run --project integration tests/integration/auth-signup.integration.test.ts`
Expected: first test FAILS (status 200, user created); second test PASSES.

Contingency: if the second test fails because the `nextCookies()` plugin throws outside a Next request scope (error mentions `cookies` / "outside a request scope"), that is a test-harness limitation, not a product bug. In that case replace the success test's assertion with a direct check that `isEmailAllowed` lets the email through and rely on the E2E registration flow (Task 7) for the happy path. Record the decision in the commit message.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/lib/auth.ts
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { seedDefaultUserData } from '@/db/seed-user';
import { EMAIL_NOT_ALLOWED_MESSAGE, isEmailAllowed } from '@/lib/allowed-emails';

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  databaseHooks: {
    user: {
      create: {
        before: async (newUser) => {
          const allowed = isEmailAllowed(newUser.email, {
            raw: process.env.ALLOWED_EMAILS,
            isProduction: process.env.NODE_ENV === 'production',
          });
          if (!allowed) {
            throw new APIError('FORBIDDEN', { message: EMAIL_NOT_ALLOWED_MESSAGE });
          }
        },
        after: async (createdUser) => {
          await seedDefaultUserData(createdUser.id);
        },
      },
    },
  },
  plugins: [nextCookies()],
});
```

`process.env.ALLOWED_EMAILS` is read per call (not at module load) so redeploying with a new list, and tests that mutate env, both take effect.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run --project integration tests/integration/auth-signup.integration.test.ts`
Expected: PASS (2 tests).

Then: `pnpm typecheck`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/auth.ts tests/integration/auth-signup.integration.test.ts
git commit -m "feat(auth): reject sign-ups from non-whitelisted emails"
```

---

### Task 3: Database-backed rate limiting

**Files:**
- Modify: `src/db/schema/auth.ts` (append table)
- Modify: `src/lib/auth.ts` (add `rateLimit` + `advanced`)
- Generated: `drizzle/0001_*.sql`, `drizzle/meta/*`
- Modify: `tests/integration/schema.integration.test.ts` (add one test)
- Modify: `docs/superpowers/specs/2026-12-07-production-deploy-design.md` (§2.1/§2.2 adjustments)

**Interfaces:**
- Produces: Drizzle export `rateLimit` (table `rate_limit`: `id text pk`, `key text unique not null`, `count integer not null`, `last_request bigint not null`). Better Auth resolves the model by the export name `rateLimit`.

- [ ] **Step 1: Read the existing schema test to match its style**

Run: `Get-Content tests/integration/schema.integration.test.ts`
Note how it queries `information_schema` (or equivalent) and the `describe` block name.

- [ ] **Step 2: Write the failing test**

Add inside the existing `describe` in `tests/integration/schema.integration.test.ts` (add `sql` import from `drizzle-orm` if not present):

```ts
it('has a rate_limit table with the columns Better Auth expects', async () => {
  const rows = await db.execute<{ column_name: string }>(
    sql`SELECT column_name FROM information_schema.columns WHERE table_name = 'rate_limit' ORDER BY column_name`,
  );
  expect(rows.map((r) => r.column_name)).toEqual(['count', 'id', 'key', 'last_request']);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm vitest run --project integration tests/integration/schema.integration.test.ts`
Expected: FAIL — received `[]`.

- [ ] **Step 4: Add the table**

Append to `src/db/schema/auth.ts` and extend the import line to `import { bigint, boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';`:

```ts
export const rateLimit = pgTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});
```

- [ ] **Step 5: Generate and apply the migration**

Run: `pnpm db:generate`
Expected: new file `drizzle/0001_<name>.sql` containing only `CREATE TABLE "rate_limit"` (+ unique constraint). Open it and confirm there is **no** `DROP` or `ALTER ... DROP`.

Run (test DB): `$env:DATABASE_URL=$env:TEST_DATABASE_URL; pnpm db:migrate` — or with the URL from `.env`'s `TEST_DATABASE_URL` set explicitly. Then `pnpm db:migrate` again with the normal `.env` for the dev DB.
Expected: migrations applied without error.

- [ ] **Step 6: Run test to verify it passes**

Run: `pnpm vitest run --project integration tests/integration/schema.integration.test.ts`
Expected: PASS.

- [ ] **Step 7: Configure Better Auth**

In `src/lib/auth.ts`, add these top-level options next to `emailAndPassword`:

```ts
  rateLimit: {
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 3 },
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ['x-real-ip', 'x-vercel-forwarded-for'],
    },
  },
```

(`enabled` is intentionally omitted → Better Auth enables it only in production.)

- [ ] **Step 8: Update the spec to match**

In the spec, §2.1: replace the `EMAIL_NOT_ALLOWED` sentence with: the hook throws `APIError('FORBIDDEN', { message: 'Email này không được phép đăng ký.' })`; `auth-form.tsx` already displays `res.error.message`, so it is unchanged. §2.2: replace the `enabled: true` bullet with: `enabled` left at Better Auth's default (production only); verified by the manual smoke test. Remove `auth-form.tsx` from §7.

- [ ] **Step 9: Verify nothing else broke**

Run: `pnpm typecheck; pnpm test:integration`
Expected: both exit 0.

- [ ] **Step 10: Commit**

```bash
git add src/db/schema/auth.ts src/lib/auth.ts drizzle tests/integration/schema.integration.test.ts docs/superpowers/specs/2026-12-07-production-deploy-design.md
git commit -m "feat(auth): add database-backed rate limiting"
```

---

### Task 4: Serverless-safe database connection

**Files:**
- Create: `src/db/postgres-options.ts`
- Modify: `src/db/index.ts`
- Modify: `drizzle.config.ts`
- Test: `tests/unit/postgres-options.test.ts`

**Interfaces:**
- Produces: `getPostgresOptions(nodeEnv: string | undefined): { max: number; prepare?: boolean; idle_timeout?: number }`

- [ ] **Step 1: Write the failing test**

```ts
// tests/unit/postgres-options.test.ts
import { describe, expect, it } from 'vitest';
import { getPostgresOptions } from '@/db/postgres-options';

describe('getPostgresOptions', () => {
  it('uses a small pool without prepared statements in production (Neon pooler)', () => {
    expect(getPostgresOptions('production')).toEqual({ max: 3, prepare: false, idle_timeout: 20 });
  });

  it('keeps the existing local pool outside production', () => {
    expect(getPostgresOptions('development')).toEqual({ max: 10 });
    expect(getPostgresOptions('test')).toEqual({ max: 10 });
    expect(getPostgresOptions(undefined)).toEqual({ max: 10 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run --project unit tests/unit/postgres-options.test.ts`
Expected: FAIL — cannot resolve `@/db/postgres-options`.

- [ ] **Step 3: Implement**

```ts
// src/db/postgres-options.ts
export interface PostgresOptions {
  max: number;
  prepare?: boolean;
  idle_timeout?: number;
}

/**
 * Production runs on Vercel serverless against Neon's PgBouncer pooler
 * (transaction mode): keep pools tiny and disable prepared statements.
 */
export function getPostgresOptions(nodeEnv: string | undefined): PostgresOptions {
  if (nodeEnv === 'production') {
    return { max: 3, prepare: false, idle_timeout: 20 };
  }
  return { max: 10 };
}
```

In `src/db/index.ts`, add `import { getPostgresOptions } from './postgres-options';` and replace

```ts
const client = globalForDb.monetraSql ?? postgres(connectionString, { max: 10 });
```

with

```ts
const client = globalForDb.monetraSql ?? postgres(connectionString, getPostgresOptions(process.env.NODE_ENV));
```

In `drizzle.config.ts`, replace `url: process.env.DATABASE_URL!,` with:

```ts
    // Migrations need a direct (non-pooled) connection on Neon.
    url: (process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL)!,
```

- [ ] **Step 4: Run tests**

Run: `pnpm vitest run --project unit tests/unit/postgres-options.test.ts; pnpm typecheck; pnpm test:integration`
Expected: all exit 0 (integration proves local behaviour unchanged).

- [ ] **Step 5: Commit**

```bash
git add src/db/postgres-options.ts src/db/index.ts drizzle.config.ts tests/unit/postgres-options.test.ts
git commit -m "feat(db): serverless-safe postgres options and unpooled migrations"
```

---

### Task 5: Vercel build pipeline with env validation

**Files:**
- Create: `scripts/lib/validate-deploy-env.mjs`, `scripts/lib/validate-deploy-env.d.mts`
- Create: `scripts/vercel-build.mjs`
- Create: `vercel.json`
- Modify: `package.json` (add script), `.env.example`
- Test: `tests/unit/validate-deploy-env.test.ts`

**Interfaces:**
- Produces: `validateDeployEnv(env: Record<string, string | undefined>): string[]` — empty array means valid.

- [ ] **Step 1: Write the failing test**

```ts
// tests/unit/validate-deploy-env.test.ts
import { describe, expect, it } from 'vitest';
import { validateDeployEnv } from '../../scripts/lib/validate-deploy-env.mjs';

const valid = {
  DATABASE_URL: 'postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/db',
  DATABASE_URL_UNPOOLED: 'postgresql://u:p@ep-x.ap-southeast-1.aws.neon.tech/db',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  BETTER_AUTH_URL: 'https://monetra.vercel.app',
  ALLOWED_EMAILS: 'me@example.com',
};

describe('validateDeployEnv', () => {
  it('accepts a complete production configuration', () => {
    expect(validateDeployEnv(valid)).toEqual([]);
  });

  it.each(['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'BETTER_AUTH_URL', 'ALLOWED_EMAILS'])(
    'reports %s when missing or blank',
    (key) => {
      expect(validateDeployEnv({ ...valid, [key]: undefined })).toContain(`${key} is required`);
      expect(validateDeployEnv({ ...valid, [key]: '   ' })).toContain(`${key} is required`);
    },
  );

  it('rejects a short BETTER_AUTH_SECRET', () => {
    expect(validateDeployEnv({ ...valid, BETTER_AUTH_SECRET: 'short' })).toContain(
      'BETTER_AUTH_SECRET must be at least 32 characters',
    );
  });

  it('rejects a non-https BETTER_AUTH_URL', () => {
    expect(validateDeployEnv({ ...valid, BETTER_AUTH_URL: 'http://monetra.vercel.app' })).toContain(
      'BETTER_AUTH_URL must start with https://',
    );
  });

  it('rejects ALLOWED_EMAILS containing no addresses', () => {
    expect(validateDeployEnv({ ...valid, ALLOWED_EMAILS: ', ,' })).toContain(
      'ALLOWED_EMAILS must contain at least one email',
    );
  });

  it('reports every problem at once', () => {
    expect(validateDeployEnv({}).length).toBeGreaterThanOrEqual(5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run --project unit tests/unit/validate-deploy-env.test.ts`
Expected: FAIL — cannot find module `validate-deploy-env.mjs`.

- [ ] **Step 3: Implement validation**

```js
// scripts/lib/validate-deploy-env.mjs
const REQUIRED = ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'BETTER_AUTH_URL', 'ALLOWED_EMAILS'];

/**
 * @param {Record<string, string | undefined>} env
 * @returns {string[]} list of problems; empty when valid
 */
export function validateDeployEnv(env) {
  const errors = [];
  const value = (key) => (env[key] ?? '').trim();

  for (const key of REQUIRED) {
    if (!value(key)) errors.push(`${key} is required`);
  }

  if (value('BETTER_AUTH_SECRET').length < 32) {
    errors.push('BETTER_AUTH_SECRET must be at least 32 characters');
  }

  const url = value('BETTER_AUTH_URL');
  if (url && !url.startsWith('https://')) {
    errors.push('BETTER_AUTH_URL must start with https://');
  }

  const emails = value('ALLOWED_EMAILS');
  if (emails && emails.split(',').every((e) => !e.trim())) {
    errors.push('ALLOWED_EMAILS must contain at least one email');
  }

  return errors;
}
```

```ts
// scripts/lib/validate-deploy-env.d.mts
export declare function validateDeployEnv(env: Record<string, string | undefined>): string[];
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run --project unit tests/unit/validate-deploy-env.test.ts; pnpm typecheck`
Expected: PASS; typecheck exit 0. If `tsc` reports it cannot find the module declaration, confirm `tsconfig.json` `include` covers `scripts/**/*.d.mts` (add `"scripts/**/*.d.mts"` to `include` if not) and re-run.

- [ ] **Step 5: Build script**

```js
// scripts/vercel-build.mjs
import { execSync } from 'node:child_process';
import { validateDeployEnv } from './lib/validate-deploy-env.mjs';

function run(command) {
  console.log(`\n> ${command}`);
  execSync(command, { stdio: 'inherit' });
}

const isProduction = process.env.VERCEL_ENV === 'production';

if (isProduction) {
  const errors = validateDeployEnv(process.env);
  if (errors.length > 0) {
    console.error('\nDeploy aborted: invalid production environment variables:');
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }
  run('pnpm exec drizzle-kit migrate');
} else {
  console.log(`VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'}: skipping env validation and migrations.`);
}

run('pnpm exec next build');
```

Add to `package.json` `scripts` (after `"build"`):

```json
    "vercel-build": "node scripts/vercel-build.mjs",
```

- [ ] **Step 6: vercel.json**

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["sin1"],
  "buildCommand": "pnpm vercel-build",
  "git": {
    "deploymentEnabled": {
      "*": false,
      "main": true
    }
  }
}
```

- [ ] **Step 7: .env.example**

Replace the file with:

```bash
# Runtime connection (on Neon: the *pooled* "-pooler" endpoint)
DATABASE_URL="postgresql://monetra:monetra@localhost:5432/monetra"
# Migrations only (on Neon: the *direct* endpoint). Optional locally.
DATABASE_URL_UNPOOLED=""
TEST_DATABASE_URL="postgresql://monetra:monetra@localhost:5432/monetra_test"
BETTER_AUTH_SECRET="replace-with-32-char-random-secret"
BETTER_AUTH_URL="http://localhost:3000"
# Comma-separated emails allowed to sign up. Required in production (empty = nobody).
# Leave unset locally to allow any email.
ALLOWED_EMAILS=""
```

Note: `ALLOWED_EMAILS=""` locally is blank → non-production allows everyone (Task 1 rule), so copying this file does not break E2E.

- [ ] **Step 8: Verify the script locally (no Vercel env)**

Run: `pnpm vercel-build`
Expected: prints `VERCEL_ENV=unset: skipping env validation and migrations.` then a successful `next build`.

Run: `$env:VERCEL_ENV='production'; $env:ALLOWED_EMAILS=''; node scripts/vercel-build.mjs; "exit=$LASTEXITCODE"; Remove-Item Env:VERCEL_ENV`
Expected: `Deploy aborted` with a list including `ALLOWED_EMAILS is required`, `exit=1`, and **no** migration run.

- [ ] **Step 9: Commit**

```bash
git add scripts vercel.json package.json .env.example tests/unit/validate-deploy-env.test.ts tsconfig.json
git commit -m "build: add Vercel build pipeline with env validation and migrations"
```

(`tsconfig.json` only if changed in Step 4.)

---

### Task 6: Security headers

**Files:**
- Create: `src/lib/security-headers.ts`
- Modify: `next.config.ts`
- Test: `tests/unit/security-headers.test.ts`

**Interfaces:**
- Produces: `SECURITY_HEADERS: ReadonlyArray<{ key: string; value: string }>`

- [ ] **Step 1: Read the Next.js 16 headers doc**

Run: `Get-Content node_modules/next/dist/docs/app/api-reference/config/next-config-js/headers.md -TotalCount 80`
Confirm `async headers()` returning `[{ source, headers }]` is still the API and note any deprecation.

- [ ] **Step 2: Write the failing test**

```ts
// tests/unit/security-headers.test.ts
import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';
import { SECURITY_HEADERS } from '@/lib/security-headers';

describe('security headers', () => {
  it('defines the agreed headers', () => {
    expect(Object.fromEntries(SECURITY_HEADERS.map((h) => [h.key, h.value]))).toEqual({
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
  });

  it('applies them to every route', async () => {
    const rules = await nextConfig.headers!();
    expect(rules).toEqual([{ source: '/:path*', headers: SECURITY_HEADERS }]);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm vitest run --project unit tests/unit/security-headers.test.ts`
Expected: FAIL — cannot resolve `@/lib/security-headers`.

- [ ] **Step 4: Implement**

```ts
// src/lib/security-headers.ts
export const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];
```

```ts
// next.config.ts
import type { NextConfig } from 'next';
import { SECURITY_HEADERS } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  typedRoutes: false,
  experimental: {
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
```

(Relative import, not `@/`, because `next.config.ts` is loaded outside the app's path-alias resolution.)

- [ ] **Step 5: Run tests**

Run: `pnpm vitest run --project unit tests/unit/security-headers.test.ts; pnpm typecheck; pnpm build`
Expected: all exit 0.

- [ ] **Step 6: Commit**

```bash
git add src/lib/security-headers.ts next.config.ts tests/unit/security-headers.test.ts
git commit -m "feat: add baseline security headers"
```

---

### Task 7: Deployment guide and full verification

**Files:**
- Create: `docs/DEPLOYMENT.md`

- [ ] **Step 1: Write the guide**

```markdown
# Hướng dẫn deploy Monetra (Vercel + Neon)

Dành cho: bạn + vài người thân. Chi phí: 0đ (free tier).

## 1. Tạo database trên Neon

1. Đăng ký https://neon.tech → **New Project**.
2. Region: **AWS Asia Pacific (Singapore) — aws-ap-southeast-1**. Postgres 16+.
3. Vào **Connect** và copy 2 chuỗi kết nối:
   - **Pooled connection** (host có `-pooler`) → dùng cho `DATABASE_URL`.
   - Tắt "Connection pooling" để lấy **Direct connection** → dùng cho `DATABASE_URL_UNPOOLED`.

## 2. Tạo project trên Vercel

1. Đăng nhập https://vercel.com bằng GitHub → **Add New → Project** → import `DuongGB/Monetra`.
2. Framework: Next.js (tự nhận). Build command lấy từ `vercel.json` — không cần sửa.
3. **Settings → Environment Variables**, scope **Production**, thêm:

| Biến | Giá trị |
|---|---|
| `DATABASE_URL` | Chuỗi Pooled từ Neon |
| `DATABASE_URL_UNPOOLED` | Chuỗi Direct từ Neon |
| `BETTER_AUTH_SECRET` | Chạy `openssl rand -base64 32` (hoặc PowerShell: `[Convert]::ToBase64String((1..32 \| % {Get-Random -Max 256}))`) |
| `BETTER_AUTH_URL` | `https://<tên-project>.vercel.app` (không có `/` ở cuối) |
| `ALLOWED_EMAILS` | `ban@gmail.com,nguoithan@gmail.com` |

4. **Settings → Git**: Production Branch = `main`.

> Không bao giờ commit các giá trị này vào Git hoặc gửi qua chat.

## 3. Deploy

1. Tạo Pull Request `dev` → `main` trên GitHub, chờ CI xanh, rồi merge.
2. Vercel tự build: kiểm tra env → `drizzle-kit migrate` → `next build`.
3. Nếu thiếu/sai biến môi trường, build dừng với dòng `Deploy aborted` và danh sách lỗi — sửa env rồi **Redeploy**.

## 4. Sau deploy lần đầu — smoke test

- [ ] Đăng ký bằng email **không** có trong whitelist → thấy "Email này không được phép đăng ký."
- [ ] Đăng ký bằng email trong whitelist → vào được app, có ví "Tiền mặt" và danh mục mặc định.
- [ ] Thêm / sửa / xoá một giao dịch; mở Báo cáo thấy số liệu đúng.
- [ ] Đăng nhập sai mật khẩu 6 lần trong 1 phút → bị chặn tạm thời (thông báo quá nhiều yêu cầu).
- [ ] Trên điện thoại: mở link → "Thêm vào màn hình chính" → mở như app.

## 5. Thêm người dùng

Vercel → Settings → Environment Variables → sửa `ALLOWED_EMAILS` → **Deployments → Redeploy** bản mới nhất. Người đó vào `/register` để tạo tài khoản.

## 6. Backup & restore

Neon có khôi phục theo thời điểm trong cửa sổ ngắn của free tier. Nên backup thủ công **hằng tuần** (cần cài PostgreSQL client tools):

    pg_dump "<DATABASE_URL_UNPOOLED>" --format=custom --file "monetra-YYYY-MM-DD.dump"

Khôi phục vào một database trống:

    pg_restore --clean --no-owner --dbname "<DATABASE_URL_UNPOOLED>" "monetra-YYYY-MM-DD.dump"

Lưu file backup ở nơi an toàn (ổ cá nhân/cloud riêng) — nó chứa toàn bộ dữ liệu tài chính.

## 7. Xử lý sự cố

- **Xem log:** Vercel → Project → **Logs**.
- **Bản deploy mới lỗi:** Vercel → Deployments → chọn bản trước → **Instant Rollback**. Lưu ý rollback chỉ đưa *code* về, *không* hoàn tác migration — vì vậy mọi migration phải là thêm mới (không xoá/đổi tên cột).
- **Lỗi "prepared statement does not exist":** `DATABASE_URL` phải là chuỗi pooled và app chạy production (đã cấu hình `prepare: false`).
- **Request đầu tiên chậm ~1 giây:** Neon free tự ngủ sau ~5 phút không dùng — bình thường.
```

- [ ] **Step 2: Full verification**

Run each and confirm exit 0:

```
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm build
pnpm test:e2e
```

Expected: all pass. E2E must still register successfully (local `.env` has no non-empty `ALLOWED_EMAILS`). If the local `.env` has a non-empty `ALLOWED_EMAILS`, unset it for the run.

- [ ] **Step 3: Review the diff**

Run: `git diff a79a1cf --stat` and `git diff a79a1cf -- src drizzle.config.ts next.config.ts package.json vercel.json`
Confirm: no secrets, no unrelated files, migration is additive.

- [ ] **Step 4: Commit**

```bash
git add docs/DEPLOYMENT.md
git commit -m "docs: add Vietnamese production deployment guide"
```

---

## Handoff to the user (after all tasks)

The code cannot reach production without the user's accounts. Tell the user to follow `docs/DEPLOYMENT.md` sections 1–4, and offer to help interpret any build log. Do **not** push to `main` or merge without explicit approval.
