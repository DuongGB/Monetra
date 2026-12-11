# Production authentication hardening

Date: 2026-12-11
Status: approved by the user on 2026-12-11. The user selected the recommended approach of hardening Better Auth and subsequently approved this detailed design.

## Intent

Protect Monetra users and their financial records against stolen credentials, stolen sessions, account discovery, and unreliable account recovery. Retain the existing Better Auth, PostgreSQL, Next.js, and Vietnamese interface.

## Approaches

1. **Harden Better Auth (selected).** Retain accounts and sessions while adding stronger authentication, consistent abuse protection, and reliable recovery. Monetra remains responsible for maintenance and operations.
2. **Migrate to a managed identity provider.** Delegate more identity operations, with migration work, external service dependencies, and possible recurring cost. Authorization would still belong to Monetra.

The user selected option 1 following the source review and approved the engineering policies below.

## Current state

- Custom registration verifies a six-digit email code before creating a verified user, credential account, and default data in one transaction. Codes expire after five minutes and allow five wrong guesses. Direct Better Auth signup is disabled.
- Better Auth manages password hashing, database sessions, database rate limiting, and password reset. Reset identifiers are configured for hashing and password resets revoke sessions.
- Registration reveals account existence. Its Vercel-only requester identification differs from Better Auth's header configuration; unidentified clients share one quota bucket.
- Passwords have an eight-character minimum. No MFA or passkey plugin is configured. Login currently enforces the same client-side minimum as new passwords.
- Account deletion checks session ownership and a typed confirmation, but does not reauthenticate.
- Password recovery uses Next.js deferred work and Gmail SMTP. Unconfirmed delivery only logs a warning.
- The route proxy checks cookie presence for navigation; server session and ownership checks provide the security boundary.
- Production deployment validation already checks several required settings, secret length, and an HTTPS prefix. Extend it rather than building a second independent validator.

## Goals and limits

Enforce security on the server, preserve account isolation, preserve existing users' login access, make recovery failures observable, and keep secrets out of logs and browser storage. No provider migration, social login, passkeys, billing, or unrelated page redesign is included. No production deployment, credential rotation, or external scheduler creation is performed automatically.

Do not claim production readiness from source review or unit tests alone. Deployment checks and operational prerequisites below remain required.

## 1. Passwords and verified identities

- Set a consistent minimum of 15 characters and maximum of 128 for registration, password changes, and resets. Permit spaces and passphrases; do not add arbitrary composition rules or periodic rotation.
- Existing shorter passwords must continue to work at login and reauthentication. Update client-side login validation independently of the new-password policy. Verify the installed library does not reject existing credentials merely because the creation policy changed.
- Apply the same server-side common/breached-password screening to all three credential-creation paths, including direct Better Auth endpoints. Use a local common-password blocklist plus a privacy-preserving breached-password lookup that sends only a hash prefix. Never send a password or full hash. Bound its request duration; temporary lookup failure returns a clear retryable error for credential creation and leaves current credentials unchanged. Login does not depend on this lookup.
- Require verified email for password sign-in. Existing users marked unverified need a rate-limited email-code verification path before this requirement is switched on. Do not mark legacy users verified without proof. Inventory affected users during rollout without exposing their identities publicly.

## 2. Authenticator-app MFA

- Use Better Auth's TOTP two-factor plugin and client integration, with its supported schema and migration. Confirm installed-version behavior before implementation; retrieved Context7 material currently resolves to 1.7.15 while package.json requests 1.7.29.
- Offer MFA enrollment in Settings. Require the current password, display the setup secret/URI locally, require a valid authenticator code before declaring enrollment complete, and show one-time recovery codes with a clear save instruction. A QR rendering is an implementation choice; do not send the setup URI to an external QR service.
- MFA is opt-in for this release. All new passwords still require 15 characters, including for enrolled users. Registration email codes prove inbox ownership and are not advertised as login MFA.
- After password sign-in for an enrolled account, require TOTP or a one-time recovery code before creating a usable application session. Display a dedicated Vietnamese verification screen. Set device trust explicitly to false for this release.
- Support cancellation, expired challenges, wrong codes, retry limits, and return to login. Never navigate into the application simply because the password step returned a response without an error.
- Disabling MFA or replacing recovery codes requires the current password and fresh proof of the enrolled factor. Recovery codes are single-use. Password reset does not silently disable MFA or bypass the second-factor challenge.
- There is no unauthenticated email-only MFA removal path. Users who lose both authenticator and recovery codes cannot automatically remove MFA; communicate this before enrollment.
- Verify all supported clients. A native app exists under apps/mobile and uses a WebView dependency. Verify its actual authentication flow and add challenge handling where needed in the same rollout. The existing mobile APIs must reject incomplete MFA challenges. Keep MFA enrollment behind a deployment flag until supported native clients can complete the challenge.

## 3. Sensitive actions and session policy

- Account deletion retains the typed confirmation and account-ID mismatch guard, and additionally requires the current password on the server for that deletion attempt. MFA users must also supply fresh TOTP or a recovery code. Use a server-only verification path that cannot issue a new login session or create a reusable client-provided authorization flag.
- Apply rate limits before expensive password verification; recheck the session and ownership immediately before deletion. Failed proof leaves every record unchanged. Successful deletion invalidates sessions through the existing account cleanup.
- Password change retains current-password verification and always revokes other sessions server-side. Remove the option to retain them. For MFA users, require fresh factor proof for changes rather than relying solely on a previously authenticated session.
- Keep database-backed sessions with explicit seven-day expiry and one-day refresh interval. These values describe rolling expiry, not a guaranteed seven-day absolute maximum. Require direct credential proof for the sensitive operations above regardless of session age.
- Use HTTPS-only Secure, HttpOnly, same-site cookies in production. Retain the library's CSRF/origin protections and narrowly scoped production origins. No wildcard production trust, browser-local-storage tokens, or shared cross-user session caching.
- Cookie presence in the proxy remains a navigation optimization. Every protected action/API and ownership query must continue to validate the actual session. Authentication outages return a retryable service error and never authorize a request.

## 4. Enumeration and abuse protection

- The registration send endpoint must return the same public status/body shape for existing and new valid emails, including the same nominal expiry/countdown. Rate-limit responses may differ based on requester behavior, never account existence.
- Existing accounts receive a private message explaining sign-in/recovery. A completed registration code cannot modify an existing account. Completion failures use a neutral message that does not reveal account existence. Remove explicit existing-account UI branches.
- Perform delivery asynchronously for both account cases to avoid a direct SMTP timing distinction. Normalize emails consistently, retain strict body limits, and preserve registration's per-email send/guess limits and transaction locking.
- Centralize trusted client-IP extraction for Vercel deployment using platform-overwritten headers verified against current hosting documentation. Do not accept arbitrary forwarding headers as identity. Local development may use a bounded shared fallback; production with missing trusted identity fails closed for public credential mutations with a retryable error rather than silently sharing one global bucket.
- Add atomic shared quotas by requester and normalized-email HMAC for login and recovery, and by session/account for sensitive actions. Preserve database sharing across instances. Server-only auth calls need explicit quotas; do not assume public HTTP middleware covers them.
- Start with existing IP limits (login/change/reset: five/minute; reset request: three/minute; registration send: ten/minute and completion: thirty/minute). Add account-targeted login/recovery ceilings with temporary cooldowns, no permanent lockout, and generic Retry-After responses. Exact ceilings may be tuned by the implementer with documented rationale and concurrency tests.

## 5. Durable email delivery and observability

- Retain Gmail transport initially. Add a database outbox with an authenticated drain endpoint for an external scheduler. Next.js deferred work may trigger an immediate attempt after commit, while the scheduler handles durable retries after worker/process failure.
- Do not store plaintext passwords, codes, reset links, TOTP secrets, or recovery codes in outbox logs. Encrypt sensitive mail payloads with a dedicated server-only key; store key version, expiry, retry metadata, and an idempotency key. Keep encryption keys outside the database. Require an encryption key in production deployment validation and document rotation and retention.
- Workers claim jobs atomically with leases, so concurrent drains do not normally deliver twice. SMTP acceptance can be ambiguous; treat delivery as at-least-once. Retries reuse the same logical code/link, and never mint a fresh credential implicitly. Stop before token expiry and delete sensitive payloads on success, expiry, or final failure.
- Preserve registration's send/guess budgets and one-use completion guarantees when moving delivery into the outbox. Define one owner for reservations and lease transitions; do not maintain conflicting state machines. A queued code's five-minute lifetime begins at enqueue/issuance, and retries must not extend it. The UI says the email was requested rather than claiming delivery.
- Use a finite retry schedule, bounded batches, provider-aware backoff, and redacted structured events for enqueue, acceptance, retry, expiry, and permanent failure. Alert on sustained failures and oldest queued age; do not log raw identifiers, credentials, cookies, or request bodies.
- Document the drain schedule, protected credentials, monitoring setup, sender limits, and SPF/DKIM/DMARC checks as operational prerequisites. Keep reset and registration responses neutral even when delivery fails.

## 6. Deployment and rollout

- Validate production at build and runtime: parse a canonical HTTPS auth URL with no credentials/query/fragment and the supported root path; require explicit allowed origins, non-placeholder high-entropy secrets, valid mail settings, outbox encryption key, and scheduler authorization secret. Length checks cannot prove entropy; provide secure-generation instructions and reject known examples.
- Apply additive schema migrations first, deploy compatible server/client code, configure the email drain and monitoring, then enable the outbox and MFA feature. Test against isolated staging data and the real proxy/cookie environment before production enablement.
- Preserve the existing secret and password hashes; do not rotate credentials or log environment values during implementation. Document key loss and rotation consequences, particularly for encrypted MFA/outbox data.
- Keep changes reversible through deployment flags and additive migrations. Never roll back into a mode that accepts incomplete MFA challenges for an already-enrolled account.

## Acceptance and validation

- Existing eight-character credentials still sign in, but all new/reset/changed passwords enforce the new server policy. Direct endpoint calls cannot bypass screening.
- Unverified users cannot create a session without proof. Verified registration and legacy verification work without account discovery through public response differences.
- An MFA password step grants no financial API/action access. Wrong/expired codes fail; recovery-code replay fails; password reset preserves MFA. Exercise supported mobile and browser clients.
- A valid session alone cannot delete an account or perform a protected credential change. Wrong proof and concurrent replay leave data safe; revocation takes effect on subsequent requests.
- Quotas hold across concurrent instances, spoofed forwarding headers cannot reset quotas, and shared-IP users have a documented recovery/cooldown path.
- Outbox jobs survive worker termination, lease contention, SMTP timeout, and duplicate execution. Expired jobs never send valid credentials. Provider failure produces redacted events and operational alerts.
- Preserve cross-user authorization tests; add targeted integration and browser regressions for the changed flows, migration checks, TypeScript, lint, and relevant unit tests. Use only an isolated test database; existing integration helpers truncate tables.
- The current shell has no active Node.js version configured. Locate an available supported runtime or report this as a validation blocker before claiming checks passed. Do not change global runtime settings without need.

## Builder discretion

Choose helper/module boundaries, accessible control layout matching the existing interface, exact atomic quota implementation, encryption primitives from maintained platform/library facilities, and bounded retry intervals. Keep server authorization logic reusable across web actions and APIs. Resolve installed-version API compatibility through current documentation and focused tests. Do not add a paid provider or provision external services without a separate request.

## Design review

A fresh software security builder review returned "nothing important left" before handoff. The user subsequently approved the design. Implementation is tracked in the corresponding plan.

## References

Implementation note (2026-12-11): new-password policy and screening use the verifier's NFKC-normalized Unicode credential. MFA session authorization includes a persistent binding to the active factor, in addition to enrollment session cleanup, to reject concurrent stale password-only sessions. Cancellation consumes the signed challenge. See the [implementation verification record](../../verification/authentication-hardening.md) for results, review limitations and production gates.

- OWASP Authentication Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- Better Auth two-factor documentation: https://www.better-auth.com/docs/plugins/2fa
- Better Auth security documentation: https://www.better-auth.com/docs/reference/security
- Installed Next.js guides: node_modules/next/dist/docs/app/guides/authentication.md and data-security.md.
