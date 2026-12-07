# Monetra — Production Deployment Design

- **Date:** 2026-12-07
- **Status:** Approved in brainstorming, pending written-spec review
- **Builds on:** `docs/superpowers/specs/2026-12-07-monetra-design.md` (MVP)

## 1. Intent

**What the user said**

- Wants to use Monetra in production immediately.
- Audience: the user plus a few family members, accessed over the Internet from phone and laptop (not a public product).
- Hosting: Vercel + Neon Postgres, free tiers.
- Sign-up control: email whitelist via environment variable.
- Migrations: run inside the Vercel build, production only.

**Assumptions (correct if wrong)**

- The default `*.vercel.app` domain is acceptable; no custom domain for now.
- `main` is the production branch; day-to-day work happens on `dev` and is merged via PR.
- Data volume is small (a few users, thousands of transactions); free tiers are sufficient.

**Success criteria**

1. The app is reachable over HTTPS on Vercel and data persists in Neon.
2. Only whitelisted emails can create accounts; any other sign-up attempt is rejected server-side and creates no user.
3. Pushing/merging to `main` deploys code and applies pending migrations automatically.
4. A deploy with missing or invalid production configuration fails at build time instead of going live.
5. Brute-force login attempts are rate-limited across serverless instances.
6. The user has a written, step-by-step guide for setup, adding users, backup/restore, and rollback.

**Out of scope (YAGNI)**

Custom domain, preview environments with their own DB, automated backups, Sentry/uptime monitoring, strict CSP with nonces, CI-gated deployment.

## 2. Auth hardening

### 2.1 Email whitelist

- New env var `ALLOWED_EMAILS`: comma-separated list; comparison is case-insensitive and whitespace-trimmed; empty entries ignored.
- New pure module `src/lib/allowed-emails.ts`:
  - `parseAllowedEmails(raw: string | undefined): Set<string>`
  - `isEmailAllowed(email: string, options: { raw: string | undefined; isProduction: boolean }): boolean`
- Rules:
  - Production (`NODE_ENV === 'production'`) and list empty/unset → **deny all** (fail-closed).
  - Non-production and list unset → allow all (keeps existing E2E/integration tests working).
  - Non-production and list set → enforce the list (lets tests exercise the rule).
- Enforcement in `src/lib/auth.ts` via `databaseHooks.user.create.before`: when not allowed, throw `new APIError('FORBIDDEN', { message: 'EMAIL_NOT_ALLOWED' })` (imported from `better-auth/api`). The `after` hook (`seedDefaultUserData`) therefore never runs for rejected emails.
- `features/auth/components/auth-form.tsx` maps this error to the Vietnamese message: "Email này không được phép đăng ký".

### 2.2 Rate limiting

- `rateLimit: { enabled: true, storage: 'database', window: 60, max: 100, customRules: { '/sign-in/email': { window: 60, max: 5 }, '/sign-up/email': { window: 60, max: 3 } } }`.
- Requires a `rateLimit` table; add it to `src/db/schema/auth.ts` following Better Auth's schema for 1.7.x, then `pnpm db:generate` creates an **additive** migration.
- Client IP on Vercel: `advanced.ipAddress.ipAddressHeaders: ['x-real-ip', 'x-vercel-forwarded-for']` (both set by Vercel's edge, not trusted from the client). Verified in the smoke test (§5.3).
- `enabled: true` is explicit so integration tests can cover it; tests that sign up many users must not trip limits (use distinct IP headers or disable via test config if needed — decided during planning after reading the test setup).

### 2.3 Unchanged

`src/proxy.ts`, login/logout flow, session handling. `/register` stays visible but only whitelisted emails succeed.

## 3. Database (Neon)

- Keep the `postgres` (postgres.js, TCP) driver because the codebase uses interactive `db.transaction(...)` (wallet/transaction services, seed). `neon-http` does not support these.
- Two connection strings:
  - `DATABASE_URL` → Neon **pooled** endpoint (`-pooler` host, PgBouncer transaction mode), used at runtime.
  - `DATABASE_URL_UNPOOLED` → Neon **direct** endpoint, used only by `drizzle-kit migrate`.
- `drizzle.config.ts`: `url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL`.
- `src/db/index.ts` in production: `postgres(url, { max: 3, prepare: false, idle_timeout: 20 })`. Non-production keeps current behaviour (`max: 10`, global client reuse).
- Region: Neon `aws-ap-southeast-1` (Singapore), Vercel functions `sin1`.
- Backup: rely on Neon's built-in restore window plus a documented manual weekly `pg_dump`.
- Cold start (~0.5–1 s after ~5 min idle) is accepted.

## 4. Deploy pipeline (Vercel)

### 4.1 Branching

- `main` → production deployment (with migrations).
- All other branches → no deployment (`git.deploymentEnabled` in `vercel.json` allows only `main`). This guarantees no non-production build ever sees production DB credentials.
- Merge `dev` → `main` via PR so the existing CI runs before merge. CI does not technically gate Vercel (accepted trade-off).

### 4.2 `vercel.json`

```json
{
  "regions": ["sin1"],
  "buildCommand": "pnpm vercel-build",
  "git": { "deploymentEnabled": { "*": false, "main": true } }
}
```

### 4.3 `scripts/vercel-build.mjs` (+ `"vercel-build": "node scripts/vercel-build.mjs"`)

1. Validate env (fail fast with a clear list of problems):
   - `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_URL`, `ALLOWED_EMAILS` non-empty.
   - `BETTER_AUTH_SECRET` length ≥ 32.
   - `BETTER_AUTH_URL` starts with `https://`.
2. If `VERCEL_ENV === 'production'` → run `drizzle-kit migrate`; abort on failure.
3. Run `next build`.

Validation logic lives in a small importable function so it can be unit-tested. Existing `build` script is unchanged (CI/local unaffected).

### 4.4 Environment variables (Vercel, Production scope)

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon pooled connection string |
| `DATABASE_URL_UNPOOLED` | Neon direct connection string |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | `https://<project>.vercel.app` |
| `ALLOWED_EMAILS` | Comma-separated emails |

`.env.example` gains `DATABASE_URL_UNPOOLED` and `ALLOWED_EMAILS`. Secrets are entered by the user in the dashboards, never committed or sent through chat.

## 5. Operations

### 5.1 Security headers (`next.config.ts` `headers()`)

`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. HSTS is provided by Vercel. CSP deferred.

### 5.2 `docs/DEPLOYMENT.md` (Vietnamese)

1. Create Neon project (Singapore), copy pooled + direct strings.
2. Import GitHub repo `DuongGB/Monetra` into Vercel; production branch `main`; set the 5 env vars.
3. Merge `dev` → `main` via PR; Vercel migrates and deploys.
4. Register with a whitelisted email.
5. Add a user: edit `ALLOWED_EMAILS` → Redeploy.
6. Backup/restore with `pg_dump` / `pg_restore` (weekly recommended).
7. Troubleshooting: Vercel Logs; Instant Rollback (code only — migrations are not reverted, so migrations must stay additive).

### 5.3 Post-deploy smoke test (manual checklist, included in the guide)

- [ ] Non-whitelisted email sign-up is rejected.
- [ ] Whitelisted sign-up succeeds; "Tiền mặt" wallet and default categories exist.
- [ ] Create/edit/delete transaction; reports render (validates `prepare: false` with pooler).
- [ ] 6 wrong logins within a minute → rate-limited (HTTP 429).
- [ ] PWA install to phone home screen works.

### 5.4 Monitoring

Vercel Logs only.

## 6. Testing

- **Unit:** `allowed-emails` (case, whitespace, empty list in prod vs dev, list set in dev); env validation for `vercel-build`.
- **Integration:** sign-up with non-whitelisted email returns 403 and creates no `user` row; whitelisted sign-up succeeds and seeds defaults.
- **Existing suites** (lint, typecheck, unit, integration, build, E2E) must still pass.
- **Manual:** smoke test §5.3 after first production deploy.

## 7. Files touched

| File | Change |
|---|---|
| `src/lib/allowed-emails.ts` | New |
| `src/lib/auth.ts` | Whitelist hook, rate limit, IP headers |
| `src/db/schema/auth.ts` | `rateLimit` table |
| `drizzle/*` | Generated additive migration |
| `src/db/index.ts` | Production pool config |
| `drizzle.config.ts` | Prefer unpooled URL |
| `src/features/auth/components/auth-form.tsx` | Error message mapping |
| `scripts/vercel-build.mjs` (+ validation module) | New |
| `package.json` | `vercel-build` script |
| `vercel.json` | New |
| `next.config.ts` | Security headers |
| `.env.example` | New vars |
| `docs/DEPLOYMENT.md` | New |
| Tests under `tests/` | New unit + integration tests |
