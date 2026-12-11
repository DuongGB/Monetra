# Authentication operations

Monetra retains Better Auth 1.7.29 and PostgreSQL sessions. Passwords created or replaced now require 15–128 Unicode code points after the verifier's NFKC normalization and pass a local common-password check plus Pwned Passwords screening against that same canonical credential. Only a five-character SHA-1 prefix leaves the server; lookup failure blocks credential creation with a retry message. Existing shorter credentials continue to work at login and reauthentication.

## Production configuration

Use Vercel's environment settings for the following server-only values. Never put secrets in `NEXT_PUBLIC_*`, commit `.env`, or paste values into logs.

| Setting | Requirement |
| --- | --- |
| `BETTER_AUTH_URL` | Canonical HTTPS origin, without credentials, query, fragment or a path |
| `AUTH_TRUSTED_ORIGINS` | Comma-separated exact HTTPS origins, including the auth origin; no wildcards |
| `BETTER_AUTH_SECRET` | Preserve the existing generated secret; changing it affects signed sessions and encrypted MFA records |
| `AUTH_EMAIL_KEY_VERSION` | Short identifier for the current mail encryption key, initially `v1` |
| `AUTH_EMAIL_ENCRYPTION_KEY` | Independently generated 32-byte base64 AES key |
| `AUTH_EMAIL_PREVIOUS_KEYS` | Optional JSON map of previous mail key versions to keys, held in secret storage |
| `AUTH_EMAIL_DRAIN_SECRET` | Independent generated secret of at least 32 characters |
| `AUTH_EMAIL_OUTBOX_ENABLED` | Set `true` only after migrations, drain scheduling and monitoring are ready; production enqueue is otherwise unavailable |
| `AUTH_MFA_ENROLLMENT_ENABLED` | Set `true` only after browser and supported WebView/device acceptance; setting `false` never bypasses already-enrolled MFA |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Dedicated sender and Google application password |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Runtime pooled and migration direct connections, respectively |

Generate each new secret independently with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Do not replace the current auth secret during this rollout. Configuration validation rejects common placeholders and malformed values; it cannot prove randomness.

Production auth mutation requests trust only Vercel's validated `x-vercel-forwarded-for`, with `VERCEL=1`. Missing or invalid platform attribution fails closed with a retryable response. Deployment behind another host/proxy requires a reviewed trusted-header adapter first. Local development uses a bounded shared requester quota.

## Delivery and monitoring

Configure an external scheduler to POST to `/api/cron/auth-email` every minute with `Authorization: Bearer <AUTH_EMAIL_DRAIN_SECRET>`. This change does not provision that scheduler. Browser cookies do not authorize the drain. The endpoint returns private no-store counters and `oldestQueuedAgeSeconds`; do not publish or cache the response.

Messages are encrypted with AES-256-GCM, bound to their job ID and key version, and inserted in the same transaction as registration proof. Workers claim at most ten jobs per drain with 60-second leases and fencing tokens. They renew a still-owned lease and persist the attempt count before SMTP submission, so process failure cannot create an uncounted sixth submission. SMTP acceptance is not transactional: an accepted message followed by a lost response may be delivered again, always with the same logical code/link. There are at most five attempts, delayed 15/30/60/120 seconds, and delivery stops before original expiry. The every-minute scheduler is a fallback; deferred work attempts immediate delivery.

Sensitive payloads are purged on acceptance, final failure or expiry. Redacted terminal job metadata is retained for seven days, then removed in bounded batches. Registration jobs are checked against the current proof before delivery; already-completed/replaced proof is not intentionally resent. Registration codes last five minutes from issuance, allow five wrong guesses, and share the four-send/two-hour cooldown across retries. SMTP failures do not refund send budgets.

Monitor the drain response and the redacted `[auth-email-drain]` and `[auth-email-enqueue-failed]` events. Alert when an eligible queued job is older than 60 seconds, a drain reports permanent failures, enqueue fails, or three scheduled drains fail consecutively. Set the external monitor to detect a missing scheduler heartbeat as well. Counters report SMTP acceptance, not inbox delivery. Check sender quota, application-password validity, spam placement and the sender's applicable SPF/DKIM/DMARC configuration before launch. No external alert integration is provisioned by this change.

For mail key rotation, move the previous version/key into `AUTH_EMAIL_PREVIOUS_KEYS`, generate a new independent current key and bump the version. Retain old keys until their queued jobs have expired or drained; then remove them from secret storage. Losing an encryption key makes its pending mail unreadable. Never change a key under the same version while jobs remain. Auth-secret rotation has separate consequences for cookies, email HMAC quota keys and Better Auth's encrypted MFA secrets/recovery codes; use a separately reviewed migration rather than a blind replacement.

## Account recovery and MFA

Registration and verification requests return neutral responses. Existing-account registration instructions are private email. Legacy unverified users use `/verify-email`; do not bulk-mark them verified. Password-reset messages carry a single-use token in the URL fragment, expire after 30 minutes, and resetting a password revokes existing sessions while preserving MFA.

MFA enrollment requires the current password and an authenticator code before activation. Each verified session is bound to the active factor record. Session lookup and protected authentication endpoints reject unbound sessions, including a password-only session inserted concurrently after activation cleanup. Removing/replacing the factor invalidates old bindings through foreign keys. Explicit cancellation consumes the signed login challenge so replaying its old cookie cannot complete login. Users must save recovery codes; the application does not offer email-only MFA removal. Losing both authenticator and all recovery codes prevents automatic recovery. Trusted-device skipping and OTP/email-only MFA enrollment are disabled.

Deleting an account requires the typed confirmation, the current password, and a fresh enrolled factor when applicable. Changing a password, disabling MFA, or replacing recovery codes likewise requires fresh proof. Recovery codes are consumed atomically. Sensitive TOTP proof is replay-limited by time step, so reusing the same code for another sensitive action may require waiting for the next code. Password changes always revoke other sessions.

## Rollout and rollback

1. Back up the database and apply additive migrations `0011_bent_thunderbolt_ross`, `0012_majestic_earthquake` and `0013_closed_maverick` through the existing direct-connection migration process. No production migration was executed during implementation.
2. Deploy compatible server and client code with new enrollment disabled. Configure all production secrets and exact origins first; runtime and build fail on invalid production configuration.
3. Configure the protected every-minute drain and alerts. Verify real SMTP delivery, retry handling, HTTPS cookies, trusted IP attribution and origin rejection in staging. Enable `AUTH_EMAIL_OUTBOX_ENABLED=true` when ready; until then registration/recovery is intentionally unavailable in production.
4. Verify legacy inbox proof, stronger password changes, session revocation, browser MFA and the supported native WebView/device flow. Inventory unverified legacy users through a protected operator query without publicly listing addresses.
5. Enable `AUTH_MFA_ENROLLMENT_ENABLED=true` only after those checks. The plugin must remain installed even if new enrollment is disabled later.

Rollback may stop new enrollment and new email enqueueing while retaining compatible schema, MFA enforcement and persistent session-to-factor checks. Do not deploy a pre-MFA server over enrolled users: it could accept password-only login. Do not drop columns/tables containing active recovery state or session assurance. Disabling the outbox flag does not cancel safe draining of already-issued jobs.

## Local verification

Use the Node.js runtime on PATH, `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`, and `pnpm test:integration`. Integration fixtures require `NODE_ENV=test` and an explicit separate `TEST_DATABASE_URL` whose database name identifies it as a test database; fixtures truncate application tables. The environment check prevents the application connection selector from silently choosing a different database. Migration and application databases must differ from the test target.

For an isolated browser run, set `MONETRA_E2E_BASE_URL` and `MONETRA_E2E_SERVER_COMMAND`, direct runtime `DATABASE_URL` to the already-verified test database, and use a separate `MONETRA_BUILD_DIR` beginning `.next-auth-`. The test-only preload `tests/helpers/e2e-auth-network.mjs` mocks the external breach lookup in that test process. There is no production configuration switch to bypass screening. Disable outgoing SMTP for browser tests. Browser emulation and mobile TypeScript checks do not establish native device acceptance.
