# Registration follow-up implementation plan

**Goal** Protect existing accounts during verified registration and diagnose Gmail inbox placement.

**Architecture** Use the same case-insensitive lookup before reserving email delivery and again before creating an account, inside the per-address transaction. Return `existing` on code requests and surface the existing sign-in prompt immediately. Keep Gmail SMTP and use the receiving mailbox's authentication results to diagnose filtering.

**Spec** `docs/superpowers/specs/2026-12-10-registration-follow-up-design.md`

## 1. Verify the duplicate registration response

- [x] In `tests/integration/auth-signup.integration.test.ts`, assert that an existing address returns `existing` without sending mail, including mixed-case legacy accounts. Exercise a valid code issued before account creation and confirm the preexisting user and credential remain intact.
- [x] In `src/features/auth/registration-repository.ts`, use `lower(btrim(${user.email}) collate "C") = ${email}` to match stored addresses. Reuse this check before reserving a send and before creating an account. Preserve the existing insert conflict target.
- [x] In `tests/e2e/registration.spec.ts`, mock an `existing` reply to the first request and assert that the Vietnamese alert and login link are visible and that the form stays on the email step.
- [x] Run type checking, lint, and the focused tests against a disposable database and local app server.

## 2. Diagnose Gmail delivery

- [x] In `docs/DEPLOYMENT.md`, document the distinction between Gmail SMTP acceptance and recipient inbox placement, and record how to check the recipient's SPF, DKIM, DMARC and spam explanation. Preserve the Google SMTP and Vercel setup.
- [ ] Check a received spam sample and test one message per controlled mailbox on a configured Preview. Record only placement and authentication results. Use that evidence to decide whether a sender or deployment change is needed.
