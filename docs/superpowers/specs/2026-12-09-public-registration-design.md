# Monetra public registration

## Goal

Open Monetra registration to anyone who can receive and enter a code sent to their email address. Remove the signup allowlist and its production deployment requirements. Existing accounts continue to use the current email and password sign-in, including accounts created before email verification.

Verifying a code proves access to the inbox at registration time. Registration accepts any syntactically valid address supported by the existing auth stack and relies on the code to verify it. Password recovery, changes to existing accounts, and redesigning the login page are outside this change.

## Approaches

- **Verify before creating the account.** A temporary registration record holds the code and resend state. Monetra creates the account and its starter data only after a correct code is submitted. This is the selected approach. It keeps abandoned signups out of the account database and makes the cooldown apply to the attempt itself.
- **Create an account and activate it after verification.** This is closer to today's account creation flow but would require a pending-account state, cleanup, a way to resume abandoned registrations, and sign-in rules that distinguish pending accounts from existing users.

## Registration rules

- Normalize addresses consistently with Better Auth and use the normalized address as the key for all registration attempts, including concurrent requests, new browser sessions, and requests that vary only in casing. Preserve subaddressing and provider-specific address syntax.
- Start with the email address. Submit the code, display name, and password together to finish registration. Keep the current password policy and Vietnamese copy. Give the user an option to correct their email address. Any existing registration state stays keyed to the original address.
- Generate a six-digit numeric code, including leading zeroes. A code is valid for five minutes after the mail provider accepts it. A repeat request during that window reuses the current registration state. Once it expires, the user can request a fresh code. Only the newest code can be used.
- Allow one initial send and three resends per registration cycle. When the fourth code expires unused, block new code requests for that address until two hours after its expiry. The cooldown applies to registration only. After the cooldown, the next request begins a new cycle.
- As an implementation default, a partially used cycle resets after two hours of inactivity measured from the last code's expiry. Earlier attempts keep their remaining send allowance until that time.
- Limit guesses per code and throttle public requests by requester as well as by address. Five guesses per code is the proposed default. Exhausting the guess limit invalidates the current code, and its original expiry still governs when the next send is available. The client uses server-provided availability times for countdowns and the server enforces every limit.
- Keep responses to requests for codes generic when an email already has an account. Leave its account, password, and sessions intact. Finishing registration requires a valid code, valid account fields, and an email address that is still available. After completion the new account is verified and the user enters Monetra with its default cash wallet and categories.

## Auth and persistence

- Use shared Postgres state for registration so the rules hold across Vercel instances. Store a keyed digest for comparison and only the minimum metadata needed for delivery retries, attempts, expiry, and cooldown. If sending requires recoverable code material, protect it with a server secret and discard it after the send is resolved. Keep codes and credentials out of logs. Remove completed records and prune expired abandoned records once their state is no longer needed for enforcement.
- Serialize or atomically condition state transitions per address. Reserve a delivery before calling the provider and use a stable idempotency key for retries of that delivery. Set bounded provider timeouts. A confirmed failure permits retry without consuming another send. An ambiguous result retries the same delivery until resolved or until a bounded recovery window expires. After an unresolved window, count the delivery as used and use its reserved expiry for resend and cooldown enforcement.
- Route all new password account creation through server-side verification. Cover Better Auth's direct signup endpoint so it cannot create an account without verification. Use Better Auth's password hashing and sign-in/session handling. Maintain the verification check, consumption, new user and credential records, and starter data as one atomic completion. Persist unsuccessful guess counts even when registration fails. Existing sessions and the ability to sign in do not depend on the `emailVerified` flag.
- Leave the exact route integration, transaction strategy, requester throttle thresholds, and accessible form details to implementation. Use the installed Better Auth and Next.js behavior to choose the integration, and verify the public registration and existing sign-in entry points.

## Email and deployment

- Use Resend's HTTP API as the proposed sender, configured with `RESEND_API_KEY` and `REGISTRATION_FROM_EMAIL`. Production delivery requires a verified sending domain and a valid key. Keep keys in deployment configuration and keep external credentials out of automated tests. [Verified sending domains](https://resend.com/docs/dashboard/domains/introduction) · [Idempotent email sends](https://resend.com/docs/dashboard/emails/idempotency-keys)
- Remove `ALLOWED_EMAILS` from runtime auth, environment examples, deployment validation, and current deployment instructions. Document provider setup and production smoke checks. Fail registration safely when delivery is unavailable so existing sign-ins can continue at runtime.

## Verification

Exercise the production-shaped registration path with a controlled clock and test sender. Cover successful verification and starter data, missing or incorrect codes, guess limits, leading zeroes, expiry boundaries, three resends, the final code remaining usable for its full window, the two-hour cooldown, and restart after cooldown. Cover address normalization, parallel send or completion attempts, provider failures, direct signup bypass prevention, and successful sign-in for an existing account with `emailVerified = false`. Smoke-test real delivery on a configured deployment before opening registration there.
