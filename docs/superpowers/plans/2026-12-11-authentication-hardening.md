# Production Authentication Hardening Implementation Plan

**Execution status (2026-12-11):** Tasks 1–7 implemented and locally verified on `auth-production-hardening`; Task 8 local checks and operations documentation completed. The independent final review was interrupted by a workspace credit limit after reporting findings. Reported high/medium findings were fixed with regressions; a completed clean independent review remains outstanding. Production and native-device acceptance remain operator release gates. See [verification results and execution rulings](../../verification/authentication-hardening.md).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the existing Better Auth implementation against credential/session theft, account discovery, and recovery delivery failures without locking out existing users.

**Architecture:** Keep Better Auth 1.7.29, PostgreSQL sessions, and existing ownership checks. Introduce reusable security policy and atomic quotas, a transactional encrypted email outbox, verified-identity recovery, and TOTP MFA. Release gates prevent enrollment before the shared browser/WebView flow and operational dependencies are ready.

**Tech Stack:** Next.js 16.5, React 19, Better Auth 1.7.29, Drizzle/PostgreSQL, Node.js crypto, Gmail SMTP, Vitest, Playwright, existing Expo WebView shell.

**Spec:** [Approved design](../specs/2026-12-11-authentication-hardening-design.md).

## Global Constraints

- New/reset/changed passwords: minimum 15 characters, maximum 128; preserve existing shorter credentials at login and reauthentication.
- Retain five-minute registration codes, five wrong guesses, four sends, and the existing two-hour send cooldown. Delivery retries do not mint codes, consume extra sends, reset guesses, or extend expiry.
- Database sessions: explicit seven-day rolling expiry and one-day refresh interval. MFA is opt-in; trusted devices are disabled.
- Keep Vietnamese copy and existing interface patterns. No paid identity/email provider, production deployment, credential rotation, or external service provisioning.
- Server-enforced policy covers direct HTTP endpoints and server-only calls; never assume UI checks or route-proxy cookie presence enforce authorization.
- Never log raw identifiers, passwords, codes, tokens, cookies, setup secrets, recovery codes, or environment values. Preserve the existing secret and password hashes.
- Every implementation task follows a failing regression, minimal implementation, passing checks, and a scoped commit. Do not run destructive integration fixtures against a development or production database.

## Review Focus

1. Existing users with passwords shorter than 15 characters must still log in and reauthenticate after the policy change (Task 2).
2. Direct Better Auth requests must not bypass fresh-factor proof for MFA removal, backup-code replacement, or password changes (Tasks 6–7).
3. Existing-email and new-email registration must share response/status/countdown and asynchronous delivery behavior, including exhausted budgets (Task 5).
4. An SMTP acceptance followed by timeout/process failure must only retry the same unexpired logical message, without extending code lifetime (Task 4).
5. An enrolled user's old authenticated sessions and cookie caches must not bypass new MFA enforcement, including through mobile and notification APIs (Tasks 6–8).

## Execution environment and baseline

A working runtime is available at `C:/Users/ADMIN/AppData/Local/Author Software/nvm/installs/v24.21.0/node.exe`. Use it directly or prepend that installation directory to PATH for the current process only; do not change global nvm configuration. Commands below use `node` with that process-local PATH. If `pnpm` still invokes a shim, call package entry points directly.

Baseline observed before product changes: `node node_modules/vitest/vitest.mjs run --project unit tests/unit/proxy.test.ts tests/unit/notification-proxy.test.ts tests/unit/security-headers.test.ts tests/unit/validate-deploy-env.test.ts` — 4 files, 19 tests passed.

Before database tests, require an explicit `TEST_DATABASE_URL` and verify its resolved destination differs from both runtime and migration databases without printing credentials. The integration reset helper currently truncates application tables; extend it for new tables only after this guard exists. Record any staging-only checks still outstanding.

## Task 1: Production policy and trusted requester identity

**Files:** Create `src/lib/auth-security-config.ts`, `src/lib/auth-requester.ts`, `tests/unit/auth-security-config.test.ts`, `tests/unit/auth-requester.test.ts`; modify `scripts/lib/validate-deploy-env.mjs`, its `.d.mts`, `tests/unit/validate-deploy-env.test.ts`, `.env.example`, `src/lib/auth.ts`.

**Interfaces:** `readAuthSecurityConfig(env: Record<string, string | undefined>): AuthSecurityConfig` returns canonical auth origin, exact trusted origins, rollout flags, and validated key metadata; throws a redacted configuration error for invalid production settings. `getAuthRequesterKey(headers: Headers): string` returns an HMAC-derived platform IP key, a development fallback, or throws an unavailable error in production. Shared validation must avoid importing the database into build scripts.

- [x] Write regressions: reject malformed HTTPS URLs, userinfo/query/fragment/non-root paths, wildcard origins, known example/repeated-character secrets, invalid 32-byte base64 encryption keys, missing scheduler credentials, and invalid/missing production IP headers. Forged `x-real-ip`/`x-forwarded-for` must not override a valid Vercel header. Accept exact IPv4/IPv6 and canonical HTTPS origin; allow explicit local development settings.
- [x] Run `node node_modules/vitest/vitest.mjs run --project unit tests/unit/auth-security-config.test.ts tests/unit/auth-requester.test.ts tests/unit/validate-deploy-env.test.ts`; expect the new tests to fail before implementation.
- [x] Implement one validation policy reused by build/runtime. Production accepts `x-vercel-forwarded-for` only when running on Vercel and validates a single IP. Configure Better Auth to use the same trusted header; public credential mutations fail closed if attribution is absent. Explicit session/cookie/origin policy: Secure, HttpOnly, SameSite=Lax, seven-day expiry, one-day refresh. Environment additions: `AUTH_TRUSTED_ORIGINS`, `AUTH_MFA_ENROLLMENT_ENABLED`, `AUTH_EMAIL_OUTBOX_ENABLED`, `AUTH_EMAIL_KEY_VERSION`, `AUTH_EMAIL_ENCRYPTION_KEY`, `AUTH_EMAIL_DRAIN_SECRET`. Flags gate new enrollment/delivery modes, never enrolled-account enforcement.
- [x] Repeat the task test command; expect PASS. Commit `feat(auth): validate production policy and trusted requester identity`.

## Task 2: Credential screening and legacy login compatibility

**Files:** Create `src/features/auth/password-screening.ts`, `src/features/auth/common-passwords.ts`, `src/features/auth/auth-hooks.ts`, `tests/unit/password-screening.test.ts`, `tests/integration/auth-password-policy.integration.test.ts`; modify `src/lib/password-policy.ts`, `src/lib/auth.ts`, registration service/schema, settings schema/password card, auth form, password recovery forms, existing credential test fixtures.

**Interfaces:** `screenNewPassword(password: string): Promise<void>` rejects policy violations with stable safe error codes. `createAuthSecurityHooks()` supplies Better Auth middleware for credential mutations and later abuse/sensitive-action guards without circularly importing `auth`. Custom registration calls the same screening function before account creation.

- [x] Write tests for 14/15/128/129 character boundaries, spaces, common-password rejection, positive/negative breached-password suffix matches, malformed response, non-200 response, timeout, and no plaintext/full-hash disclosure. Mock the external lookup; assert only a five-character SHA-1 prefix leaves the server. A temporarily unavailable lookup blocks only credential creation with a retryable error.
- [x] Add integration regressions that an existing eight-character password still signs in and verifies, while registration and direct change/reset/set-password endpoints reject weak new passwords and accept an uncompromised 15-character passphrase. Block unused credential-creation endpoints if an equivalent guard cannot cover them.
- [x] Run `node node_modules/vitest/vitest.mjs run --project unit tests/unit/password-screening.test.ts tests/unit/settings-schema.test.ts` and the guarded integration command for `auth-password-policy.integration.test.ts`; expect new cases to fail.
- [x] Implement 15/128 policy, a curated local blocklist with provenance, and HTTPS Pwned Passwords range lookup with padding and a three-second timeout. Treat malformed/overlarge responses as unavailable. Keep login/current-password validation independent of new-password minimums; preserve password bytes and spaces. Confirm actual installed 1.7.29 behavior rather than trusting older Context7 examples. Make all Vietnamese policy messages consistent.
- [x] Repeat these tests; expect PASS. Commit `feat(auth): screen new credentials without breaking existing logins`.

## Task 3: Shared atomic abuse quotas

**Files:** Create `src/features/auth/abuse.ts`, `tests/unit/auth-abuse.test.ts`, `tests/integration/auth-abuse.integration.test.ts`; modify auth hooks, `src/lib/auth.ts`, `src/app/api/auth/registration/route.ts`, `tests/helpers/env.ts`, `tests/helpers/db.ts`.

**Interfaces:** `reserveAuthAttempt(input: { action: AuthAction; headers: Headers; email?: string; userId?: string }): Promise<void>` consumes atomic quotas using `reserveRequestQuota`, throws a typed `AuthRateLimitError` carrying `retryAfter`, and never keys storage with a raw email. `assertIsolatedTestDatabase(): void` rejects missing/shared database destinations before fixture mutations.

- [x] Add failing tests for simultaneous quota consumption, spoofed/missing platform headers, normalized-email equivalence, independent accounts, bounded counters, retry expiry, and server-only verification callers consuming quotas. Test the database destination guard without printing URLs.
- [x] Run unit tests for `auth-abuse.test.ts`, then isolated `auth-abuse.integration.test.ts`; expect new regressions to fail.
- [x] Preserve existing per-IP ceilings: login/change/reset five/minute, reset requests three/minute, registration send ten/minute and completion thirty/minute. Add per-target login ten/15 minutes and recovery five/hour; sensitive proof five/15 minutes per session plus ten/15 minutes per user. HMAC domain-separate all account keys. MFA challenge endpoints receive five/minute per requester plus the plugin's account lockout protections. Expired windows recover automatically; no permanent account lockout. Ensure body normalization/size guards run before hooks and errors produce generic 429/Retry-After responses. Do not double-charge the same logical attempt through public and server wrappers.
- [x] Repeat tests; expect PASS. Commit `feat(auth): enforce shared atomic credential abuse quotas`.

## Task 4: Encrypted transactional email outbox

**Files:** Create `src/db/schema/auth-email.ts`, `src/features/auth/email-crypto.ts`, `email-outbox.ts`, `email-outbox-repository.ts`, `email-worker.ts`, `src/app/api/cron/auth-email/route.ts`, `tests/unit/auth-email-crypto.test.ts`, `tests/integration/auth-email-outbox.integration.test.ts`; modify schema exports, generated Drizzle migration/journal, `src/proxy.ts`, Gmail transport, test cleanup, and password-reset callback/mail module.

**Interfaces:** `enqueueAuthEmail(tx: AuthDbExecutor, input: AuthEmailJob): Promise<string>` inserts an encrypted job with unique idempotency key and fixed expiry in the caller's transaction. `AuthDbExecutor` is the common insert/select/update/execute subset of the existing database and its transaction type. `AuthEmailJob` is `{ kind: 'registration' | 'existing-account' | 'email-verification' | 'password-reset'; to: string; subject: string; text: string; idempotencyKey: string; expiresAt: Date; registrationEmailKey?: string; registrationDeliveryId?: string }`. `drainAuthEmails(now?: Date): Promise<{ accepted: number; retried: number; failed: number; expired: number }>` claims bounded leased jobs and sends via the existing Gmail transport. `encryptAuthEmail`/`decryptAuthEmail` use AES-256-GCM, random 12-byte nonce, authentication tag, key version, and job-bound associated data.

- [x] Write crypto tamper/key-version tests and outbox tests for rollback, idempotent enqueue, concurrent claims, killed worker/lease recovery, ambiguous acceptance, expiry, wrong-key failure, bounded retries, deletion of encrypted payloads, and redacted events. Assert no sensitive plaintext appears in stored rows or captured logs. Assert drain authentication rejects missing/invalid bearer secrets and ignores cookies.
- [x] Run `node node_modules/vitest/vitest.mjs run --project unit tests/unit/auth-email-crypto.test.ts` and isolated `auth-email-outbox.integration.test.ts`; expect new tests to fail.
- [x] Implement additive schema and migration. Claim ten jobs with `FOR UPDATE SKIP LOCKED`, 60-second leases and fencing tokens; acknowledge only the current lease. Retry at 15/30/60/120 seconds with at most five total attempts and stop at original expiry. Retries retain the same logical message and message ID. Purge encrypted payloads on success/final failure/expiry and retain redacted metadata for seven days with bounded cleanup. Support versioned keys for in-flight rotation without logging material.
- [x] Add bearer-protected POST drain endpoint and no-store status metrics; explicitly exempt it from navigation redirects. Await reset-message enqueue before acknowledging the callback, then use `after` only to attempt an immediate drain. Admission for public reset requests checks queue/key availability identically before account lookup; return neutral retryable failures for both missing/existing users on outage, and normalize any later enqueue exception without exposing identity. Sender failures never expose SMTP messages to users. Report delivery failure/oldest-job metrics for an external monitor; monitoring setup is an operational prerequisite.
- [x] Repeat tests plus existing password-reset integration tests; expect PASS. Commit `feat(auth): persist encrypted recovery email jobs with bounded retries`.

## Task 5: Private registration and verified legacy accounts

**Files:** Modify registration service/repository/schema/mail, registration route, auth form, `src/lib/auth.ts`, signup/reset fixtures; create `src/features/auth/email-verification.ts`, `src/app/api/auth/email-verification/route.ts`, `src/app/(auth)/verify-email/page.tsx`, `src/features/auth/components/email-verification-form.tsx`, `tests/integration/email-verification.integration.test.ts`; extend registration integration/browser tests and proxy auth-route list.

**Interfaces:** Registration's `requestCode` retains `{ status: 'code'; expiresAt: number }` for both new/existing accounts; remove the public `existing` variant. `requestEmailVerification(email: string): Promise<RegistrationCodeResult>` and `completeEmailVerification(input: { email: string; code: string }): Promise<'completed' | 'invalid'>` use domain-separated proof and quotas and cannot change an account email or password.

- [x] Add failing tests comparing existing/new registration responses and retry schedules, wrong/replayed/expired codes, concurrent sends/completion, four-send/five-guess budgets, enqueue rollback, delayed drain, stale jobs after resend/completion, and no code lifetime extension. Verify existing accounts cannot be overwritten by registration.
- [x] Add tests that an unverified legacy user is blocked at sign-in, verifies by inbox proof, and then signs in; missing/verified accounts receive neutral verification-request responses. Valid registration creates verified users. Unknown/public failures never distinguish account existence.
- [x] Run isolated `auth-signup.integration.test.ts`, `email-verification.integration.test.ts`, and registration browser regressions; expect new cases to fail.
- [x] Make code reservation and encrypted outbox enqueue atomic, with one registration state machine. Start fixed five-minute expiry at issuance, count sends on enqueue and never refund provider failures into an unlimited send loop. Keep per-address counters for both account cases; queue private sign-in/recovery instructions for existing accounts. Invalid/cooldown/expiry responses depend on proof or request budgets, not existence. Workers cancel stale registration jobs before sending where possible.
- [x] Add the same-code lifetime/guess-budget guarantees for legacy email verification, enable `requireEmailVerification`, and update Vietnamese UI to say email was requested. Login routes unverified users to the proof form without accepting a session. Inventory affected users only through an authenticated/local operational procedure.
- [x] Repeat tests and password-reset regressions; expect PASS. Commit `feat(auth): conceal registration membership and verify legacy accounts`.

## Task 6: MFA sessions, enrollment, and browser/WebView flow

**Files:** Modify auth schema/client/server, auth hooks, auth form, Settings view, session readers, proxy; create `src/features/auth/mfa.ts`, `src/features/auth/components/two-factor-form.tsx`, `src/features/settings/components/two-factor-card.tsx`, `src/app/(auth)/two-factor/page.tsx`, generated Drizzle migration, `tests/integration/mfa.integration.test.ts`, `tests/e2e/mfa.spec.ts`; extend mobile/notification route integration coverage and schema cleanup.

**Interfaces:** Better Auth's `twoFactor`/`twoFactorClient` manage challenge sessions and enrollment. `getMfaEnrollmentAllowed(): boolean` gates only new enrollment. `verifySensitiveFactor(input: { userId: string; code: string; kind: 'totp' | 'recovery' }): Promise<void>` is server-only, validates an already-enrolled factor, consumes replay-sensitive proof atomically, and cannot create a login session. It does not enable or replace a pending factor.

- [x] Write failing integration tests for incomplete-password-step isolation across browser actions, mobile APIs and notification APIs; confirmed enrollment; wrong/expired codes; backup-code replay under concurrency; trust-device attempts; password-reset preservation of MFA; enrollment flag off for an already-enrolled account; and stale pre-enrollment sessions/cookie caches. Add browser tests for cancellation, reload, errors, enrollment confirmation, recovery-code display, and WebView-sized challenge navigation.
- [x] Run isolated `mfa.integration.test.ts` and `tests/e2e/mfa.spec.ts`; expect regressions to fail.
- [x] Add the installed plugin's entire schema, including `verified`, `failedVerificationCount`, and `lockedUntil`, using current package source as the authority. Explicitly encrypt stored setup secrets/recovery material through supported plugin facilities. Do not import unsupported deep internals. If public APIs cannot verify sensitive factors without session side effects, use a supported reusable server adapter with focused contract tests rather than invoking sign-in verification blindly.
- [x] Keep the plugin installed for all deployments once enrollment is possible. Gate only enrollment; force TOTP method and `trustDevice: false` on the server, reject passwordless/OTP enrollment and device-trust bypasses. Only confirmed TOTP enrollment activates MFA. Revoke other sessions when activating MFA and ensure the retained session has completed factor proof. Password sign-in must route `twoFactorRedirect` responses to the challenge screen, including post-registration login. Existing native shell uses the shared same-origin web screens; test those URLs remain in the WebView.
- [x] Implement Vietnamese setup URI/secret entry, TOTP confirmation and one-time backup-code save display using existing accessible form controls. No external QR service, persistent browser storage, or raw server logging. Explain before enrollment that losing both factor and recovery codes prevents automatic recovery.
- [x] Repeat tests plus mobile/notification API authorization regressions; expect PASS. Commit `feat(auth): add verified TOTP enrollment and MFA login challenges`.

## Task 7: Reauthenticate sensitive account changes

**Files:** Create `src/features/auth/reauthentication.ts`, `src/features/auth/security-actions.ts`, `tests/integration/auth-sensitive-actions.integration.test.ts`; modify Settings actions/service/schema, deletion/password/two-factor cards, auth hooks, settings integration/browser tests.

**Interfaces:** `reauthenticateSensitiveAction(input: { headers: Headers; expectedUserId: string; password: string; factor?: { kind: 'totp' | 'recovery'; code: string } }): Promise<void>` validates authoritative session, quotas, current password and enrolled factor for one operation. No reusable client flag or proof token is accepted. `changePasswordSecureAction`, `disableMfaSecureAction`, and `replaceRecoveryCodesSecureAction` provide typed safe action results, call this guard, and invoke supported server APIs with narrowly scoped internal context.

- [x] Add failing tests: valid session plus typed confirmation alone cannot delete; wrong password/factor and account mismatch do not mutate records; direct HTTP password-change/MFA-disable/backup-regeneration endpoints cannot bypass fresh proof; old password length remains supported; factor replay cannot authorize concurrent destructive changes; all other sessions are revoked after password change; deleted accounts lose all sessions.
- [x] Run isolated `auth-sensitive-actions.integration.test.ts` and existing settings tests; expect new regressions to fail.
- [x] Add password and conditional factor inputs to deletion and credential-management UI. Use server-side verification before mutations, enforce quotas before expensive work, and recheck authoritative session ownership immediately before deletion. Require fresh factor proof for disabling/replacing an already-enabled factor; never ask the plugin to enroll a replacement factor as proof of the old one.
- [x] Prevent direct public mutations from bypassing guards using auth middleware/disabled endpoint policy verified against the installed library; server wrappers must still validate proof and cannot rely on forgeable headers. Force `revokeOtherSessions: true` server-side and remove the opt-out. Keep account-ID and typed deletion confirmation guards; clear entered secrets on close/success.
- [x] Repeat tests and Settings browser regressions; expect PASS. Commit `feat(auth): require fresh credentials for sensitive account mutations`.

## Task 8: Rollout, operational checks, and final verification

**Files:** Create `docs/operations/authentication.md`, `docs/verification/authentication-hardening.md`; modify `.env.example`, test fixture setup and approved design/plan status as justified by evidence. Avoid provisioning external services or editing `.env` credentials.

- [x] Add remaining regression cases from Review Focus to their owning suites; ensure every supported session reader observes revocation and incomplete MFA rejection. Confirm DB fixtures include additive tables and isolation guards. Reconcile existing e2e helper credentials with 15-character new-password policy.
- [x] Run `node node_modules/typescript/bin/tsc --noEmit`, `node node_modules/eslint/bin/eslint.js .`, full unit suite, full isolated integration suite, targeted auth/settings/navigation browser suites, mobile TypeScript check, and `next build` with non-production isolated configuration. Expect PASS; record any environment limitation honestly. Do not run production migration/build hooks against real production URLs.
- [x] Verify additive migrations against an isolated database and build before toggling flags. Document exact required environment variables, key generation/version rotation, MFA key-loss consequences, protected drain request, every-minute external schedule, sender quotas/SPF/DKIM/DMARC verification, redacted metrics, and alert thresholds (oldest eligible queued job over 60 seconds or three consecutive drain failures). External alert and scheduler setup remains explicitly outstanding until configured by an operator.
- [x] Document deployment order: additive migrations; compatible server/client; sender/drain/alerts; outbox enablement; verified-legacy-user checks; browser/WebView MFA acceptance; MFA enrollment enablement. Explain rollback cannot disable MFA checks for enrolled users, and production proxy/HTTPS cookies need staging evidence.
- [ ] Obtain one fresh final code review of the complete change against this plan and spec. Resolve important findings with failing regressions and passing checks; record remaining operational limitations. Commit `docs(auth): document verified rollout and recovery operations`.

## Plan self-review

All six design areas have an owner: passwords (2), MFA (6), sensitive/session policy (1, 6, 7), enumeration/abuse (3, 5), durable email (4, 5), deployment/operations (1, 8). Each Review Focus condition has explicit tests in its owning task. Task interfaces avoid session-issuing MFA calls for destructive proof and preserve transaction ownership for registration/outbox changes. Runtime is now available without installing software; isolated database and real deployment checks remain prerequisites for their respective assertions.

## Execution handoff

The user approved the design, plan and native inline execution. Initial implementation was committed as `c4f27ee`; the integrated commit boundary and review fix pass are documented in the verification record. Local implementation and test work is complete. The interrupted independent review and production acceptance gates remain explicitly open; no deployment was performed.
