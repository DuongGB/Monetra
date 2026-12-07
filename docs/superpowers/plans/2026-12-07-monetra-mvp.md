# Monetra MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Monetra personal finance web app MVP (wallets, income sources, expense/income/transfer tracking, analytics & reports) with Next.js fullstack, Drizzle ORM, PostgreSQL, and Better Auth.

**Architecture:** Monolith Next.js 16 App Router application organized by feature (`wallets`, `categories`, `transactions`, `reports`) with strict 3-layer separation (`actions.ts` → `service.ts` → `repository.ts`). Wallet balances are derived on read from `transactions` via SQL aggregation; transfers are stored as a single atomic row and excluded from income/expense reports.

**Tech Stack:** TypeScript (`strict`), Next.js 16.5, React 19.3, Tailwind CSS 4.3, Recharts 3.11, Zod 4.6, Drizzle ORM 0.45 + drizzle-kit 0.31, `postgres` 4.2, PostgreSQL 16 (Docker local / Neon prod), Better Auth 1.7, `date-fns` 4.4 + `@date-fns/tz` 1.5, Vitest 5.1, Playwright 1.65, pnpm 12.

**Spec:** [docs/superpowers/specs/2026-12-07-monetra-design.md](../../specs/2026-12-07-monetra-design.md)

## Global Constraints

- Single currency **VND** stored as integer `bigint` (`mode: 'number'`); max transaction amount `999_999_999_999`, strictly `> 0`.
- Business timezone is **`Asia/Ho_Chi_Minh`** for all period boundaries and SQL `date_trunc`.
- UI copy is **Vietnamese**, currency formatted `1.250.000 ₫`, dates formatted `dd/MM/yyyy`, mobile-first (360px+), WCAG AA contrast.
- Layer boundaries: `actions.ts` gets `userId` from server session only (never trusts client `userId`), delegates to `service.ts`, maps errors to `ActionResult<T>`, and calls `revalidatePath`. `service.ts` parses `unknown` input with Zod, checks ownership and business rules. `repository.ts` scopes every query by `user_id` and returns DTOs.
- Every page/view renders loading (skeleton), error (message + retry), empty (CTA), and success states.
- Next.js 16 uses `src/proxy.ts` (not `middleware.ts`) for optimistic cookie redirect; every page and action still validates the real session server-side.
- Never commit `.env*` files or secrets; provide `.env.example`.

## Review Focus

1. **Shorthand VND parsing & overflow:** Inputs like `"50k"`, `"1,2tr"`, `"1.500.000"`, `"-50k"`, `"0"`, `"1000000000000"`, `"50k50"` must parse accurately or return `null` without `NaN`/`Infinity` (pinned in Task 2).
2. **Midnight month-end boundary in `Asia/Ho_Chi_Minh`:** A transaction at `23:30+07:00` on the last day of a month (`16:30Z`) and `00:30+07:00` on the 1st (`17:30Z` previous UTC day) must land in their respective local months in both date helpers and SQL reports (pinned in Task 2 & Task 7).
3. **Reusing archived wallet/category names:** Archiving `"Momo"` and creating a new active `"Momo"` must succeed, while creating two active `"Momo"` wallets must fail with `CONFLICT` (pinned in Task 1, Task 4 & Task 5).
4. **Cross-user IDOR & category/type mismatch:** Referencing another user's `walletId` or `categoryId` must return `NOT_FOUND` (never leaking existence); pairing an `income` category with an `expense` transaction or using an archived wallet/category on create must return `VALIDATION` (pinned in Task 6).
5. **Zero-denominator reports & percentage rounding:** When `income = 0` or previous period = `0`, `savingsRate` and `% change` must be `null` (displayed as `"—"`, never `NaN`/`Infinity`); 3 equal categories must round to `33.4%`, `33.3%`, `33.3%` summing to `100.0%` (pinned in Task 2 & Task 7).

---

### Task 1: Project Scaffold, Tooling, Docker Postgres & Drizzle Schema

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `.env.example`, `docker-compose.yml`
- Create: `vitest.config.ts`, `drizzle.config.ts`
- Create: `src/app/globals.css`, `src/app/manifest.ts`
- Create: `src/db/index.ts`, `src/db/schema/auth.ts`, `src/db/schema/monetra.ts`, `src/db/schema/index.ts`
- Create: `tests/helpers/db.ts`, `tests/integration/schema.integration.test.ts`

**Interfaces:**
- Consumes: none (foundation task)
- Produces:
  - `db` (Drizzle instance), `closeDb()` from `src/db/index.ts`
  - Tables `user`, `session`, `account`, `verification` from `src/db/schema/auth.ts`
  - Enums `walletTypeEnum`, `categoryKindEnum`, `transactionTypeEnum` and tables `wallets`, `categories`, `transactions` from `src/db/schema/monetra.ts`
  - `resetTestDb()`, `createTestUser(id?, email?)` from `tests/helpers/db.ts`

- [ ] **Step 1: Initialize package.json, config files, Docker Compose, and install dependencies**

Create `package.json`:
```json
{
  "name": "monetra",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test:unit": "vitest run --project unit",
    "test:integration": "vitest run --project integration",
    "test:e2e": "playwright test",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:push": "drizzle-kit push"
  },
  "dependencies": {
    "@date-fns/tz": "^1.5.0",
    "better-auth": "^1.7.29",
    "clsx": "^2.1.1",
    "date-fns": "^4.4.0",
    "drizzle-orm": "^0.45.4",
    "lucide-react": "^0.511.0",
    "next": "^16.5.0",
    "postgres": "^4.2.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "recharts": "^3.11.3",
    "sonner": "^2.0.3",
    "tailwind-merge": "^3.3.0",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@playwright/test": "^1.65.2",
    "@tailwindcss/postcss": "^4.3.5",
    "@types/node": "^22.15.0",
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "dotenv": "^16.5.0",
    "drizzle-kit": "^0.31.11",
    "eslint": "^9.26.0",
    "eslint-config-next": "^16.5.0",
    "prettier": "^3.5.3",
    "tailwindcss": "^4.3.5",
    "typescript": "^5.8.3",
    "vitest": "^5.1.2"
  }
}
```

Create `.env.example`:
```env
DATABASE_URL="postgresql://monetra:monetra@localhost:5432/monetra"
TEST_DATABASE_URL="postgresql://monetra:monetra@localhost:5432/monetra_test"
BETTER_AUTH_SECRET="replace-with-32-char-random-secret"
BETTER_AUTH_URL="http://localhost:3000"
```

Create `.gitignore`:
```gitignore
node_modules
.next
out
coverage
playwright-report
test-results
.env
.env.*
!.env.example
*.tsbuildinfo
```

Create `docker-compose.yml`:
```yaml
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: monetra
      POSTGRES_PASSWORD: monetra
      POSTGRES_DB: monetra
    ports:
      - "5432:5432"
    volumes:
      - monetra_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U monetra -d monetra"]
      interval: 5s
      timeout: 5s
      retries: 10
volumes:
  monetra_pgdata:
```

Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

Create `next.config.ts`:
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typedRoutes: false,
};

export default nextConfig;
```

Create `postcss.config.mjs`:
```js
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};
export default config;
```

Create `eslint.config.mjs`:
```js
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [...nextVitals, ...nextTs];
export default config;
```

Create `.prettierrc`:
```json
{
  "singleQuote": true,
  "semi": true,
  "trailingComma": "all",
  "printWidth": 100
}
```

Create `vitest.config.ts`:
```ts
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.integration.test.ts'],
          environment: 'node',
          fileParallelism: false,
          testTimeout: 15000,
        },
      },
    ],
  },
});
```

Create `src/app/globals.css`:
```css
@import "tailwindcss";

:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --text: #0f172a;
  --muted: #475569;
  --border: #e2e8f0;
  --primary: #0f766e;
  --primary-fg: #ffffff;
  --danger: #dc2626;
  --income: #15803d;
  --expense: #b91c1c;
}

body {
  background-color: var(--bg);
  color: var(--text);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
```

Create `src/app/manifest.ts`:
```ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Monetra — Quản lý tài chính cá nhân',
    short_name: 'Monetra',
    description: 'Ghi chép chi tiêu, quản lý ví và phân tích dòng tiền cá nhân.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#0f766e',
  };
}
```

Run: `pnpm install`

- [ ] **Step 2: Create Drizzle config, DB client, and schema files**

Create `drizzle.config.ts`:
```ts
import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle',
  schema: './src/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

Create `src/db/schema/auth.ts` (Better Auth standard PG tables):
```ts
import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
```

Create `src/db/schema/monetra.ts`:
```ts
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { user } from './auth';

export const walletTypeEnum = pgEnum('wallet_type', [
  'cash',
  'bank',
  'ewallet',
  'credit_card',
]);

export const categoryKindEnum = pgEnum('category_kind', ['expense', 'income']);

export const transactionTypeEnum = pgEnum('transaction_type', [
  'expense',
  'income',
  'transfer',
]);

export const wallets = pgTable(
  'wallets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 50 }).notNull(),
    type: walletTypeEnum('type').notNull(),
    openingBalance: bigint('opening_balance', { mode: 'number' }).notNull().default(0),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('wallets_user_name_active_idx')
      .on(table.userId, table.name)
      .where(sql`${table.archivedAt} IS NULL`),
    index('wallets_user_id_idx').on(table.userId),
  ],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 50 }).notNull(),
    kind: categoryKindEnum('kind').notNull(),
    icon: varchar('icon', { length: 50 }).notNull(),
    color: varchar('color', { length: 7 }).notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('categories_user_kind_name_active_idx')
      .on(table.userId, table.kind, table.name)
      .where(sql`${table.archivedAt} IS NULL`),
    index('categories_user_id_idx').on(table.userId),
  ],
);

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    type: transactionTypeEnum('type').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    walletId: uuid('wallet_id')
      .notNull()
      .references(() => wallets.id, { onDelete: 'restrict' }),
    toWalletId: uuid('to_wallet_id').references(() => wallets.id, {
      onDelete: 'restrict',
    }),
    categoryId: uuid('category_id').references(() => categories.id, {
      onDelete: 'restrict',
    }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    note: varchar('note', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('transactions_amount_range_chk', sql`${table.amount} > 0 AND ${table.amount} <= 999999999999`),
    check(
      'transactions_type_shape_chk',
      sql`(
        (${table.type} = 'transfer' AND ${table.toWalletId} IS NOT NULL AND ${table.categoryId} IS NULL AND ${table.toWalletId} <> ${table.walletId})
        OR
        (${table.type} IN ('expense', 'income') AND ${table.categoryId} IS NOT NULL AND ${table.toWalletId} IS NULL)
      )`,
    ),
    index('transactions_user_occurred_idx').on(table.userId, table.occurredAt.desc()),
    index('transactions_user_category_occurred_idx').on(
      table.userId,
      table.categoryId,
      table.occurredAt,
    ),
    index('transactions_wallet_idx').on(table.walletId),
    index('transactions_to_wallet_idx').on(table.toWalletId),
  ],
);
```

Create `src/db/schema/index.ts`:
```ts
export * from './auth';
export * from './monetra';
```

Create `src/db/index.ts`:
```ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const connectionString =
  process.env.NODE_ENV === 'test' && process.env.TEST_DATABASE_URL
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const globalForDb = globalThis as unknown as {
  monetraSql?: ReturnType<typeof postgres>;
};

const client = globalForDb.monetraSql ?? postgres(connectionString, { max: 10 });
if (process.env.NODE_ENV !== 'production') {
  globalForDb.monetraSql = client;
}

export const db = drizzle(client, { schema });
export type Db = typeof db;

export async function closeDb() {
  await client.end();
}
```

- [ ] **Step 3: Start Postgres, create `monetra_test` DB, generate & run migrations**

Run (PowerShell):
```powershell
Copy-Item .env.example .env
docker compose up -d
docker compose exec postgres psql -U monetra -d monetra -c "CREATE DATABASE monetra_test;"
pnpm db:generate
pnpm db:migrate
$env:DATABASE_URL="postgresql://monetra:monetra@localhost:5432/monetra_test"; pnpm db:migrate
```
Expected: `drizzle/` migration SQL created and applied cleanly to both `monetra` and `monetra_test`.

- [ ] **Step 4: Write test DB helper and schema constraint integration test**

Create `tests/helpers/db.ts`:
```ts
import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { user } from '@/db/schema';

export async function resetTestDb() {
  await db.execute(
    sql`TRUNCATE TABLE transactions, categories, wallets, session, account, verification, "user" RESTART IDENTITY CASCADE`,
  );
}

export async function createTestUser(id = 'user-1', email = `${id}@example.com`) {
  await db.insert(user).values({
    id,
    name: `Test ${id}`,
    email,
    emailVerified: true,
  });
  return id;
}
```

Create `tests/integration/schema.integration.test.ts`:
```ts
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { categories, transactions, wallets } from '@/db/schema';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('database schema constraints', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('rejects non-positive amount and transfer to same wallet', async () => {
    const userId = await createTestUser();
    const [wallet] = await db
      .insert(wallets)
      .values({ userId, name: 'Tiền mặt', type: 'cash', openingBalance: 0 })
      .returning();
    const [cat] = await db
      .insert(categories)
      .values({ userId, name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' })
      .returning();

    await expect(
      db.insert(transactions).values({
        userId,
        type: 'expense',
        amount: 0,
        walletId: wallet!.id,
        categoryId: cat!.id,
        occurredAt: new Date(),
      }),
    ).rejects.toThrow();

    await expect(
      db.insert(transactions).values({
        userId,
        type: 'transfer',
        amount: 50_000,
        walletId: wallet!.id,
        toWalletId: wallet!.id,
        occurredAt: new Date(),
      }),
    ).rejects.toThrow();
  });

  it('allows reusing wallet name after archiving but blocks duplicate active names', async () => {
    const userId = await createTestUser();
    await db.insert(wallets).values({
      userId,
      name: 'Momo',
      type: 'ewallet',
      openingBalance: 0,
      archivedAt: new Date(),
    });

    await db.insert(wallets).values({
      userId,
      name: 'Momo',
      type: 'ewallet',
      openingBalance: 0,
    });

    await expect(
      db.insert(wallets).values({
        userId,
        name: 'Momo',
        type: 'ewallet',
        openingBalance: 0,
      }),
    ).rejects.toThrow();
  });
});
```

- [ ] **Step 5: Run verification & commit**

Run: `pnpm typecheck; pnpm test:integration`
Expected: PASS (2 tests passed).

```powershell
git add -A
git commit -m "chore: scaffold Next.js 16 project, Drizzle schema, and test DB"
```

---

### Task 2: Core Domain Utilities (Result, Money, Date & Percentage)

**Files:**
- Create: `src/lib/result.ts`, `src/lib/money.ts`, `src/lib/date.ts`, `src/lib/percent.ts`
- Test: `tests/unit/money.test.ts`, `tests/unit/date.test.ts`, `tests/unit/percent.test.ts`

**Interfaces:**
- Consumes: `@date-fns/tz`, `date-fns`, `zod`
- Produces:
  - `ActionResult<T>`, `ErrorCode`, `AppError`, `ok()`, `err()`, `toActionError()` from `src/lib/result.ts`
  - `MAX_AMOUNT`, `parseVndInput(raw: string): number | null`, `formatVnd(amount: number): string` from `src/lib/money.ts`
  - `APP_TIMEZONE`, `PeriodPreset`, `PeriodRange`, `getPeriodRange(preset, now?, custom?)`, `formatDateVi(date)` from `src/lib/date.ts`
  - `allocatePercentages(items)`, `calcChangePercent(current, previous)`, `calcSavingsRate(income, expense)` from `src/lib/percent.ts`

- [ ] **Step 1: Write failing unit tests for money, date, and percent**

Create `tests/unit/money.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { formatVnd, MAX_AMOUNT, parseVndInput } from '@/lib/money';

describe('parseVndInput', () => {
  it('parses shorthand k and tr as well as formatted integers', () => {
    expect(parseVndInput('50k')).toBe(50_000);
    expect(parseVndInput('50K')).toBe(50_000);
    expect(parseVndInput('1.2tr')).toBe(1_200_000);
    expect(parseVndInput('1,2tr')).toBe(1_200_000);
    expect(parseVndInput('1.500.000')).toBe(1_500_000);
    expect(parseVndInput('1,500,000')).toBe(1_500_000);
    expect(parseVndInput('  250000  ')).toBe(250_000);
  });

  it('rejects zero, negative, overflow, and malformed strings', () => {
    expect(parseVndInput('0')).toBeNull();
    expect(parseVndInput('-50k')).toBeNull();
    expect(parseVndInput('50k50')).toBeNull();
    expect(parseVndInput('abc')).toBeNull();
    expect(parseVndInput('')).toBeNull();
    expect(parseVndInput(String(MAX_AMOUNT + 1))).toBeNull();
    expect(parseVndInput(String(MAX_AMOUNT))).toBe(MAX_AMOUNT);
  });
});

describe('formatVnd', () => {
  it('formats positive, negative, and zero VND amounts', () => {
    expect(formatVnd(1_250_000)).toBe('1.250.000 ₫');
    expect(formatVnd(-50_000)).toBe('-50.000 ₫');
    expect(formatVnd(0)).toBe('0 ₫');
  });
});
```

Create `tests/unit/date.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { formatDateVi, getPeriodRange } from '@/lib/date';

describe('getPeriodRange (Asia/Ho_Chi_Minh)', () => {
  it('keeps 23:30+07:00 on Mar 31 inside March and 00:30+07:00 on Apr 1 inside April', () => {
    const mar31Late = new Date('2026-03-31T16:30:00.000Z'); // 23:30 +07:00
    const apr1Early = new Date('2026-03-31T17:30:00.000Z'); // 00:30 +07:00 Apr 1

    const marRange = getPeriodRange('this_month', mar31Late);
    expect(marRange.start.toISOString()).toBe('2026-02-28T17:00:00.000Z');
    expect(marRange.end.toISOString()).toBe('2026-03-31T17:00:00.000Z');
    expect(marRange.prevStart.toISOString()).toBe('2026-01-31T17:00:00.000Z');
    expect(marRange.prevEnd.toISOString()).toBe('2026-02-28T17:00:00.000Z');
    expect(marRange.granularity).toBe('day');

    expect(mar31Late >= marRange.start && mar31Late < marRange.end).toBe(true);
    expect(apr1Early >= marRange.start && apr1Early < marRange.end).toBe(false);
  });

  it('uses month granularity for periods > 92 days and shifts custom range by exact day count', () => {
    const sixMonths = getPeriodRange('last_6_months', new Date('2026-06-15T05:00:00.000Z'));
    expect(sixMonths.granularity).toBe('month');

    const custom = getPeriodRange('custom', new Date(), {
      from: '2026-04-10',
      to: '2026-04-19',
    });
    expect(custom.start.toISOString()).toBe('2026-04-09T17:00:00.000Z');
    expect(custom.end.toISOString()).toBe('2026-04-19T17:00:00.000Z');
    expect(custom.prevStart.toISOString()).toBe('2026-03-30T17:00:00.000Z');
    expect(custom.prevEnd.toISOString()).toBe('2026-04-09T17:00:00.000Z');
    expect(custom.granularity).toBe('day');
  });
});

describe('formatDateVi', () => {
  it('formats dates as dd/MM/yyyy in Asia/Ho_Chi_Minh', () => {
    expect(formatDateVi(new Date('2026-03-31T17:30:00.000Z'))).toBe('01/04/2026');
  });
});
```

Create `tests/unit/percent.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { allocatePercentages, calcChangePercent, calcSavingsRate } from '@/lib/percent';

describe('allocatePercentages', () => {
  it('rounds to 1 decimal and adjusts largest item so total equals 100.0', () => {
    const result = allocatePercentages([
      { id: 'a', amount: 100 },
      { id: 'b', amount: 100 },
      { id: 'c', amount: 100 },
    ]);
    const values = [...result.values()];
    const sum = Math.round(values.reduce((acc, v) => acc + v, 0) * 10) / 10;
    expect(sum).toBe(100.0);
    expect(result.get('a')).toBe(33.4);
    expect(result.get('b')).toBe(33.3);
    expect(result.get('c')).toBe(33.3);
  });

  it('returns empty map when total is 0', () => {
    expect(allocatePercentages([]).size).toBe(0);
    expect(allocatePercentages([{ id: 'a', amount: 0 }]).get('a')).toBe(0);
  });
});

describe('calcChangePercent & calcSavingsRate', () => {
  it('returns null when denominator is 0', () => {
    expect(calcChangePercent(100, 0)).toBeNull();
    expect(calcSavingsRate(0, 50_000)).toBeNull();
  });

  it('calculates rounded 1-decimal percentages', () => {
    expect(calcChangePercent(150, 100)).toBe(50.0);
    expect(calcChangePercent(75, 100)).toBe(-25.0);
    expect(calcSavingsRate(10_000_000, 6_500_000)).toBe(35.0);
  });
});
```

- [ ] **Step 2: Run unit tests to verify they fail**

Run: `pnpm test:unit`
Expected: FAIL (modules `@/lib/money`, `@/lib/date`, `@/lib/percent` not found).

- [ ] **Step 3: Implement `result.ts`, `money.ts`, `date.ts`, `percent.ts`**

Create `src/lib/result.ts`:
```ts
import { ZodError } from 'zod';

export type ErrorCode = 'VALIDATION' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL';

export interface ActionError {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function err(
  code: ErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>,
): ActionResult<never> {
  return { ok: false, error: { code, message, fieldErrors } };
}

export function toActionError(error: unknown): ActionResult<never> {
  if (error instanceof AppError) {
    return err(error.code, error.message, error.fieldErrors);
  }
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.join('.') || '_form';
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return err('VALIDATION', 'Dữ liệu không hợp lệ.', fieldErrors);
  }
  console.error('[Monetra internal error]', error);
  return err('INTERNAL', 'Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.');
}
```

Create `src/lib/money.ts`:
```ts
export const MAX_AMOUNT = 999_999_999_999;

export function parseVndInput(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleaned) return null;

  const shorthand = /^(\d+(?:[.,]\d+)?)(k|tr)$/.exec(cleaned);
  if (shorthand) {
    const numStr = shorthand[1]!.replace(',', '.');
    const unit = shorthand[2]!;
    const multiplier = unit === 'k' ? 1_000 : 1_000_000;
    const value = Math.round(Number(numStr) * multiplier);
    if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_AMOUNT) return null;
    return value;
  }

  // Pure digits or grouped with dots/commas (e.g. 1.500.000 or 1,500,000)
  if (!/^\d+(?:[.,]\d{3})*$/.test(cleaned)) return null;
  const digits = cleaned.replace(/[.,]/g, '');
  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_AMOUNT) return null;
  return value;
}

export function formatVnd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${formatted} ₫`;
}
```

Create `src/lib/date.ts`:
```ts
import { TZDate } from '@date-fns/tz';
import { addDays, addMonths, differenceInCalendarDays, format, startOfMonth, startOfYear } from 'date-fns';

export const APP_TIMEZONE = 'Asia/Ho_Chi_Minh';

export type PeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'this_year'
  | 'custom';

export interface CustomRange {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD (inclusive)
}

export interface PeriodRange {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  granularity: 'day' | 'month';
}

function toUtcDate(tzDate: TZDate): Date {
  return new Date(tzDate.getTime());
}

function parseLocalYmd(ymd: string): TZDate {
  const [y, m, d] = ymd.split('-').map(Number);
  return new TZDate(y!, m! - 1, d!, 0, 0, 0, 0, APP_TIMEZONE);
}

export function getPeriodRange(
  preset: PeriodPreset,
  now: Date = new Date(),
  custom?: CustomRange,
): PeriodRange {
  const localNow = new TZDate(now.getTime(), APP_TIMEZONE);
  let startTz: TZDate;
  let endTz: TZDate;
  let prevStartTz: TZDate;
  let prevEndTz: TZDate;

  switch (preset) {
    case 'this_month': {
      startTz = startOfMonth(localNow);
      endTz = addMonths(startTz, 1);
      prevStartTz = addMonths(startTz, -1);
      prevEndTz = startTz;
      break;
    }
    case 'last_month': {
      endTz = startOfMonth(localNow);
      startTz = addMonths(endTz, -1);
      prevStartTz = addMonths(startTz, -1);
      prevEndTz = startTz;
      break;
    }
    case 'last_3_months': {
      endTz = addMonths(startOfMonth(localNow), 1);
      startTz = addMonths(endTz, -3);
      prevStartTz = addMonths(startTz, -3);
      prevEndTz = startTz;
      break;
    }
    case 'last_6_months': {
      endTz = addMonths(startOfMonth(localNow), 1);
      startTz = addMonths(endTz, -6);
      prevStartTz = addMonths(startTz, -6);
      prevEndTz = startTz;
      break;
    }
    case 'this_year': {
      startTz = startOfYear(localNow);
      endTz = addMonths(startTz, 12);
      prevStartTz = addMonths(startTz, -12);
      prevEndTz = startTz;
      break;
    }
    case 'custom': {
      if (!custom?.from || !custom?.to) {
        return getPeriodRange('this_month', now);
      }
      startTz = parseLocalYmd(custom.from);
      endTz = addDays(parseLocalYmd(custom.to), 1);
      const days = Math.max(1, differenceInCalendarDays(endTz, startTz));
      prevEndTz = startTz;
      prevStartTz = addDays(startTz, -days);
      break;
    }
  }

  const totalDays = differenceInCalendarDays(endTz, startTz);
  return {
    start: toUtcDate(startTz),
    end: toUtcDate(endTz),
    prevStart: toUtcDate(prevStartTz),
    prevEnd: toUtcDate(prevEndTz),
    granularity: totalDays > 92 ? 'month' : 'day',
  };
}

export function formatDateVi(date: Date): string {
  const local = new TZDate(date.getTime(), APP_TIMEZONE);
  return format(local, 'dd/MM/yyyy');
}
```

Create `src/lib/percent.ts`:
```ts
export function allocatePercentages(
  items: { id: string; amount: number }[],
): Map<string, number> {
  const result = new Map<string, number>();
  const total = items.reduce((sum, i) => sum + i.amount, 0);
  if (total <= 0) {
    for (const item of items) result.set(item.id, 0);
    return result;
  }

  // Work in tenths of a percent (total = 1000 tenths)
  let sumTenths = 0;
  let largestId = items[0]!.id;
  let largestAmount = -1;
  const tenthsMap = new Map<string, number>();

  for (const item of items) {
    const tenths = Math.round((item.amount / total) * 1000);
    tenthsMap.set(item.id, tenths);
    sumTenths += tenths;
    if (item.amount > largestAmount) {
      largestAmount = item.amount;
      largestId = item.id;
    }
  }

  const diff = 1000 - sumTenths;
  if (diff !== 0) {
    tenthsMap.set(largestId, (tenthsMap.get(largestId) ?? 0) + diff);
  }

  for (const [id, tenths] of tenthsMap) {
    result.set(id, tenths / 10);
  }
  return result;
}

export function calcChangePercent(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export function calcSavingsRate(income: number, expense: number): number | null {
  if (income === 0) return null;
  return Math.round(((income - expense) / income) * 1000) / 10;
}
```

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `pnpm test:unit`
Expected: PASS (all money, date, percent tests pass).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/ tests/unit/
git commit -m "feat: add core money, date, percentage, and ActionResult utilities"
```

---

### Task 3: Authentication (Better Auth), Route Protection (`proxy.ts`) & Default User Seeding

**Files:**
- Create: `src/db/seed-user.ts`
- Create: `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/session.ts`
- Create: `src/app/api/auth/[...all]/route.ts`, `src/proxy.ts`
- Create: `src/features/auth/components/auth-form.tsx`
- Create: `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register/page.tsx`
- Test: `tests/integration/seed-user.integration.test.ts`

**Interfaces:**
- Consumes: `db`, `wallets`, `categories` (Task 1)
- Produces:
  - `seedDefaultUserData(userId: string): Promise<void>` from `src/db/seed-user.ts`
  - `auth` from `src/lib/auth.ts`, `authClient` from `src/lib/auth-client.ts`
  - `getSessionUserId(): Promise<string | null>`, `requireSessionUserId(): Promise<string>` from `src/lib/session.ts`

- [ ] **Step 1: Write failing integration test for `seedDefaultUserData`**

Create `tests/integration/seed-user.integration.test.ts`:
```ts
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { categories, wallets } from '@/db/schema';
import { seedDefaultUserData } from '@/db/seed-user';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('seedDefaultUserData', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('creates 1 default cash wallet, 10 expense categories, and 5 income categories', async () => {
    const userId = await createTestUser();
    await seedDefaultUserData(userId);

    const userWallets = await db.select().from(wallets).where(eq(wallets.userId, userId));
    const userCats = await db.select().from(categories).where(eq(categories.userId, userId));

    expect(userWallets).toHaveLength(1);
    expect(userWallets[0]?.name).toBe('Tiền mặt');
    expect(userWallets[0]?.type).toBe('cash');
    expect(userWallets[0]?.openingBalance).toBe(0);

    expect(userCats.filter((c) => c.kind === 'expense')).toHaveLength(10);
    expect(userCats.filter((c) => c.kind === 'income')).toHaveLength(5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:integration tests/integration/seed-user.integration.test.ts`
Expected: FAIL (`@/db/seed-user` not found).

- [ ] **Step 3: Implement `seed-user.ts`, Better Auth config, session helper, `proxy.ts`, and auth pages**

Create `src/db/seed-user.ts`:
```ts
import { db } from '@/db';
import { categories, wallets } from '@/db/schema';

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Ăn uống', icon: 'utensils', color: '#ef4444' },
  { name: 'Mua sắm', icon: 'shopping-bag', color: '#f97316' },
  { name: 'Thể thao', icon: 'dumbbell', color: '#10b981' },
  { name: 'Cá nhân', icon: 'user', color: '#8b5cf6' },
  { name: 'Di chuyển', icon: 'car', color: '#3b82f6' },
  { name: 'Nhà cửa', icon: 'home', color: '#06b6d4' },
  { name: 'Giải trí', icon: 'film', color: '#ec4899' },
  { name: 'Sức khỏe', icon: 'heart-pulse', color: '#14b8a6' },
  { name: 'Giáo dục', icon: 'graduation-cap', color: '#6366f1' },
  { name: 'Khác', icon: 'tag', color: '#64748b' },
] as const;

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Lương', icon: 'briefcase', color: '#16a34a' },
  { name: 'Freelance', icon: 'laptop', color: '#0ea5e9' },
  { name: 'Thưởng', icon: 'gift', color: '#eab308' },
  { name: 'Đầu tư', icon: 'trending-up', color: '#059669' },
  { name: 'Khác', icon: 'wallet', color: '#64748b' },
] as const;

export async function seedDefaultUserData(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(wallets).values({
      userId,
      name: 'Tiền mặt',
      type: 'cash',
      openingBalance: 0,
    });

    await tx.insert(categories).values([
      ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c, userId, kind: 'expense' as const })),
      ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c, userId, kind: 'income' as const })),
    ]);
  });
}
```

Create `src/lib/auth.ts`:
```ts
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { seedDefaultUserData } from '@/db/seed-user';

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
        after: async (createdUser) => {
          await seedDefaultUserData(createdUser.id);
        },
      },
    },
  },
  plugins: [nextCookies()],
});
```

Create `src/lib/auth-client.ts`:
```ts
'use client';

import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient();
```

Create `src/lib/session.ts`:
```ts
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { AppError } from '@/lib/result';

export async function getSessionUserId(): Promise<string | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session?.user?.id ?? null;
}

export async function requireSessionUserId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) {
    throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
  }
  return userId;
}
```

Create `src/app/api/auth/[...all]/route.ts`:
```ts
import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

export const { GET, POST } = toNextJsHandler(auth);
```

Create `src/proxy.ts`:
```ts
import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';

const AUTH_ROUTES = ['/login', '/register'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasCookie = Boolean(getSessionCookie(request));
  const isAuthRoute = AUTH_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  if (!hasCookie && !isAuthRoute) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  if (hasCookie && isAuthRoute) {
    return NextResponse.redirect(new URL('/', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico|manifest.webmanifest).*)'],
};
```

Create `src/features/auth/components/auth-form.tsx`:
```tsx
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '@/lib/auth-client';

interface AuthFormProps {
  mode: 'login' | 'register';
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Mật khẩu phải có ít nhất 8 ký tự.');
      return;
    }
    setPending(true);
    try {
      const res =
        mode === 'register'
          ? await authClient.signUp.email({ name: name.trim() || email.split('@')[0]!, email, password })
          : await authClient.signIn.email({ email, password });

      if (res.error) {
        setError(res.error.message ?? 'Đăng nhập thất bại. Vui lòng kiểm tra thông tin.');
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setError('Không thể kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Monetra</h1>
        <p className="mt-1 text-sm text-slate-600">
          {mode === 'register' ? 'Tạo tài khoản quản lý tài chính cá nhân' : 'Đăng nhập vào tài khoản của bạn'}
        </p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                Tên hiển thị
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                placeholder="Nguyễn Văn A"
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              placeholder="ban@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Mật khẩu
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              placeholder="Ít nhất 8 ký tự"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {pending ? 'Đang xử lý...' : mode === 'register' ? 'Đăng ký' : 'Đăng nhập'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          {mode === 'register' ? (
            <>
              Đã có tài khoản?{' '}
              <Link href="/login" className="font-medium text-teal-700 hover:underline">
                Đăng nhập
              </Link>
            </>
          ) : (
            <>
              Chưa có tài khoản?{' '}
              <Link href="/register" className="font-medium text-teal-700 hover:underline">
                Đăng ký ngay
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
```

Create `src/app/(auth)/login/page.tsx`:
```tsx
import { AuthForm } from '@/features/auth/components/auth-form';

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
```

Create `src/app/(auth)/register/page.tsx`:
```tsx
import { AuthForm } from '@/features/auth/components/auth-form';

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
```

- [ ] **Step 4: Run integration test & typecheck**

Run: `pnpm typecheck; pnpm test:integration tests/integration/seed-user.integration.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/db/seed-user.ts src/lib/auth.ts src/lib/auth-client.ts src/lib/session.ts src/app/api/auth src/proxy.ts src/features/auth src/app/'(auth)' tests/integration/seed-user.integration.test.ts
git commit -m "feat: add Better Auth, proxy route guard, auth pages, and default user seed"
```

---

### Task 4: Wallets Feature (Schema, Repository, Service, Actions)

**Files:**
- Create: `src/features/wallets/schema.ts`, `src/features/wallets/repository.ts`, `src/features/wallets/service.ts`, `src/features/wallets/actions.ts`
- Test: `tests/integration/wallets.integration.test.ts`

**Interfaces:**
- Consumes: `db`, `wallets`, `transactions` (Task 1), `AppError`, `ok`, `toActionError` (Task 2), `requireSessionUserId` (Task 3)
- Produces:
  - `WalletDto`, `WalletType`, `createWalletSchema`, `updateWalletSchema` from `src/features/wallets/schema.ts`
  - `listWallets(userId, includeArchived?)`, `createWallet(userId, input)`, `updateWallet(userId, id, input)`, `archiveWallet(userId, id)`, `deleteWallet(userId, id)` from `src/features/wallets/service.ts`
  - `createWalletAction`, `updateWalletAction`, `archiveWalletAction`, `deleteWalletAction` from `src/features/wallets/actions.ts`

- [ ] **Step 1: Write failing integration tests for wallets service & balance calculation**

Create `tests/integration/wallets.integration.test.ts`:
```ts
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { categories, transactions } from '@/db/schema';
import {
  archiveWallet,
  createWallet,
  deleteWallet,
  listWallets,
  updateWallet,
} from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('wallets service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('computes balance from opening_balance + income - expense - transfer_out + transfer_in', async () => {
    const userId = await createTestUser();
    const bank = await createWallet(userId, {
      name: 'VCB',
      type: 'bank',
      openingBalance: 1_000_000,
    });
    const cash = await createWallet(userId, {
      name: 'Tiền mặt',
      type: 'cash',
      openingBalance: 200_000,
    });
    const card = await createWallet(userId, {
      name: 'Visa',
      type: 'credit_card',
      openingBalance: -500_000,
    });

    const [incCat] = await db
      .insert(categories)
      .values({ userId, name: 'Lương', kind: 'income', icon: 'briefcase', color: '#16a34a' })
      .returning();
    const [expCat] = await db
      .insert(categories)
      .values({ userId, name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' })
      .returning();

    await db.insert(transactions).values([
      { userId, type: 'income', amount: 5_000_000, walletId: bank.id, categoryId: incCat!.id, occurredAt: new Date() },
      { userId, type: 'expense', amount: 300_000, walletId: bank.id, categoryId: expCat!.id, occurredAt: new Date() },
      { userId, type: 'transfer', amount: 700_000, walletId: bank.id, toWalletId: cash.id, occurredAt: new Date() },
    ]);

    const all = await listWallets(userId);
    const byId = new Map(all.map((w) => [w.id, w.balance]));
    expect(byId.get(bank.id)).toBe(5_000_000); // 1M + 5M - 0.3M - 0.7M
    expect(byId.get(cash.id)).toBe(900_000);   // 0.2M + 0.7M
    expect(byId.get(card.id)).toBe(-500_000);
  });

  it('enforces user isolation, duplicate active name conflict, and archive vs delete rules', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'Momo', type: 'ewallet', openingBalance: 0 });
    await expect(
      createWallet(u1, { name: 'Momo', type: 'ewallet', openingBalance: 0 }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // User 2 cannot update or archive User 1's wallet
    await expect(updateWallet(u2, w1.id, { name: 'Hacked' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    // Wallet with transactions cannot be hard-deleted, only archived
    const [expCat] = await db
      .insert(categories)
      .values({ userId: u1, name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' })
      .returning();
    await db.insert(transactions).values({
      userId: u1,
      type: 'expense',
      amount: 50_000,
      walletId: w1.id,
      categoryId: expCat!.id,
      occurredAt: new Date(),
    });

    await expect(deleteWallet(u1, w1.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    await archiveWallet(u1, w1.id);

    // Can create new active wallet with same name after archiving
    const w1New = await createWallet(u1, { name: 'Momo', type: 'ewallet', openingBalance: 0 });
    expect(w1New.id).not.toBe(w1.id);

    // Unused wallet can be hard-deleted
    await deleteWallet(u1, w1New.id);
    const active = await listWallets(u1);
    expect(active).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:integration tests/integration/wallets.integration.test.ts`
Expected: FAIL (`@/features/wallets/service` not found).

- [ ] **Step 3: Implement `schema.ts`, `repository.ts`, `service.ts`, `actions.ts`**

Create `src/features/wallets/schema.ts`:
```ts
import { z } from 'zod';
import { MAX_AMOUNT } from '@/lib/money';

export const walletTypeSchema = z.enum(['cash', 'bank', 'ewallet', 'credit_card']);
export type WalletType = z.infer<typeof walletTypeSchema>;

export const createWalletSchema = z.object({
  name: z.string().trim().min(1, 'Tên ví không được để trống').max(50, 'Tối đa 50 ký tự'),
  type: walletTypeSchema,
  openingBalance: z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT).default(0),
});

export const updateWalletSchema = z.object({
  name: z.string().trim().min(1, 'Tên ví không được để trống').max(50, 'Tối đa 50 ký tự').optional(),
  type: walletTypeSchema.optional(),
  openingBalance: z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT).optional(),
});

export interface WalletDto {
  id: string;
  name: string;
  type: WalletType;
  openingBalance: number;
  balance: number;
  archivedAt: Date | null;
}
```

Create `src/features/wallets/repository.ts`:
```ts
import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { transactions, wallets } from '@/db/schema';
import type { WalletDto, WalletType } from './schema';

export async function listWalletsWithBalance(
  userId: string,
  includeArchived = false,
): Promise<WalletDto[]> {
  const rows = await db
    .select({
      id: wallets.id,
      name: wallets.name,
      type: wallets.type,
      openingBalance: wallets.openingBalance,
      archivedAt: wallets.archivedAt,
      delta: sql<string>`COALESCE(SUM(
        CASE
          WHEN ${transactions.type} = 'income' AND ${transactions.walletId} = ${wallets.id} THEN ${transactions.amount}
          WHEN ${transactions.type} = 'expense' AND ${transactions.walletId} = ${wallets.id} THEN -${transactions.amount}
          WHEN ${transactions.type} = 'transfer' AND ${transactions.walletId} = ${wallets.id} THEN -${transactions.amount}
          WHEN ${transactions.type} = 'transfer' AND ${transactions.toWalletId} = ${wallets.id} THEN ${transactions.amount}
          ELSE 0
        END
      ), 0)`,
    })
    .from(wallets)
    .leftJoin(
      transactions,
      and(
        eq(transactions.userId, userId),
        or(eq(transactions.walletId, wallets.id), eq(transactions.toWalletId, wallets.id)),
      ),
    )
    .where(
      includeArchived
        ? eq(wallets.userId, userId)
        : and(eq(wallets.userId, userId), isNull(wallets.archivedAt)),
    )
    .groupBy(wallets.id)
    .orderBy(asc(wallets.createdAt));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    openingBalance: r.openingBalance,
    balance: r.openingBalance + Number(r.delta),
    archivedAt: r.archivedAt,
  }));
}

export async function findWalletById(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(wallets)
    .where(and(eq(wallets.userId, userId), eq(wallets.id, id)))
    .limit(1);
  return row ?? null;
}

export async function insertWallet(
  userId: string,
  data: { name: string; type: WalletType; openingBalance: number },
): Promise<WalletDto> {
  const [row] = await db
    .insert(wallets)
    .values({ userId, ...data })
    .returning();
  return {
    id: row!.id,
    name: row!.name,
    type: row!.type,
    openingBalance: row!.openingBalance,
    balance: row!.openingBalance,
    archivedAt: row!.archivedAt,
  };
}

export async function updateWalletRow(
  userId: string,
  id: string,
  data: Partial<{ name: string; type: WalletType; openingBalance: number; archivedAt: Date | null }>,
) {
  const [row] = await db
    .update(wallets)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(wallets.userId, userId), eq(wallets.id, id)))
    .returning();
  return row ?? null;
}

export async function countWalletTransactions(userId: string, walletId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<string>`COUNT(*)` })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        or(eq(transactions.walletId, walletId), eq(transactions.toWalletId, walletId)),
      ),
    );
  return Number(row?.count ?? 0);
}

export async function deleteWalletRow(userId: string, id: string): Promise<boolean> {
  const deleted = await db
    .delete(wallets)
    .where(and(eq(wallets.userId, userId), eq(wallets.id, id)))
    .returning({ id: wallets.id });
  return deleted.length > 0;
}
```

Create `src/features/wallets/service.ts`:
```ts
import { AppError } from '@/lib/result';
import * as repo from './repository';
import { createWalletSchema, updateWalletSchema, type WalletDto } from './schema';

function isUniqueViolation(error: unknown): boolean {
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr?.code === '23505' || pgErr?.cause?.code === '23505';
}

export async function listWallets(userId: string, includeArchived = false): Promise<WalletDto[]> {
  return repo.listWalletsWithBalance(userId, includeArchived);
}

export async function createWallet(userId: string, rawInput: unknown): Promise<WalletDto> {
  const input = createWalletSchema.parse(rawInput);
  try {
    return await repo.insertWallet(userId, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại ví có tên này.');
    }
    throw error;
  }
}

export async function updateWallet(
  userId: string,
  id: string,
  rawInput: unknown,
): Promise<WalletDto> {
  const input = updateWalletSchema.parse(rawInput);
  const existing = await repo.findWalletById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
  try {
    await repo.updateWalletRow(userId, id, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại ví có tên này.');
    }
    throw error;
  }
  const all = await repo.listWalletsWithBalance(userId, true);
  return all.find((w) => w.id === id)!;
}

export async function archiveWallet(userId: string, id: string): Promise<void> {
  const existing = await repo.findWalletById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
  await repo.updateWalletRow(userId, id, { archivedAt: new Date() });
}

export async function deleteWallet(userId: string, id: string): Promise<void> {
  const existing = await repo.findWalletById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy ví.');
  }
  const txCount = await repo.countWalletTransactions(userId, id);
  if (txCount > 0) {
    throw new AppError(
      'CONFLICT',
      'Ví đã có giao dịch nên không thể xóa. Hãy chọn lưu trữ (ẩn) ví.',
    );
  }
  await repo.deleteWalletRow(userId, id);
}
```

Create `src/features/wallets/actions.ts`:
```ts
'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { WalletDto } from './schema';
import * as service from './service';

function revalidateWalletPaths() {
  revalidatePath('/');
  revalidatePath('/wallets');
  revalidatePath('/transactions');
  revalidatePath('/reports');
}

export async function createWalletAction(input: unknown): Promise<ActionResult<WalletDto>> {
  try {
    const userId = await requireSessionUserId();
    const wallet = await service.createWallet(userId, input);
    revalidateWalletPaths();
    return ok(wallet);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateWalletAction(
  id: string,
  input: unknown,
): Promise<ActionResult<WalletDto>> {
  try {
    const userId = await requireSessionUserId();
    const wallet = await service.updateWallet(userId, id, input);
    revalidateWalletPaths();
    return ok(wallet);
  } catch (error) {
    return toActionError(error);
  }
}

export async function archiveWalletAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.archiveWallet(userId, id);
    revalidateWalletPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteWalletAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteWallet(userId, id);
    revalidateWalletPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}
```

- [ ] **Step 4: Run integration tests & typecheck**

Run: `pnpm typecheck; pnpm test:integration tests/integration/wallets.integration.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/features/wallets tests/integration/wallets.integration.test.ts
git commit -m "feat: add wallets schema, repository, service, and server actions"
```

---

### Task 5: Categories Feature (Schema, Repository, Service, Actions)

**Files:**
- Create: `src/features/categories/schema.ts`, `src/features/categories/repository.ts`, `src/features/categories/service.ts`, `src/features/categories/actions.ts`
- Test: `tests/integration/categories.integration.test.ts`

**Interfaces:**
- Consumes: `db`, `categories`, `transactions` (Task 1), `AppError`, `ok`, `toActionError` (Task 2), `requireSessionUserId` (Task 3)
- Produces:
  - `CategoryDto`, `CategoryKind`, `createCategorySchema`, `updateCategorySchema` from `src/features/categories/schema.ts`
  - `listCategories(userId, options?)`, `createCategory(userId, input)`, `updateCategory(userId, id, input)`, `archiveCategory(userId, id)`, `deleteCategory(userId, id)` from `src/features/categories/service.ts`
  - `createCategoryAction`, `updateCategoryAction`, `archiveCategoryAction`, `deleteCategoryAction` from `src/features/categories/actions.ts`

- [ ] **Step 1: Write failing integration tests for categories service**

Create `tests/integration/categories.integration.test.ts`:
```ts
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db';
import { transactions, wallets } from '@/db/schema';
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '@/features/categories/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('categories service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('allows same name across expense and income, blocks duplicate active name in same kind, and allows reuse after archive', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const exp = await createCategory(u1, {
      name: 'Khác',
      kind: 'expense',
      icon: 'tag',
      color: '#64748b',
    });
    const inc = await createCategory(u1, {
      name: 'Khác',
      kind: 'income',
      icon: 'wallet',
      color: '#64748b',
    });
    expect(exp.id).not.toBe(inc.id);

    await expect(
      createCategory(u1, { name: 'Khác', kind: 'expense', icon: 'tag', color: '#64748b' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    await expect(updateCategory(u2, exp.id, { name: 'Hack' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    const [wallet] = await db
      .insert(wallets)
      .values({ userId: u1, name: 'Tiền mặt', type: 'cash', openingBalance: 0 })
      .returning();
    await db.insert(transactions).values({
      userId: u1,
      type: 'expense',
      amount: 10_000,
      walletId: wallet!.id,
      categoryId: exp.id,
      occurredAt: new Date(),
    });

    await expect(deleteCategory(u1, exp.id)).rejects.toMatchObject({ code: 'CONFLICT' });
    await archiveCategory(u1, exp.id);

    const recreated = await createCategory(u1, {
      name: 'Khác',
      kind: 'expense',
      icon: 'tag',
      color: '#64748b',
    });
    await deleteCategory(u1, recreated.id);

    const activeExpense = await listCategories(u1, { kind: 'expense' });
    expect(activeExpense).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:integration tests/integration/categories.integration.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `schema.ts`, `repository.ts`, `service.ts`, `actions.ts`**

Create `src/features/categories/schema.ts`:
```ts
import { z } from 'zod';

export const categoryKindSchema = z.enum(['expense', 'income']);
export type CategoryKind = z.infer<typeof categoryKindSchema>;

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Mã màu không hợp lệ');

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự'),
  kind: categoryKindSchema,
  icon: z.string().trim().min(1).max(50),
  color: hexColorSchema,
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên danh mục không được để trống').max(50, 'Tối đa 50 ký tự').optional(),
  icon: z.string().trim().min(1).max(50).optional(),
  color: hexColorSchema.optional(),
});

export interface CategoryDto {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  archivedAt: Date | null;
}
```

Create `src/features/categories/repository.ts`:
```ts
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/db';
import { categories, transactions } from '@/db/schema';
import type { CategoryDto, CategoryKind } from './schema';

export async function listCategoryRows(
  userId: string,
  options?: { kind?: CategoryKind; includeArchived?: boolean },
): Promise<CategoryDto[]> {
  const conditions = [eq(categories.userId, userId)];
  if (options?.kind) conditions.push(eq(categories.kind, options.kind));
  if (!options?.includeArchived) conditions.push(isNull(categories.archivedAt));

  const rows = await db
    .select()
    .from(categories)
    .where(and(...conditions))
    .orderBy(asc(categories.createdAt));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    icon: r.icon,
    color: r.color,
    archivedAt: r.archivedAt,
  }));
}

export async function findCategoryById(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .limit(1);
  return row ?? null;
}

export async function insertCategory(
  userId: string,
  data: { name: string; kind: CategoryKind; icon: string; color: string },
): Promise<CategoryDto> {
  const [row] = await db
    .insert(categories)
    .values({ userId, ...data })
    .returning();
  return {
    id: row!.id,
    name: row!.name,
    kind: row!.kind,
    icon: row!.icon,
    color: row!.color,
    archivedAt: row!.archivedAt,
  };
}

export async function updateCategoryRow(
  userId: string,
  id: string,
  data: Partial<{ name: string; icon: string; color: string; archivedAt: Date | null }>,
): Promise<CategoryDto | null> {
  const [row] = await db
    .update(categories)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .returning();
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    icon: row.icon,
    color: row.color,
    archivedAt: row.archivedAt,
  };
}

export async function countCategoryTransactions(userId: string, categoryId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<string>`COUNT(*)` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.categoryId, categoryId)));
  return Number(row?.count ?? 0);
}

export async function deleteCategoryRow(userId: string, id: string): Promise<boolean> {
  const deleted = await db
    .delete(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .returning({ id: categories.id });
  return deleted.length > 0;
}
```

Create `src/features/categories/service.ts`:
```ts
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  type CategoryDto,
  type CategoryKind,
  createCategorySchema,
  updateCategorySchema,
} from './schema';

function isUniqueViolation(error: unknown): boolean {
  const pgErr = error as { code?: string; cause?: { code?: string } };
  return pgErr?.code === '23505' || pgErr?.cause?.code === '23505';
}

export async function listCategories(
  userId: string,
  options?: { kind?: CategoryKind; includeArchived?: boolean },
): Promise<CategoryDto[]> {
  return repo.listCategoryRows(userId, options);
}

export async function createCategory(userId: string, rawInput: unknown): Promise<CategoryDto> {
  const input = createCategorySchema.parse(rawInput);
  try {
    return await repo.insertCategory(userId, input);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại danh mục có tên này.');
    }
    throw error;
  }
}

export async function updateCategory(
  userId: string,
  id: string,
  rawInput: unknown,
): Promise<CategoryDto> {
  const input = updateCategorySchema.parse(rawInput);
  const existing = await repo.findCategoryById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  try {
    return (await repo.updateCategoryRow(userId, id, input))!;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('CONFLICT', 'Đã tồn tại danh mục có tên này.');
    }
    throw error;
  }
}

export async function archiveCategory(userId: string, id: string): Promise<void> {
  const existing = await repo.findCategoryById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  await repo.updateCategoryRow(userId, id, { archivedAt: new Date() });
}

export async function deleteCategory(userId: string, id: string): Promise<void> {
  const existing = await repo.findCategoryById(userId, id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  }
  const txCount = await repo.countCategoryTransactions(userId, id);
  if (txCount > 0) {
    throw new AppError(
      'CONFLICT',
      'Danh mục đã có giao dịch nên không thể xóa. Hãy chọn lưu trữ (ẩn).',
    );
  }
  await repo.deleteCategoryRow(userId, id);
}
```

Create `src/features/categories/actions.ts`:
```ts
'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { CategoryDto } from './schema';
import * as service from './service';

function revalidateCategoryPaths() {
  revalidatePath('/categories');
  revalidatePath('/transactions');
  revalidatePath('/reports');
  revalidatePath('/');
}

export async function createCategoryAction(input: unknown): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.createCategory(userId, input);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateCategoryAction(
  id: string,
  input: unknown,
): Promise<ActionResult<CategoryDto>> {
  try {
    const userId = await requireSessionUserId();
    const cat = await service.updateCategory(userId, id, input);
    revalidateCategoryPaths();
    return ok(cat);
  } catch (error) {
    return toActionError(error);
  }
}

export async function archiveCategoryAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.archiveCategory(userId, id);
    revalidateCategoryPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteCategory(userId, id);
    revalidateCategoryPaths();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}
```

- [ ] **Step 4: Run integration tests & typecheck**

Run: `pnpm typecheck; pnpm test:integration tests/integration/categories.integration.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/features/categories tests/integration/categories.integration.test.ts
git commit -m "feat: add categories schema, repository, service, and server actions"
```

---

### Task 6: Transactions Feature (Schema, Repository, Service, Actions)

**Files:**
- Create: `src/features/transactions/schema.ts`, `src/features/transactions/repository.ts`, `src/features/transactions/service.ts`, `src/features/transactions/actions.ts`
- Test: `tests/integration/transactions.integration.test.ts`

**Interfaces:**
- Consumes: `db`, `transactions`, `wallets`, `categories` (Task 1), `AppError`, `MAX_AMOUNT`, `ok`, `toActionError` (Task 2), `requireSessionUserId` (Task 3), `findWalletById` (Task 4), `findCategoryById` (Task 5)
- Produces:
  - `TransactionDto`, `TransactionType`, `ListTransactionsResult`, `transactionInputSchema`, `listTransactionsQuerySchema` from `src/features/transactions/schema.ts`
  - `listTransactions(userId, query?)`, `getLastUsedWalletId(userId)`, `createTransaction(userId, input)`, `updateTransaction(userId, id, input)`, `deleteTransaction(userId, id)` from `src/features/transactions/service.ts`
  - `createTransactionAction`, `updateTransactionAction`, `deleteTransactionAction`, `loadMoreTransactionsAction` from `src/features/transactions/actions.ts`

- [ ] **Step 1: Write failing integration tests for transactions service**

Create `tests/integration/transactions.integration.test.ts`:
```ts
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb } from '@/db';
import { archiveCategory, createCategory } from '@/features/categories/service';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from '@/features/transactions/service';
import { archiveWallet, createWallet, listWallets } from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('transactions service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('creates, updates, deletes transactions and keeps wallet balances accurate', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 1_000_000 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const expCat = await createCategory(u1, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });

    const tx = await createTransaction(u1, {
      type: 'expense',
      amount: 100_000,
      walletId: w1.id,
      categoryId: expCat.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
      note: 'Bún bò',
    });

    await updateTransaction(u1, tx.id, {
      type: 'expense',
      amount: 150_000,
      walletId: w1.id,
      categoryId: expCat.id,
      occurredAt: new Date('2026-04-01T10:00:00Z'),
      note: 'Bún bò + cà phê',
    });

    await createTransaction(u1, {
      type: 'transfer',
      amount: 200_000,
      walletId: w1.id,
      toWalletId: w2.id,
      occurredAt: new Date('2026-04-02T10:00:00Z'),
    });

    let balances = new Map((await listWallets(u1)).map((w) => [w.id, w.balance]));
    expect(balances.get(w1.id)).toBe(650_000);
    expect(balances.get(w2.id)).toBe(200_000);

    await deleteTransaction(u1, tx.id);
    balances = new Map((await listWallets(u1)).map((w) => [w.id, w.balance]));
    expect(balances.get(w1.id)).toBe(800_000);
  });

  it('blocks cross-user IDOR, mismatched category kind, same-wallet transfer, and archived refs', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u2, { name: 'Other', type: 'bank', openingBalance: 0 });
    const incCat = await createCategory(u1, { name: 'Lương', kind: 'income', icon: 'briefcase', color: '#16a34a' });
    const expCat = await createCategory(u1, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });

    // Cross-user walletId -> NOT_FOUND
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w2.id,
        categoryId: expCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    // Income category on expense -> VALIDATION
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w1.id,
        categoryId: incCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });

    // Transfer to same wallet -> Zod VALIDATION
    await expect(
      createTransaction(u1, {
        type: 'transfer',
        amount: 50_000,
        walletId: w1.id,
        toWalletId: w1.id,
        occurredAt: new Date(),
      }),
    ).rejects.toThrow();

    // Archived wallet/category rejected on create
    await archiveWallet(u1, w1.id);
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w1.id,
        categoryId: expCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });

    const w1Active = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    await archiveCategory(u1, expCat.id);
    await expect(
      createTransaction(u1, {
        type: 'expense',
        amount: 50_000,
        walletId: w1Active.id,
        categoryId: expCat.id,
        occurredAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('paginates with cursor in descending occurredAt order', async () => {
    const u1 = await createTestUser('u1');
    const w1 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const c1 = await createCategory(u1, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });

    for (let i = 1; i <= 5; i++) {
      await createTransaction(u1, {
        type: 'expense',
        amount: i * 10_000,
        walletId: w1.id,
        categoryId: c1.id,
        occurredAt: new Date(`2026-04-0${i}T10:00:00Z`),
      });
    }

    const page1 = await listTransactions(u1, { limit: 2 });
    expect(page1.items.map((t) => t.amount)).toEqual([50_000, 40_000]);
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await listTransactions(u1, { limit: 2, cursor: page1.nextCursor! });
    expect(page2.items.map((t) => t.amount)).toEqual([30_000, 20_000]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:integration tests/integration/transactions.integration.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `schema.ts`, `repository.ts`, `service.ts`, `actions.ts`**

Create `src/features/transactions/schema.ts`:
```ts
import { z } from 'zod';
import { MAX_AMOUNT } from '@/lib/money';

export const transactionTypeSchema = z.enum(['expense', 'income', 'transfer']);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

const baseFields = {
  amount: z
    .number()
    .int('Số tiền phải là số nguyên')
    .min(1, 'Số tiền phải lớn hơn 0')
    .max(MAX_AMOUNT, 'Số tiền vượt quá giới hạn'),
  walletId: z.string().uuid('Ví không hợp lệ'),
  occurredAt: z.coerce.date(),
  note: z.string().trim().max(255, 'Ghi chú tối đa 255 ký tự').optional().nullable(),
};

export const transactionInputSchema = z.discriminatedUnion('type', [
  z.object({
    ...baseFields,
    type: z.literal('expense'),
    categoryId: z.string().uuid('Vui lòng chọn danh mục'),
  }),
  z.object({
    ...baseFields,
    type: z.literal('income'),
    categoryId: z.string().uuid('Vui lòng chọn nguồn thu nhập'),
  }),
  z
    .object({
      ...baseFields,
      type: z.literal('transfer'),
      toWalletId: z.string().uuid('Vui lòng chọn ví đích'),
    })
    .refine((d) => d.walletId !== d.toWalletId, {
      message: 'Ví đích phải khác ví nguồn',
      path: ['toWalletId'],
    }),
]);

export type TransactionInput = z.infer<typeof transactionInputSchema>;

export const listTransactionsQuerySchema = z.object({
  start: z.coerce.date().optional(),
  end: z.coerce.date().optional(),
  walletId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  type: transactionTypeSchema.optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

export type ListTransactionsQuery = z.input<typeof listTransactionsQuerySchema>;

export interface TransactionDto {
  id: string;
  type: TransactionType;
  amount: number;
  walletId: string;
  walletName: string;
  toWalletId: string | null;
  toWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  occurredAt: Date;
  note: string | null;
}

export interface ListTransactionsResult {
  items: TransactionDto[];
  nextCursor: string | null;
}
```

Create `src/features/transactions/repository.ts`:
```ts
import { and, desc, eq, gte, lt, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/db';
import { categories, transactions, wallets } from '@/db/schema';
import type { ListTransactionsResult, TransactionDto, TransactionType } from './schema';

const toWallets = alias(wallets, 'to_wallets');

function encodeCursor(occurredAt: Date, id: string): string {
  return `${occurredAt.toISOString()}|${id}`;
}

function decodeCursor(cursor: string): { occurredAt: Date; id: string } | null {
  const [iso, id] = cursor.split('|');
  if (!iso || !id) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return { occurredAt: date, id };
}

export async function listTransactionRows(
  userId: string,
  filters: {
    start?: Date;
    end?: Date;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
    cursor?: string;
    limit: number;
  },
): Promise<ListTransactionsResult> {
  const conditions = [eq(transactions.userId, userId)];
  if (filters.start) conditions.push(gte(transactions.occurredAt, filters.start));
  if (filters.end) conditions.push(lt(transactions.occurredAt, filters.end));
  if (filters.walletId) {
    conditions.push(
      or(eq(transactions.walletId, filters.walletId), eq(transactions.toWalletId, filters.walletId))!,
    );
  }
  if (filters.categoryId) conditions.push(eq(transactions.categoryId, filters.categoryId));
  if (filters.type) conditions.push(eq(transactions.type, filters.type));

  if (filters.cursor) {
    const parsed = decodeCursor(filters.cursor);
    if (parsed) {
      conditions.push(
        or(
          lt(transactions.occurredAt, parsed.occurredAt),
          and(eq(transactions.occurredAt, parsed.occurredAt), lt(transactions.id, parsed.id)),
        )!,
      );
    }
  }

  const rows = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      walletId: transactions.walletId,
      walletName: wallets.name,
      toWalletId: transactions.toWalletId,
      toWalletName: toWallets.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
      occurredAt: transactions.occurredAt,
      note: transactions.note,
    })
    .from(transactions)
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .leftJoin(toWallets, eq(transactions.toWalletId, toWallets.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .limit(filters.limit + 1);

  const hasMore = rows.length > filters.limit;
  const sliced = hasMore ? rows.slice(0, filters.limit) : rows;
  const last = sliced[sliced.length - 1];

  return {
    items: sliced,
    nextCursor: hasMore && last ? encodeCursor(last.occurredAt, last.id) : null,
  };
}

export async function findTransactionDtoById(
  userId: string,
  id: string,
): Promise<TransactionDto | null> {
  const [row] = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      walletId: transactions.walletId,
      walletName: wallets.name,
      toWalletId: transactions.toWalletId,
      toWalletName: toWallets.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
      occurredAt: transactions.occurredAt,
      note: transactions.note,
    })
    .from(transactions)
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .leftJoin(toWallets, eq(transactions.toWalletId, toWallets.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .limit(1);
  return row ?? null;
}

export async function findLastUsedWalletId(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ walletId: transactions.walletId })
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .orderBy(desc(transactions.createdAt))
    .limit(1);
  return row?.walletId ?? null;
}

export async function insertTransaction(
  userId: string,
  values: {
    type: TransactionType;
    amount: number;
    walletId: string;
    toWalletId: string | null;
    categoryId: string | null;
    occurredAt: Date;
    note: string | null;
  },
): Promise<string> {
  const [row] = await db
    .insert(transactions)
    .values({ userId, ...values })
    .returning({ id: transactions.id });
  return row!.id;
}

export async function updateTransactionRow(
  userId: string,
  id: string,
  values: {
    type: TransactionType;
    amount: number;
    walletId: string;
    toWalletId: string | null;
    categoryId: string | null;
    occurredAt: Date;
    note: string | null;
  },
): Promise<boolean> {
  const rows = await db
    .update(transactions)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .returning({ id: transactions.id });
  return rows.length > 0;
}

export async function deleteTransactionRow(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .returning({ id: transactions.id });
  return rows.length > 0;
}
```

Create `src/features/transactions/service.ts`:
```ts
import { findCategoryById } from '@/features/categories/repository';
import { findWalletById } from '@/features/wallets/repository';
import { AppError } from '@/lib/result';
import * as repo from './repository';
import {
  type ListTransactionsQuery,
  type ListTransactionsResult,
  listTransactionsQuerySchema,
  type TransactionDto,
  type TransactionInput,
  transactionInputSchema,
} from './schema';

async function validateReferences(
  userId: string,
  input: TransactionInput,
  requireActive: boolean,
) {
  const wallet = await findWalletById(userId, input.walletId);
  if (!wallet) throw new AppError('NOT_FOUND', 'Không tìm thấy ví nguồn.');
  if (requireActive && wallet.archivedAt) {
    throw new AppError('VALIDATION', 'Ví nguồn đã được lưu trữ.');
  }

  if (input.type === 'transfer') {
    const toWallet = await findWalletById(userId, input.toWalletId);
    if (!toWallet) throw new AppError('NOT_FOUND', 'Không tìm thấy ví đích.');
    if (requireActive && toWallet.archivedAt) {
      throw new AppError('VALIDATION', 'Ví đích đã được lưu trữ.');
    }
    return { toWalletId: input.toWalletId, categoryId: null };
  }

  const category = await findCategoryById(userId, input.categoryId);
  if (!category) throw new AppError('NOT_FOUND', 'Không tìm thấy danh mục.');
  if (category.kind !== input.type) {
    throw new AppError('VALIDATION', 'Loại danh mục không khớp với loại giao dịch.');
  }
  if (requireActive && category.archivedAt) {
    throw new AppError('VALIDATION', 'Danh mục đã được lưu trữ.');
  }
  return { toWalletId: null, categoryId: input.categoryId };
}

export async function listTransactions(
  userId: string,
  rawQuery?: ListTransactionsQuery,
): Promise<ListTransactionsResult> {
  const query = listTransactionsQuerySchema.parse(rawQuery ?? {});
  return repo.listTransactionRows(userId, query);
}

export async function getLastUsedWalletId(userId: string): Promise<string | null> {
  return repo.findLastUsedWalletId(userId);
}

export async function createTransaction(
  userId: string,
  rawInput: unknown,
): Promise<TransactionDto> {
  const input = transactionInputSchema.parse(rawInput);
  const refs = await validateReferences(userId, input, true);
  const id = await repo.insertTransaction(userId, {
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId: refs.toWalletId,
    categoryId: refs.categoryId,
    occurredAt: input.occurredAt,
    note: input.note?.trim() || null,
  });
  return (await repo.findTransactionDtoById(userId, id))!;
}

export async function updateTransaction(
  userId: string,
  id: string,
  rawInput: unknown,
): Promise<TransactionDto> {
  const existing = await repo.findTransactionDtoById(userId, id);
  if (!existing) throw new AppError('NOT_FOUND', 'Không tìm thấy giao dịch.');

  const input = transactionInputSchema.parse(rawInput);
  const refs = await validateReferences(userId, input, false);
  await repo.updateTransactionRow(userId, id, {
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId: refs.toWalletId,
    categoryId: refs.categoryId,
    occurredAt: input.occurredAt,
    note: input.note?.trim() || null,
  });
  return (await repo.findTransactionDtoById(userId, id))!;
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  const deleted = await repo.deleteTransactionRow(userId, id);
  if (!deleted) throw new AppError('NOT_FOUND', 'Không tìm thấy giao dịch.');
}
```

Create `src/features/transactions/actions.ts`:
```ts
'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, ok, toActionError } from '@/lib/result';
import { requireSessionUserId } from '@/lib/session';
import type { ListTransactionsQuery, ListTransactionsResult, TransactionDto } from './schema';
import * as service from './service';

function revalidateAll() {
  revalidatePath('/');
  revalidatePath('/transactions');
  revalidatePath('/wallets');
  revalidatePath('/reports');
}

export async function createTransactionAction(
  input: unknown,
): Promise<ActionResult<TransactionDto>> {
  try {
    const userId = await requireSessionUserId();
    const tx = await service.createTransaction(userId, input);
    revalidateAll();
    return ok(tx);
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateTransactionAction(
  id: string,
  input: unknown,
): Promise<ActionResult<TransactionDto>> {
  try {
    const userId = await requireSessionUserId();
    const tx = await service.updateTransaction(userId, id, input);
    revalidateAll();
    return ok(tx);
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteTransactionAction(id: string): Promise<ActionResult<null>> {
  try {
    const userId = await requireSessionUserId();
    await service.deleteTransaction(userId, id);
    revalidateAll();
    return ok(null);
  } catch (error) {
    return toActionError(error);
  }
}

export async function loadMoreTransactionsAction(
  query: ListTransactionsQuery,
): Promise<ActionResult<ListTransactionsResult>> {
  try {
    const userId = await requireSessionUserId();
    const result = await service.listTransactions(userId, query);
    return ok(result);
  } catch (error) {
    return toActionError(error);
  }
}
```

- [ ] **Step 4: Run integration tests & typecheck**

Run: `pnpm typecheck; pnpm test:integration tests/integration/transactions.integration.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/features/transactions tests/integration/transactions.integration.test.ts
git commit -m "feat: add transactions schema, repository, service, and server actions"
```

---

### Task 7: Reports & Analytics Feature (Schema, Repository, Service)

**Files:**
- Create: `src/features/reports/schema.ts`, `src/features/reports/repository.ts`, `src/features/reports/service.ts`
- Test: `tests/integration/reports.integration.test.ts`

**Interfaces:**
- Consumes: `db`, `transactions`, `categories`, `wallets` (Task 1), `getPeriodRange`, `APP_TIMEZONE` (Task 2), `allocatePercentages`, `calcChangePercent`, `calcSavingsRate` (Task 2)
- Produces:
  - `ReportFilter`, `ReportData`, `CategoryBreakdownItem`, `TrendPoint`, `TopExpenseItem` from `src/features/reports/schema.ts`
  - `getReportData(userId, rawFilter?, now?)` from `src/features/reports/service.ts`

- [ ] **Step 1: Write failing integration tests for reports service**

Create `tests/integration/reports.integration.test.ts`:
```ts
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDb } from '@/db';
import { createCategory } from '@/features/categories/service';
import { getReportData } from '@/features/reports/service';
import { createTransaction } from '@/features/transactions/service';
import { createWallet } from '@/features/wallets/service';
import { createTestUser, resetTestDb } from '../helpers/db';

describe('reports service', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it('excludes transfers, respects Asia/Ho_Chi_Minh month boundary, groups <3% into Khác, and sums to 100%', async () => {
    const u1 = await createTestUser('u1');
    const u2 = await createTestUser('u2');

    const w1 = await createWallet(u1, { name: 'VCB', type: 'bank', openingBalance: 0 });
    const w2 = await createWallet(u1, { name: 'Tiền mặt', type: 'cash', openingBalance: 0 });
    const wU2 = await createWallet(u2, { name: 'Other', type: 'cash', openingBalance: 0 });

    const catSalary = await createCategory(u1, { name: 'Lương', kind: 'income', icon: 'briefcase', color: '#16a34a' });
    const catFood = await createCategory(u1, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });
    const catShop = await createCategory(u1, { name: 'Mua sắm', kind: 'expense', icon: 'shopping-bag', color: '#f97316' });
    const catTiny = await createCategory(u1, { name: 'Lặt vặt', kind: 'expense', icon: 'tag', color: '#64748b' });
    const catU2 = await createCategory(u2, { name: 'Ăn uống', kind: 'expense', icon: 'utensils', color: '#ef4444' });

    // March 2026 transactions (+07:00)
    await createTransaction(u1, {
      type: 'income',
      amount: 10_000_000,
      walletId: w1.id,
      categoryId: catSalary.id,
      occurredAt: new Date('2026-03-05T03:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 6_000_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-03-10T05:00:00Z'),
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 3_800_000,
      walletId: w1.id,
      categoryId: catShop.id,
      occurredAt: new Date('2026-03-31T16:30:00Z'), // 23:30 +07:00 Mar 31 -> IN March
    });
    await createTransaction(u1, {
      type: 'expense',
      amount: 200_000, // 2% -> grouped into Khác on chart
      walletId: w2.id,
      categoryId: catTiny.id,
      occurredAt: new Date('2026-03-15T05:00:00Z'),
    });
    // Transfer should NOT be counted in income or expense
    await createTransaction(u1, {
      type: 'transfer',
      amount: 2_000_000,
      walletId: w1.id,
      toWalletId: w2.id,
      occurredAt: new Date('2026-03-12T05:00:00Z'),
    });
    // Apr 1 00:30 +07:00 -> NOT in March
    await createTransaction(u1, {
      type: 'expense',
      amount: 999_000,
      walletId: w1.id,
      categoryId: catFood.id,
      occurredAt: new Date('2026-03-31T17:30:00Z'),
    });
    // User 2 transaction -> isolated
    await createTransaction(u2, {
      type: 'expense',
      amount: 5_000_000,
      walletId: wU2.id,
      categoryId: catU2.id,
      occurredAt: new Date('2026-03-10T05:00:00Z'),
    });

    const report = await getReportData(u1, { preset: 'this_month' }, new Date('2026-03-20T05:00:00Z'));

    expect(report.summary.income).toBe(10_000_000);
    expect(report.summary.expense).toBe(10_000_000);
    expect(report.summary.net).toBe(0);
    expect(report.summary.savingsRate).toBe(0);
    expect(report.summary.expenseChangePercent).toBeNull(); // prev month was 0

    expect(report.expenseByCategory).toHaveLength(3);
    const totalPct = report.expenseByCategory.reduce((s, c) => s + c.percent, 0);
    expect(Math.round(totalPct * 10) / 10).toBe(100.0);

    // Chart slices group <3% item into 'Khác'
    const otherSlice = report.expenseChartSlices.find((s) => s.categoryId === '__other__');
    expect(otherSlice?.amount).toBe(200_000);
    expect(otherSlice?.percent).toBe(2.0);
  });

  it('returns null savingsRate when income is 0', async () => {
    const u1 = await createTestUser('u1');
    const report = await getReportData(u1, { preset: 'this_month' }, new Date('2026-03-20T05:00:00Z'));
    expect(report.summary.savingsRate).toBeNull();
    expect(report.summary.incomeChangePercent).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:integration tests/integration/reports.integration.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `schema.ts`, `repository.ts`, `service.ts`**

Create `src/features/reports/schema.ts`:
```ts
import { z } from 'zod';

export const periodPresetSchema = z.enum([
  'this_month',
  'last_month',
  'last_3_months',
  'last_6_months',
  'this_year',
  'custom',
]);

export const reportFilterSchema = z.object({
  preset: periodPresetSchema.default('this_month'),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  walletId: z.string().uuid().optional(),
});

export type ReportFilter = z.input<typeof reportFilterSchema>;

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  count: number;
  percent: number;
}

export interface TopExpenseItem {
  id: string;
  amount: number;
  occurredAt: Date;
  note: string | null;
  categoryName: string;
  categoryColor: string;
  walletName: string;
}

export interface TrendPoint {
  bucket: string; // YYYY-MM-DD or YYYY-MM
  income: number;
  expense: number;
}

export interface ReportData {
  granularity: 'day' | 'month';
  start: Date;
  end: Date;
  summary: {
    income: number;
    expense: number;
    net: number;
    savingsRate: number | null;
    incomeChangePercent: number | null;
    expenseChangePercent: number | null;
    netChangePercent: number | null;
  };
  expenseByCategory: CategoryBreakdownItem[];
  expenseChartSlices: CategoryBreakdownItem[];
  topCategories: CategoryBreakdownItem[];
  topExpenses: TopExpenseItem[];
  incomeByCategory: CategoryBreakdownItem[];
  trend: TrendPoint[];
}
```

Create `src/features/reports/repository.ts`:
```ts
import { and, desc, eq, gte, lt, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import { categories, transactions, wallets } from '@/db/schema';
import { APP_TIMEZONE } from '@/lib/date';
import type { TopExpenseItem, TrendPoint } from './schema';

function baseScope(userId: string, start: Date, end: Date, walletId?: string) {
  const conds = [
    eq(transactions.userId, userId),
    ne(transactions.type, 'transfer'),
    gte(transactions.occurredAt, start),
    lt(transactions.occurredAt, end),
  ];
  if (walletId) conds.push(eq(transactions.walletId, walletId));
  return and(...conds);
}

export async function getPeriodTotals(
  userId: string,
  start: Date,
  end: Date,
  walletId?: string,
): Promise<{ income: number; expense: number }> {
  const rows = await db
    .select({
      type: transactions.type,
      total: sql<string>`COALESCE(SUM(${transactions.amount}), 0)`,
    })
    .from(transactions)
    .where(baseScope(userId, start, end, walletId))
    .groupBy(transactions.type);

  let income = 0;
  let expense = 0;
  for (const r of rows) {
    if (r.type === 'income') income = Number(r.total);
    if (r.type === 'expense') expense = Number(r.total);
  }
  return { income, expense };
}

export async function getBreakdownByCategory(
  userId: string,
  kind: 'expense' | 'income',
  start: Date,
  end: Date,
  walletId?: string,
) {
  const rows = await db
    .select({
      categoryId: categories.id,
      name: categories.name,
      icon: categories.icon,
      color: categories.color,
      amount: sql<string>`SUM(${transactions.amount})`,
      count: sql<string>`COUNT(*)`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(baseScope(userId, start, end, walletId), eq(transactions.type, kind)))
    .groupBy(categories.id)
    .orderBy(desc(sql`SUM(${transactions.amount})`));

  return rows.map((r) => ({
    categoryId: r.categoryId,
    name: r.name,
    icon: r.icon,
    color: r.color,
    amount: Number(r.amount),
    count: Number(r.count),
  }));
}

export async function getTopExpenses(
  userId: string,
  start: Date,
  end: Date,
  walletId?: string,
  limit = 5,
): Promise<TopExpenseItem[]> {
  const rows = await db
    .select({
      id: transactions.id,
      amount: transactions.amount,
      occurredAt: transactions.occurredAt,
      note: transactions.note,
      categoryName: categories.name,
      categoryColor: categories.color,
      walletName: wallets.name,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .innerJoin(wallets, eq(transactions.walletId, wallets.id))
    .where(and(baseScope(userId, start, end, walletId), eq(transactions.type, 'expense')))
    .orderBy(desc(transactions.amount), desc(transactions.occurredAt))
    .limit(limit);

  return rows;
}

export async function getTrendSeries(
  userId: string,
  start: Date,
  end: Date,
  granularity: 'day' | 'month',
  walletId?: string,
): Promise<TrendPoint[]> {
  const fmt = granularity === 'day' ? 'YYYY-MM-DD' : 'YYYY-MM';
  const bucketExpr = sql<string>`to_char(date_trunc(${sql.raw(`'${granularity}'`)}, ${transactions.occurredAt} AT TIME ZONE ${APP_TIMEZONE}), ${fmt})`;

  const rows = await db
    .select({
      bucket: bucketExpr,
      income: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)`,
      expense: sql<string>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)`,
    })
    .from(transactions)
    .where(baseScope(userId, start, end, walletId))
    .groupBy(bucketExpr)
    .orderBy(bucketExpr);

  return rows.map((r) => ({
    bucket: r.bucket,
    income: Number(r.income),
    expense: Number(r.expense),
  }));
}
```

Create `src/features/reports/service.ts`:
```ts
import { getPeriodRange } from '@/lib/date';
import { allocatePercentages, calcChangePercent, calcSavingsRate } from '@/lib/percent';
import * as repo from './repository';
import {
  type CategoryBreakdownItem,
  type ReportData,
  type ReportFilter,
  reportFilterSchema,
} from './schema';

function attachPercents(
  rows: { categoryId: string; name: string; icon: string; color: string; amount: number; count: number }[],
): CategoryBreakdownItem[] {
  const pctMap = allocatePercentages(rows.map((r) => ({ id: r.categoryId, amount: r.amount })));
  return rows.map((r) => ({
    ...r,
    percent: pctMap.get(r.categoryId) ?? 0,
  }));
}

function groupSmallSlices(items: CategoryBreakdownItem[], threshold = 3): CategoryBreakdownItem[] {
  const major: CategoryBreakdownItem[] = [];
  let otherAmount = 0;
  let otherCount = 0;
  let otherPercentTenths = 0;

  for (const item of items) {
    if (item.percent < threshold) {
      otherAmount += item.amount;
      otherCount += item.count;
      otherPercentTenths += Math.round(item.percent * 10);
    } else {
      major.push(item);
    }
  }

  if (otherAmount > 0) {
    major.push({
      categoryId: '__other__',
      name: 'Khác',
      icon: 'more-horizontal',
      color: '#94a3b8',
      amount: otherAmount,
      count: otherCount,
      percent: otherPercentTenths / 10,
    });
  }
  return major;
}

export async function getReportData(
  userId: string,
  rawFilter?: ReportFilter,
  now: Date = new Date(),
): Promise<ReportData> {
  const filter = reportFilterSchema.parse(rawFilter ?? {});
  const range = getPeriodRange(
    filter.preset,
    now,
    filter.from && filter.to ? { from: filter.from, to: filter.to } : undefined,
  );

  const [curr, prev, expRows, incRows, topExpenses, trend] = await Promise.all([
    repo.getPeriodTotals(userId, range.start, range.end, filter.walletId),
    repo.getPeriodTotals(userId, range.prevStart, range.prevEnd, filter.walletId),
    repo.getBreakdownByCategory(userId, 'expense', range.start, range.end, filter.walletId),
    repo.getBreakdownByCategory(userId, 'income', range.start, range.end, filter.walletId),
    repo.getTopExpenses(userId, range.start, range.end, filter.walletId, 5),
    repo.getTrendSeries(userId, range.start, range.end, range.granularity, filter.walletId),
  ]);

  const net = curr.income - curr.expense;
  const prevNet = prev.income - prev.expense;
  const expenseByCategory = attachPercents(expRows);
  const incomeByCategory = attachPercents(incRows);

  return {
    granularity: range.granularity,
    start: range.start,
    end: range.end,
    summary: {
      income: curr.income,
      expense: curr.expense,
      net,
      savingsRate: calcSavingsRate(curr.income, curr.expense),
      incomeChangePercent: calcChangePercent(curr.income, prev.income),
      expenseChangePercent: calcChangePercent(curr.expense, prev.expense),
      netChangePercent: calcChangePercent(net, prevNet),
    },
    expenseByCategory,
    expenseChartSlices: groupSmallSlices(expenseByCategory, 3),
    topCategories: expenseByCategory.slice(0, 5),
    topExpenses,
    incomeByCategory,
    trend,
  };
}
```

- [ ] **Step 4: Run integration tests & typecheck**

Run: `pnpm typecheck; pnpm test:integration tests/integration/reports.integration.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/features/reports tests/integration/reports.integration.test.ts
git commit -m "feat: add reports & analytics repository and service"
```

---

### Task 8: App Shell, Error Boundaries & Quick-Add Transaction Sheet

**Files:**
- Create: `src/app/layout.tsx`, `src/app/not-found.tsx`
- Create: `src/app/(app)/layout.tsx`, `src/app/(app)/error.tsx`
- Create: `src/components/app-shell.tsx`, `src/components/empty-state.tsx`
- Create: `src/features/transactions/components/transaction-form-sheet.tsx`

**Interfaces:**
- Consumes: `requireSessionUserId` (Task 3), `listWallets` (Task 4), `listCategories` (Task 5), `getLastUsedWalletId`, `createTransactionAction`, `updateTransactionAction` (Task 6), `parseVndInput`, `formatVnd` (Task 2)
- Produces:
  - `AppShell` navigation wrapper (mobile bottom nav + floating `+` button, desktop sidebar)
  - `TransactionFormSheet` reusable modal/sheet for creating and editing transactions
  - `EmptyState` reusable empty state component

- [ ] **Step 1: Create root layout, not-found, error boundary, and EmptyState**

Create `src/app/layout.tsx`:
```tsx
import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import './globals.css';

export const metadata: Metadata = {
  title: 'Monetra — Quản lý tài chính cá nhân',
  description: 'Ghi chép chi tiêu, quản lý ví và phân tích dòng tiền cá nhân.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f766e',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
```

Create `src/app/not-found.tsx`:
```tsx
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 className="text-3xl font-bold text-slate-900">404</h1>
      <p className="mt-2 text-sm text-slate-600">Không tìm thấy trang bạn yêu cầu.</p>
      <Link
        href="/"
        className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
      >
        Về trang chủ
      </Link>
    </main>
  );
}
```

Create `src/app/(app)/error.tsx`:
```tsx
'use client';

export default function AppErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="mx-auto my-12 max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center">
      <h2 className="text-lg font-semibold text-slate-900">Không thể tải dữ liệu</h2>
      <p className="mt-1 text-sm text-slate-600">Đã xảy ra lỗi. Vui lòng thử lại.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
      >
        Thử lại
      </button>
    </div>
  );
}
```

Create `src/components/empty-state.tsx`:
```tsx
interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Create `TransactionFormSheet` (3 tabs, quick VND input, defaults)**

Create `src/features/transactions/components/transaction-form-sheet.tsx`:
```tsx
'use client';

import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { CategoryDto } from '@/features/categories/schema';
import { createTransactionAction, updateTransactionAction } from '@/features/transactions/actions';
import type { TransactionDto, TransactionType } from '@/features/transactions/schema';
import type { WalletDto } from '@/features/wallets/schema';
import { formatVnd, parseVndInput } from '@/lib/money';

interface TransactionFormSheetProps {
  open: boolean;
  onClose: () => void;
  wallets: WalletDto[];
  categories: CategoryDto[];
  defaultWalletId: string | null;
  editing?: TransactionDto | null;
}

function toLocalDateTimeInput(date: Date): string {
  const offsetMs = 7 * 60 * 60 * 1000;
  return new Date(date.getTime() + offsetMs).toISOString().slice(0, 16);
}

export function TransactionFormSheet({
  open,
  onClose,
  wallets,
  categories,
  defaultWalletId,
  editing,
}: TransactionFormSheetProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amountRaw, setAmountRaw] = useState('');
  const [walletId, setWalletId] = useState(defaultWalletId ?? wallets[0]?.id ?? '');
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => toLocalDateTimeInput(new Date()));
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredCategories = categories.filter((c) => c.kind === type);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editing) {
      setType(editing.type);
      setAmountRaw(String(editing.amount));
      setWalletId(editing.walletId);
      setToWalletId(editing.toWalletId ?? '');
      setCategoryId(editing.categoryId ?? '');
      setOccurredAt(toLocalDateTimeInput(new Date(editing.occurredAt)));
      setNote(editing.note ?? '');
    } else {
      setType('expense');
      setAmountRaw('');
      const fallbackWallet = defaultWalletId ?? wallets[0]?.id ?? '';
      setWalletId(fallbackWallet);
      setToWalletId(wallets.find((w) => w.id !== fallbackWallet)?.id ?? '');
      setCategoryId(categories.find((c) => c.kind === 'expense')?.id ?? '');
      setOccurredAt(toLocalDateTimeInput(new Date()));
      setNote('');
    }
  }, [open, editing, defaultWalletId, wallets, categories]);

  useEffect(() => {
    if (type !== 'transfer' && !filteredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCategories[0]?.id ?? '');
    }
  }, [type, filteredCategories, categoryId]);

  if (!open) return null;

  const parsedAmount = parseVndInput(amountRaw);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!parsedAmount) {
      setErrorMsg('Số tiền không hợp lệ (ví dụ: 50k, 1.2tr, 150000).');
      return;
    }

    setPending(true);
    try {
      const occurredIso = new Date(`${occurredAt}:00+07:00`).toISOString();
      const payload =
        type === 'transfer'
          ? { type, amount: parsedAmount, walletId, toWalletId, occurredAt: occurredIso, note }
          : { type, amount: parsedAmount, walletId, categoryId, occurredAt: occurredIso, note };

      const res = editing
        ? await updateTransactionAction(editing.id, payload)
        : await createTransactionAction(payload);

      if (!res.ok) {
        setErrorMsg(res.error.message);
        return;
      }
      toast.success(editing ? 'Đã cập nhật giao dịch.' : 'Đã lưu giao dịch.');
      onClose();
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editing ? 'Sửa giao dịch' : 'Thêm giao dịch'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center"
    >
      <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {editing ? 'Sửa giao dịch' : 'Thêm giao dịch'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div role="tablist" className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {([
            ['expense', 'Chi tiêu'],
            ['income', 'Thu nhập'],
            ['transfer', 'Chuyển ví'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={type === key}
              onClick={() => setType(key)}
              className={`rounded-lg py-2 text-sm font-medium transition ${
                type === key ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="tx-amount" className="block text-sm font-medium text-slate-700">
              Số tiền (hỗ trợ 50k, 1.2tr)
            </label>
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="Ví dụ: 50k"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-semibold focus:border-teal-600 focus:outline-none"
            />
            {parsedAmount && (
              <p className="mt-1 text-xs text-teal-700">= {formatVnd(parsedAmount)}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-wallet" className="block text-sm font-medium text-slate-700">
                {type === 'transfer' ? 'Từ ví' : 'Ví'}
              </label>
              <select
                id="tx-wallet"
                required
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label htmlFor="tx-to-wallet" className="block text-sm font-medium text-slate-700">
                  Đến ví
                </label>
                <select
                  id="tx-to-wallet"
                  required
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="tx-category" className="block text-sm font-medium text-slate-700">
                  {type === 'income' ? 'Nguồn thu' : 'Danh mục'}
                </label>
                <select
                  id="tx-category"
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-sm font-medium text-slate-700">
              Thời gian
            </label>
            <input
              id="tx-date"
              type="datetime-local"
              required
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tx-note" className="block text-sm font-medium text-slate-700">
              Ghi chú
            </label>
            <input
              id="tx-note"
              type="text"
              maxLength={255}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tùy chọn..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {pending ? 'Đang lưu...' : editing ? 'Cập nhật' : 'Lưu giao dịch'}
          </button>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `AppShell` and `(app)/layout.tsx`**

Create `src/components/app-shell.tsx`:
```tsx
'use client';

import { BarChart3, LayoutDashboard, ListOrdered, LogOut, Plus, Tags, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { CategoryDto } from '@/features/categories/schema';
import { TransactionFormSheet } from '@/features/transactions/components/transaction-form-sheet';
import type { WalletDto } from '@/features/wallets/schema';
import { authClient } from '@/lib/auth-client';

interface AppShellProps {
  children: React.ReactNode;
  wallets: WalletDto[];
  categories: CategoryDto[];
  defaultWalletId: string | null;
}

const NAV_ITEMS = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/transactions', label: 'Giao dịch', icon: ListOrdered },
  { href: '/reports', label: 'Báo cáo', icon: BarChart3 },
  { href: '/wallets', label: 'Ví', icon: Wallet },
];

export function AppShell({ children, wallets, categories, defaultWalletId }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);

  async function onSignOut() {
    await authClient.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:flex md:pb-0">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:flex md:flex-col">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="text-xl font-bold text-teal-700">Monetra</span>
        </div>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Thêm giao dịch
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 space-y-1 px-3">
          {[...NAV_ITEMS, { href: '/categories', label: 'Danh mục', icon: Tags }].map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  active ? 'bg-teal-50 text-teal-800' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 md:px-8 md:py-7">{children}</main>

      {/* Mobile floating add button */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        aria-label="Thêm giao dịch"
        className="fixed right-4 bottom-20 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg hover:bg-teal-800 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${
                active ? 'text-teal-700' : 'text-slate-600'
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <TransactionFormSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        wallets={wallets}
        categories={categories}
        defaultWalletId={defaultWalletId}
      />
    </div>
  );
}
```

Create `src/app/(app)/layout.tsx`:
```tsx
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { listCategories } from '@/features/categories/service';
import { getLastUsedWalletId } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { getSessionUserId } from '@/lib/session';

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [wallets, categories, defaultWalletId] = await Promise.all([
    listWallets(userId),
    listCategories(userId),
    getLastUsedWalletId(userId),
  ]);

  return (
    <AppShell wallets={wallets} categories={categories} defaultWalletId={defaultWalletId}>
      {children}
    </AppShell>
  );
}
```

- [ ] **Step 4: Run typecheck & lint**

Run: `pnpm typecheck; pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/app/layout.tsx src/app/not-found.tsx src/app/'(app)'/layout.tsx src/app/'(app)'/error.tsx src/components/ src/features/transactions/components/transaction-form-sheet.tsx
git commit -m "feat: add app shell, error boundaries, and quick-add transaction sheet"
```

---

### Task 9: Dashboard, Wallets & Categories Pages

**Files:**
- Create: `src/features/reports/components/expense-donut.tsx`
- Create: `src/app/(app)/page.tsx`, `src/app/(app)/loading.tsx`
- Create: `src/features/wallets/components/wallets-view.tsx`, `src/app/(app)/wallets/page.tsx`, `src/app/(app)/wallets/loading.tsx`
- Create: `src/features/categories/components/categories-view.tsx`, `src/app/(app)/categories/page.tsx`, `src/app/(app)/categories/loading.tsx`

**Interfaces:**
- Consumes: `listWallets` + actions (Task 4), `listCategories` + actions (Task 5), `listTransactions` (Task 6), `getReportData` (Task 7), `EmptyState` (Task 8)
- Produces:
  - `ExpenseDonut` reusable Recharts donut component (also used by Task 10 Reports page)
  - Working `/`, `/wallets`, `/categories` pages with loading skeletons, empty states, and CRUD dialogs

- [ ] **Step 1: Create reusable `ExpenseDonut` component**

Create `src/features/reports/components/expense-donut.tsx`:
```tsx
'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { CategoryBreakdownItem } from '@/features/reports/schema';
import { formatVnd } from '@/lib/money';

export function ExpenseDonut({ items }: { items: CategoryBreakdownItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="h-60 w-full" aria-label="Biểu đồ cơ cấu chi tiêu theo danh mục">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={items}
            dataKey="amount"
            nameKey="name"
            innerRadius={56}
            outerRadius={88}
            paddingAngle={2}
          >
            {items.map((entry) => (
              <Cell key={entry.categoryId} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number) => formatVnd(value)}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
```

- [ ] **Step 2: Create Dashboard page (`/`) and loading skeleton**

Create `src/app/(app)/loading.tsx`:
```tsx
export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-28 rounded-2xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-2xl bg-slate-200" />
        <div className="h-24 rounded-2xl bg-slate-200" />
        <div className="h-24 rounded-2xl bg-slate-200" />
      </div>
      <div className="h-64 rounded-2xl bg-slate-200" />
    </div>
  );
}
```

Create `src/app/(app)/page.tsx`:
```tsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState } from '@/components/empty-state';
import { ExpenseDonut } from '@/features/reports/components/expense-donut';
import { getReportData } from '@/features/reports/service';
import { listTransactions } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { formatDateVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { getSessionUserId } from '@/lib/session';

export default async function DashboardPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [wallets, report, recent] = await Promise.all([
    listWallets(userId),
    getReportData(userId, { preset: 'this_month' }),
    listTransactions(userId, { limit: 5 }),
  ]);

  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Tổng quan</h1>
      </header>

      <section className="rounded-2xl bg-teal-700 p-5 text-white shadow-sm">
        <p className="text-sm text-teal-100">Tổng số dư ({wallets.length} ví đang dùng)</p>
        <p className="mt-1 text-3xl font-bold">{formatVnd(totalBalance)}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Thu tháng này</p>
          <p className="mt-1 text-xl font-bold text-green-700">{formatVnd(report.summary.income)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Chi tháng này</p>
          <p className="mt-1 text-xl font-bold text-red-700">{formatVnd(report.summary.expense)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Chênh lệch</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{formatVnd(report.summary.net)}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Chi theo danh mục tháng này</h2>
            <Link href="/reports" className="text-sm font-medium text-teal-700 hover:underline">
              Xem báo cáo
            </Link>
          </div>
          {report.expenseChartSlices.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Chưa có khoản chi nào tháng này"
                description="Bấm nút + để ghi lại khoản chi đầu tiên của bạn."
              />
            </div>
          ) : (
            <>
              <ExpenseDonut items={report.expenseChartSlices} />
              <ul className="mt-2 space-y-2 text-sm">
                {report.expenseByCategory.slice(0, 5).map((item) => (
                  <li key={item.categoryId} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatVnd(item.amount)} ({item.percent}%)
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Giao dịch gần nhất</h2>
            <Link href="/transactions" className="text-sm font-medium text-teal-700 hover:underline">
              Xem tất cả
            </Link>
          </div>
          {recent.items.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Chưa có giao dịch"
                description="Các giao dịch gần nhất sẽ hiển thị tại đây."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {recent.items.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {tx.type === 'transfer'
                        ? `${tx.walletName} → ${tx.toWalletName}`
                        : tx.categoryName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateVi(tx.occurredAt)} · {tx.walletName}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      tx.type === 'income'
                        ? 'text-green-700'
                        : tx.type === 'expense'
                          ? 'text-red-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatVnd(tx.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create Wallets page (`/wallets`) and `WalletsView`**

Create `src/features/wallets/components/wallets-view.tsx`:
```tsx
'use client';

import { Archive, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import {
  archiveWalletAction,
  createWalletAction,
  deleteWalletAction,
  updateWalletAction,
} from '@/features/wallets/actions';
import type { WalletDto, WalletType } from '@/features/wallets/schema';
import { formatVnd } from '@/lib/money';

const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Tiền mặt',
  bank: 'Ngân hàng',
  ewallet: 'Ví điện tử',
  credit_card: 'Thẻ tín dụng',
};

export function WalletsView({ wallets }: { wallets: WalletDto[] }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WalletDto | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [pending, setPending] = useState(false);

  function openCreate() {
    setEditing(null);
    setName('');
    setType('bank');
    setOpeningBalance('0');
    setModalOpen(true);
  }

  function openEdit(w: WalletDto) {
    setEditing(w);
    setName(w.name);
    setType(w.type);
    setOpeningBalance(String(w.openingBalance));
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const payload = {
        name,
        type,
        openingBalance: Number(openingBalance.replace(/[.,\s]/g, '')) || 0,
      };
      const res = editing
        ? await updateWalletAction(editing.id, payload)
        : await createWalletAction(payload);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(editing ? 'Đã cập nhật ví.' : 'Đã thêm ví mới.');
      setModalOpen(false);
    } finally {
      setPending(false);
    }
  }

  async function onArchive(id: string) {
    if (!confirm('Lưu trữ ví này? Lịch sử giao dịch vẫn được giữ nguyên.')) return;
    const res = await archiveWalletAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã lưu trữ ví.');
  }

  async function onDelete(id: string) {
    if (!confirm('Xóa vĩnh viễn ví này?')) return;
    const res = await deleteWalletAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã xóa ví.');
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ví & tài khoản</h1>
          <Link href="/categories" className="text-sm font-medium text-teal-700 hover:underline md:hidden">
            Quản lý danh mục & nguồn thu →
          </Link>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Thêm ví
        </button>
      </header>

      {wallets.length === 0 ? (
        <EmptyState
          title="Chưa có ví nào"
          description="Tạo ví tiền mặt, ngân hàng hoặc ví điện tử để theo dõi số dư."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {wallets.map((w) => (
            <div key={w.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {WALLET_TYPE_LABELS[w.type]}
                  </span>
                  <h2 className="mt-2 text-lg font-semibold text-slate-900">{w.name}</h2>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(w)}
                    aria-label={`Sửa ${w.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onArchive(w.id)}
                    aria-label={`Lưu trữ ${w.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(w.id)}
                    aria-label={`Xóa ${w.name}`}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">{formatVnd(w.balance)}</p>
              <p className="mt-1 text-xs text-slate-500">Số dư đầu: {formatVnd(w.openingBalance)}</p>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {editing ? 'Sửa ví' : 'Thêm ví mới'}
            </h2>
            <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="w-name" className="block text-sm font-medium text-slate-700">
                  Tên ví
                </label>
                <input
                  id="w-name"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Vietcombank"
                />
              </div>
              <div>
                <label htmlFor="w-type" className="block text-sm font-medium text-slate-700">
                  Loại ví
                </label>
                <select
                  id="w-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as WalletType)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {Object.entries(WALLET_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="w-opening" className="block text-sm font-medium text-slate-700">
                  Số dư ban đầu (VND)
                </label>
                <input
                  id="w-opening"
                  type="number"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {pending ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
```

Create `src/app/(app)/wallets/page.tsx` and `loading.tsx`:
```tsx
import { redirect } from 'next/navigation';
import { WalletsView } from '@/features/wallets/components/wallets-view';
import { listWallets } from '@/features/wallets/service';
import { getSessionUserId } from '@/lib/session';

export default async function WalletsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const wallets = await listWallets(userId);
  return <WalletsView wallets={wallets} />;
}
```

Create `src/app/(app)/wallets/loading.tsx`:
```tsx
export default function WalletsLoading() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 animate-pulse">
      <div className="h-32 rounded-2xl bg-slate-200" />
      <div className="h-32 rounded-2xl bg-slate-200" />
    </div>
  );
}
```

- [ ] **Step 4: Create Categories page (`/categories`) and `CategoriesView`**

Create `src/features/categories/components/categories-view.tsx`:
```tsx
'use client';

import { Archive, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import {
  archiveCategoryAction,
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
} from '@/features/categories/actions';
import type { CategoryDto, CategoryKind } from '@/features/categories/schema';

const PRESET_COLORS = ['#ef4444', '#f97316', '#eab308', '#16a34a', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b'];

export function CategoriesView({ categories }: { categories: CategoryDto[] }) {
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#ef4444');
  const [pending, setPending] = useState(false);

  const visible = categories.filter((c) => c.kind === kind);

  function openCreate() {
    setEditing(null);
    setName('');
    setColor(kind === 'expense' ? '#ef4444' : '#16a34a');
    setModalOpen(true);
  }

  function openEdit(c: CategoryDto) {
    setEditing(c);
    setName(c.name);
    setColor(c.color);
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const res = editing
        ? await updateCategoryAction(editing.id, { name, color })
        : await createCategoryAction({ name, kind, icon: 'tag', color });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(editing ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục.');
      setModalOpen(false);
    } finally {
      setPending(false);
    }
  }

  async function onArchive(id: string) {
    if (!confirm('Lưu trữ danh mục này?')) return;
    const res = await archiveCategoryAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã lưu trữ danh mục.');
  }

  async function onDelete(id: string) {
    if (!confirm('Xóa vĩnh viễn danh mục này?')) return;
    const res = await deleteCategoryAction(id);
    if (!res.ok) toast.error(res.error.message);
    else toast.success('Đã xóa danh mục.');
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Danh mục & nguồn thu</h1>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Thêm mới
        </button>
      </header>

      <div role="tablist" className="inline-flex rounded-xl bg-slate-200/70 p-1">
        {([
          ['expense', 'Danh mục chi'],
          ['income', 'Nguồn thu nhập'],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium ${
              kind === k ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Chưa có danh mục" description="Thêm danh mục để phân loại giao dịch." />
      ) : (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {visible.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="h-4 w-4 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="text-sm font-medium text-slate-900">{c.name}</span>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => openEdit(c)} aria-label={`Sửa ${c.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onArchive(c.id)} aria-label={`Lưu trữ ${c.name}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <Archive className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onDelete(c.id)} aria-label={`Xóa ${c.name}`} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {editing ? 'Sửa danh mục' : kind === 'expense' ? 'Thêm danh mục chi' : 'Thêm nguồn thu'}
            </h2>
            <form onSubmit={onSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="c-name" className="block text-sm font-medium text-slate-700">
                  Tên
                </label>
                <input
                  id="c-name"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <span className="block text-sm font-medium text-slate-700">Màu sắc</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={`Chọn màu ${hex}`}
                      className={`h-7 w-7 rounded-full border-2 ${
                        color === hex ? 'border-slate-900 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                  Hủy
                </button>
                <button type="submit" disabled={pending} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {pending ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
```

Create `src/app/(app)/categories/page.tsx` and `loading.tsx`:
```tsx
import { redirect } from 'next/navigation';
import { CategoriesView } from '@/features/categories/components/categories-view';
import { listCategories } from '@/features/categories/service';
import { getSessionUserId } from '@/lib/session';

export default async function CategoriesPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const categories = await listCategories(userId);
  return <CategoriesView categories={categories} />;
}
```

Create `src/app/(app)/categories/loading.tsx`:
```tsx
export default function CategoriesLoading() {
  return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
}
```

- [ ] **Step 5: Run typecheck, lint & commit**

Run: `pnpm typecheck; pnpm lint`
Expected: PASS.

```powershell
git add src/features/reports/components/expense-donut.tsx src/app/'(app)'/page.tsx src/app/'(app)'/loading.tsx src/app/'(app)'/wallets src/app/'(app)'/categories src/features/wallets/components src/features/categories/components
git commit -m "feat: add Dashboard, Wallets, and Categories pages"
```

---

### Task 10: Transactions & Reports Pages

**Files:**
- Create: `src/features/transactions/components/transactions-view.tsx`, `src/app/(app)/transactions/page.tsx`, `src/app/(app)/transactions/loading.tsx`
- Create: `src/features/reports/components/trend-bar-chart.tsx`, `src/features/reports/components/reports-view.tsx`, `src/app/(app)/reports/page.tsx`, `src/app/(app)/reports/loading.tsx`

**Interfaces:**
- Consumes: `listTransactions`, `loadMoreTransactionsAction`, `deleteTransactionAction`, `TransactionFormSheet` (Tasks 6 & 8), `getReportData`, `ExpenseDonut` (Tasks 7 & 9), `listWallets`, `listCategories` (Tasks 4 & 5)
- Produces: Working `/transactions` (daily grouping, URL filters, cursor pagination, edit/delete) and `/reports` (period/wallet filters, summary with % change & savings rate, donut + clickable breakdown table, top 5 categories & expenses, trend chart, income sources).

- [ ] **Step 1: Create `TransactionsView` and `/transactions` page**

Create `src/features/transactions/components/transactions-view.tsx`:
```tsx
'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import type { CategoryDto } from '@/features/categories/schema';
import { deleteTransactionAction, loadMoreTransactionsAction } from '@/features/transactions/actions';
import type { TransactionDto, TransactionType } from '@/features/transactions/schema';
import type { WalletDto } from '@/features/wallets/schema';
import { formatDateVi } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { TransactionFormSheet } from './transaction-form-sheet';

interface TransactionsViewProps {
  initialItems: TransactionDto[];
  initialCursor: string | null;
  wallets: WalletDto[];
  categories: CategoryDto[];
  filters: {
    month?: string;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
  };
}

export function TransactionsView({
  initialItems,
  initialCursor,
  wallets,
  categories,
  filters,
}: TransactionsViewProps) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [editing, setEditing] = useState<TransactionDto | null>(null);

  function updateFilter(key: string, value: string) {
    const params = new URLSearchParams();
    const next = { ...filters, [key]: value || undefined };
    if (next.month) params.set('month', next.month);
    if (next.walletId) params.set('walletId', next.walletId);
    if (next.categoryId) params.set('categoryId', next.categoryId);
    if (next.type) params.set('type', next.type);
    router.push(`/transactions?${params.toString()}`);
  }

  async function onLoadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      let start: string | undefined;
      let end: string | undefined;
      if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
        const [y, m] = filters.month.split('-').map(Number);
        const startDate = new Date(Date.UTC(y!, m! - 1, 1) - 7 * 3600_000);
        const endDate = new Date(Date.UTC(y!, m!, 1) - 7 * 3600_000);
        start = startDate.toISOString();
        end = endDate.toISOString();
      }
      const res = await loadMoreTransactionsAction({
        start,
        end,
        walletId: filters.walletId,
        categoryId: filters.categoryId,
        type: filters.type,
        cursor,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setItems((prev) => [...prev, ...res.data.items]);
      setCursor(res.data.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  async function onDelete(id: string) {
    if (!confirm('Xóa giao dịch này?')) return;
    const res = await deleteTransactionAction(id);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((t) => t.id !== id));
    toast.success('Đã xóa giao dịch.');
  }

  // Group by formatted local date dd/MM/yyyy
  const groups = new Map<string, { items: TransactionDto[]; net: number }>();
  for (const tx of items) {
    const key = formatDateVi(new Date(tx.occurredAt));
    const entry = groups.get(key) ?? { items: [], net: 0 };
    entry.items.push(tx);
    if (tx.type === 'income') entry.net += tx.amount;
    if (tx.type === 'expense') entry.net -= tx.amount;
    groups.set(key, entry);
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Giao dịch</h1>
      </header>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <input
          type="month"
          aria-label="Lọc theo tháng"
          value={filters.month ?? ''}
          onChange={(e) => updateFilter('month', e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          aria-label="Lọc theo ví"
          value={filters.walletId ?? ''}
          onChange={(e) => updateFilter('walletId', e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc theo danh mục"
          value={filters.categoryId ?? ''}
          onChange={(e) => updateFilter('categoryId', e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc theo loại"
          value={filters.type ?? ''}
          onChange={(e) => updateFilter('type', e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả loại</option>
          <option value="expense">Chi tiêu</option>
          <option value="income">Thu nhập</option>
          <option value="transfer">Chuyển ví</option>
        </select>
      </section>

      {items.length === 0 ? (
        <EmptyState
          title="Không có giao dịch nào"
          description="Thử thay đổi bộ lọc hoặc bấm + để thêm giao dịch mới."
        />
      ) : (
        <div className="space-y-4">
          {[...groups.entries()].map(([dateLabel, group]) => (
            <section key={dateLabel} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600">
                <span>{dateLabel}</span>
                <span>{formatVnd(group.net)}</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {group.items.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">
                        {tx.type === 'transfer'
                          ? `${tx.walletName} → ${tx.toWalletName}`
                          : tx.categoryName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {tx.walletName}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          tx.type === 'income'
                            ? 'text-green-700'
                            : tx.type === 'expense'
                              ? 'text-red-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatVnd(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditing(tx)}
                        aria-label="Sửa giao dịch"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx.id)}
                        aria-label="Xóa giao dịch"
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {cursor && (
            <div className="text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {loadingMore ? 'Đang tải...' : 'Tải thêm'}
              </button>
            </div>
          )}
        </div>
      )}

      <TransactionFormSheet
        open={Boolean(editing)}
        onClose={() => {
          setEditing(null);
          router.refresh();
        }}
        wallets={wallets}
        categories={categories}
        defaultWalletId={wallets[0]?.id ?? null}
        editing={editing}
      />
    </div>
  );
}
```

Create `src/app/(app)/transactions/page.tsx` and `loading.tsx`:
```tsx
import { TZDate } from '@date-fns/tz';
import { addMonths } from 'date-fns';
import { redirect } from 'next/navigation';
import { listCategories } from '@/features/categories/service';
import { TransactionsView } from '@/features/transactions/components/transactions-view';
import type { TransactionType } from '@/features/transactions/schema';
import { listTransactions } from '@/features/transactions/service';
import { listWallets } from '@/features/wallets/service';
import { APP_TIMEZONE } from '@/lib/date';
import { getSessionUserId } from '@/lib/session';

interface PageProps {
  searchParams: Promise<{
    month?: string;
    walletId?: string;
    categoryId?: string;
    type?: TransactionType;
  }>;
}

export default async function TransactionsPage({ searchParams }: PageProps) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const sp = await searchParams;
  let start: Date | undefined;
  let end: Date | undefined;
  if (sp.month && /^\d{4}-\d{2}$/.test(sp.month)) {
    const [y, m] = sp.month.split('-').map(Number);
    const startTz = new TZDate(y!, m! - 1, 1, 0, 0, 0, 0, APP_TIMEZONE);
    start = new Date(startTz.getTime());
    end = new Date(addMonths(startTz, 1).getTime());
  }

  const [result, wallets, categories] = await Promise.all([
    listTransactions(userId, {
      start,
      end,
      walletId: sp.walletId,
      categoryId: sp.categoryId,
      type: sp.type,
      limit: 50,
    }),
    listWallets(userId),
    listCategories(userId),
  ]);

  return (
    <TransactionsView
      key={JSON.stringify(sp)}
      initialItems={result.items}
      initialCursor={result.nextCursor}
      wallets={wallets}
      categories={categories}
      filters={sp}
    />
  );
}
```

Create `src/app/(app)/transactions/loading.tsx`:
```tsx
export default function TransactionsLoading() {
  return <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />;
}
```

- [ ] **Step 2: Create `TrendBarChart`, `ReportsView`, and `/reports` page**

Create `src/features/reports/components/trend-bar-chart.tsx`:
```tsx
'use client';

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '@/features/reports/schema';
import { formatVnd } from '@/lib/money';

export function TrendBarChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) return null;

  return (
    <div className="h-64 w-full" aria-label="Biểu đồ xu hướng thu chi">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v: number) => formatVnd(v)} />
          <Legend />
          <Bar dataKey="income" name="Thu" fill="#15803d" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" name="Chi" fill="#b91c1c" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
```

Create `src/features/reports/components/reports-view.tsx`:
```tsx
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EmptyState } from '@/components/empty-state';
import type { ReportData } from '@/features/reports/schema';
import type { WalletDto } from '@/features/wallets/schema';
import { formatDateVi, type PeriodPreset } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { ExpenseDonut } from './expense-donut';
import { TrendBarChart } from './trend-bar-chart';

interface ReportsViewProps {
  report: ReportData;
  wallets: WalletDto[];
  preset: PeriodPreset;
  from?: string;
  to?: string;
  walletId?: string;
}

const PRESETS: [PeriodPreset, string][] = [
  ['this_month', 'Tháng này'],
  ['last_month', 'Tháng trước'],
  ['last_3_months', '3 tháng'],
  ['last_6_months', '6 tháng'],
  ['this_year', 'Năm nay'],
  ['custom', 'Tùy chọn'],
];

function formatDelta(val: number | null): string {
  if (val === null) return '—';
  return `${val > 0 ? '+' : ''}${val}%`;
}

export function ReportsView({ report, wallets, preset, from, to, walletId }: ReportsViewProps) {
  const router = useRouter();

  function navigate(nextPreset: PeriodPreset, nextWalletId?: string, nextFrom?: string, nextTo?: string) {
    const params = new URLSearchParams();
    params.set('preset', nextPreset);
    if (nextWalletId) params.set('walletId', nextWalletId);
    if (nextPreset === 'custom' && nextFrom && nextTo) {
      params.set('from', nextFrom);
      params.set('to', nextTo);
    }
    router.push(`/reports?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Báo cáo & phân tích</h1>
        <select
          aria-label="Lọc theo ví"
          value={walletId ?? ''}
          onChange={(e) => navigate(preset, e.target.value || undefined)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate(key, walletId, from, to)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
              preset === key
                ? 'bg-teal-700 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
        {preset === 'custom' && (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              navigate('custom', walletId, String(fd.get('from') ?? ''), String(fd.get('to') ?? ''));
            }}
          >
            <input type="date" name="from" defaultValue={from ?? ''} required className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm" />
            <span className="text-slate-500">→</span>
            <input type="date" name="to" defaultValue={to ?? ''} required className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm" />
            <button type="submit" className="rounded-lg bg-teal-700 px-3 py-1 text-sm font-medium text-white">
              Áp dụng
            </button>
          </form>
        )}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tổng thu</p>
          <p className="mt-1 text-xl font-bold text-green-700">{formatVnd(report.summary.income)}</p>
          <p className="mt-1 text-xs text-slate-500">So với kỳ trước: {formatDelta(report.summary.incomeChangePercent)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tổng chi</p>
          <p className="mt-1 text-xl font-bold text-red-700">{formatVnd(report.summary.expense)}</p>
          <p className="mt-1 text-xs text-slate-500">So với kỳ trước: {formatDelta(report.summary.expenseChangePercent)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Chênh lệch</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{formatVnd(report.summary.net)}</p>
          <p className="mt-1 text-xs text-slate-500">So với kỳ trước: {formatDelta(report.summary.netChangePercent)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tỉ lệ tiết kiệm</p>
          <p className="mt-1 text-xl font-bold text-teal-700">
            {report.summary.savingsRate === null ? '—' : `${report.summary.savingsRate}%`}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Cơ cấu chi theo danh mục</h2>
        {report.expenseByCategory.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="Chưa có dữ liệu chi tiêu" description="Ghi chép chi tiêu để xem phân tích theo danh mục." />
          </div>
        ) : (
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <ExpenseDonut items={report.expenseChartSlices} />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2">Danh mục</th>
                    <th className="py-2 text-right">Số GD</th>
                    <th className="py-2 text-right">Số tiền</th>
                    <th className="py-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.expenseByCategory.map((row) => (
                    <tr key={row.categoryId} className="hover:bg-slate-50">
                      <td className="py-2.5">
                        <Link
                          href={`/transactions?categoryId=${row.categoryId}${walletId ? `&walletId=${walletId}` : ''}`}
                          className="flex items-center gap-2 font-medium text-slate-900 hover:text-teal-700"
                        >
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: row.color }} />
                          {row.name}
                        </Link>
                      </td>
                      <td className="py-2.5 text-right text-slate-600">{row.count}</td>
                      <td className="py-2.5 text-right font-medium text-slate-900">{formatVnd(row.amount)}</td>
                      <td className="py-2.5 text-right font-semibold text-teal-700">{row.percent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Xu hướng thu & chi</h2>
        {report.trend.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Chưa có dữ liệu trong kỳ này.</p>
        ) : (
          <div className="mt-4">
            <TrendBarChart data={report.trend} />
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Top 5 giao dịch chi lớn nhất</h2>
          {report.topExpenses.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Chưa có giao dịch chi.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {report.topExpenses.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{tx.categoryName}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateVi(new Date(tx.occurredAt))} · {tx.walletName}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-red-700">{formatVnd(tx.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Nguồn thu nhập</h2>
          {report.incomeByCategory.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Chưa có khoản thu trong kỳ này.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {report.incomeByCategory.map((inc) => (
                <li key={inc.categoryId} className="flex items-center justify-between py-2.5">
                  <span className="flex items-center gap-2 font-medium text-slate-900">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: inc.color }} />
                    {inc.name}
                  </span>
                  <span className="font-semibold text-green-700">
                    {formatVnd(inc.amount)} ({inc.percent}%)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
```

Create `src/app/(app)/reports/page.tsx` and `loading.tsx`:
```tsx
import { redirect } from 'next/navigation';
import { ReportsView } from '@/features/reports/components/reports-view';
import { getReportData } from '@/features/reports/service';
import { listWallets } from '@/features/wallets/service';
import type { PeriodPreset } from '@/lib/date';
import { getSessionUserId } from '@/lib/session';

interface PageProps {
  searchParams: Promise<{
    preset?: PeriodPreset;
    from?: string;
    to?: string;
    walletId?: string;
  }>;
}

export default async function ReportsPage({ searchParams }: PageProps) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const sp = await searchParams;
  const preset: PeriodPreset = sp.preset ?? 'this_month';

  const [report, wallets] = await Promise.all([
    getReportData(userId, { preset, from: sp.from, to: sp.to, walletId: sp.walletId }),
    listWallets(userId),
  ]);

  return (
    <ReportsView
      report={report}
      wallets={wallets}
      preset={preset}
      from={sp.from}
      to={sp.to}
      walletId={sp.walletId}
    />
  );
}
```

Create `src/app/(app)/reports/loading.tsx`:
```tsx
export default function ReportsLoading() {
  return <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />;
}
```

- [ ] **Step 3: Run typecheck, lint, and production build**

Run: `pnpm typecheck; pnpm lint; pnpm build`
Expected: PASS (0 errors).

- [ ] **Step 4: Commit**

```powershell
git add src/app/'(app)'/transactions src/app/'(app)'/reports src/features/transactions/components/transactions-view.tsx src/features/reports/components/trend-bar-chart.tsx src/features/reports/components/reports-view.tsx
git commit -m "feat: add Transactions and Reports pages"
```

---

### Task 11: Playwright E2E Suite & GitHub Actions CI

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/monetra.spec.ts`
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: Running Next.js app (Tasks 1–10) + Postgres
- Produces: End-to-end verification of the core user flow and CI pipeline

- [ ] **Step 1: Create `playwright.config.ts` and E2E spec**

Create `playwright.config.ts`:
```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000/login',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
```

Create `tests/e2e/monetra.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('register, manage wallets, record income/expense/transfer, and verify reports', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Người Dùng Test');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('password123');
  await page.getByRole('button', { name: 'Đăng ký' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByText('Tổng quan')).toBeVisible();

  // Create a Bank wallet
  await page.goto('/wallets');
  await page.getByRole('button', { name: 'Thêm ví' }).click();
  await page.getByLabel('Tên ví').fill('Vietcombank');
  await page.getByLabel('Số dư ban đầu (VND)').fill('1000000');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Vietcombank')).toBeVisible();

  // Add an expense via quick-add button
  await page.getByRole('button', { name: 'Thêm giao dịch' }).first().click();
  await page.getByLabel(/Số tiền/).fill('50k');
  await page.getByRole('button', { name: 'Lưu giao dịch' }).click();
  await expect(page.getByText('Đã lưu giao dịch.')).toBeVisible();

  // Check reports shows 50.000 ₫ expense and 100% breakdown
  await page.goto('/reports');
  await expect(page.getByText('50.000 ₫').first()).toBeVisible();
  await expect(page.getByText('100%').first()).toBeVisible();
});
```

- [ ] **Step 2: Create GitHub Actions CI workflow**

Create `.github/workflows/ci.yml`:
```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  check:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: monetra
          POSTGRES_PASSWORD: monetra
          POSTGRES_DB: monetra_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    env:
      DATABASE_URL: postgresql://monetra:monetra@localhost:5432/monetra_test
      TEST_DATABASE_URL: postgresql://monetra:monetra@localhost:5432/monetra_test
      BETTER_AUTH_SECRET: ci-test-secret-must-be-32-chars-long
      BETTER_AUTH_URL: http://localhost:3000

    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test:unit
      - run: pnpm db:migrate
      - run: pnpm test:integration
      - run: pnpm build
```

- [ ] **Step 3: Run full test suite (unit, integration, E2E) & build**

Run:
```powershell
pnpm lint; pnpm typecheck; pnpm test:unit; pnpm test:integration; pnpm test:e2e; pnpm build
```
Expected: All checks PASS.

- [ ] **Step 4: Commit**

```powershell
git add playwright.config.ts tests/e2e/ .github/workflows/ci.yml
git commit -m "test: add Playwright E2E flow and GitHub Actions CI"
```
