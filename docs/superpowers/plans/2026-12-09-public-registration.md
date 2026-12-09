# Public Registration Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for native execution. Steps use checkbox syntax for tracking.

**Goal** Open Monetra registration with inbox verification and preserve normal sign-in for existing accounts.

**Architecture** Keep the registration state in Postgres. Reserve an email delivery before submitting it to Gmail SMTP. Finish verified registration in one database transaction and use the existing Better Auth sign-in flow after commit.

**Tech stack** Next.js route handlers, Drizzle/Postgres, Better Auth, Gmail SMTP with Nodemailer, Vitest.

**Spec** [Public registration design](../specs/2026-12-09-public-registration-design.md)

## Global constraints

- Six digits, five minutes per code, five guesses per code, one initial send and three resends, then two hours of cooldown after the fourth code expires.
- Scope the rule to normalized email addresses and enforce it in Postgres. Preserve session and sign-in behavior for existing users.
- Keep Vietnamese form copy and the existing auth page styling.

## Review focus

- An ambiguous email send counts once and keeps the same code available until expiry.
- Concurrent completions create a single credential and starter wallet.
- An expired final code cannot verify during cooldown, and the exact cooldown boundary accepts a new request.
- Invalid account fields leave the code usable, while wrong codes consume guesses.
- Direct Better Auth signup cannot bypass verification, and existing unverified users can sign in.

### Task 1. Verified registration service

**Files** `src/db/schema/auth.ts`, generated `drizzle/` migration, `src/db/seed-user.ts`, `src/features/auth/registration.ts`, `src/features/auth/registration-mail.ts`, and `tests/integration/auth-signup.integration.test.ts`.

**Interfaces** `requestRegistrationCode(email: string): Promise<RegistrationCodeResult>` returns status and server timestamps. `completeRegistration(input: RegistrationInput): Promise<RegistrationCompletionResult>` accepts normalized email, display name, password, and six digits. Use injectable test time and sender via service options.

- [x] Replace the whitelist integration test with registration cases covering the exact expiry and cooldown boundaries, normalization, five wrong guesses, provider retries, and overlapping requests. Run the focused integration test before implementation.
- [x] Add a registration table keyed by normalized address, with a stable delivery ID, reservation and acceptance times, expiry, send count, guess count, and pending state. Generate the Drizzle migration.
- [x] Reserve email transitions under a row lock and derive each code from a keyed digest of the unique delivery ID without storing the code. Use bounded SMTP timeouts and keep the code available after a lost acknowledgement. Prune expired inactive records on send requests.
- [x] In a transaction, verify and consume the current code, insert the verified user and Better Auth credential, and seed the defaults through the transaction. Commit failed guess increments without creating a user. Verify atomicity with concurrent completion tests.

### Task 2. Registration entry point and rollout

**Files** `src/app/api/auth/registration/route.ts`, `src/lib/auth.ts`, `src/features/auth/components/auth-form.tsx`, `.env.example`, `scripts/lib/validate-deploy-env.mjs`, `tests/unit/validate-deploy-env.test.ts`, and `docs/DEPLOYMENT.md`.

**Interfaces** `POST /api/auth/registration` accepts a discriminated `send` or `complete` JSON payload. Return machine-readable outcomes and timestamps, with same-origin checks and a requester throttle on both operations. Keep normal Better Auth password sign-in for session creation.

- [x] Add integration assertions for the disabled direct signup route and working email and password login for an existing account with `emailVerified = false`.
- [x] Disable direct signup and remove the allowlist hook and obsolete allowlist tests and helpers. Hook up the public registration API with bounded request bodies, durable requester limits, and no-store responses.
- [x] Add email-first signup, resend timing, code entry, and localized failure feedback to the existing registration form. On success sign in with Better Auth and navigate to the app. If automatic sign-in fails after registration, offer the usual login route.
- [x] Replace the production allowlist environment check and docs with `GMAIL_USER` and `GMAIL_APP_PASSWORD`, and test the config contract. Update the signup end-to-end setup to use the verified registration or an isolated fixture as appropriate.
- [x] Run focused tests and the available project checks. Record whether production delivery was verified with a configured sender.

## Verification results

The migration was applied to local Postgres. Automated registration uses a controlled sender. Live delivery requires a configured Gmail sender.
