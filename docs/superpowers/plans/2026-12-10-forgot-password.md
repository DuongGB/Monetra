# Forgot Password Implementation Plan

**Goal** Let people recover a Monetra account using a link emailed to the address they enter on the forgot-password screen.

**Architecture** Use Better Auth’s existing reset endpoints and verification storage. Schedule reset email delivery with Next.js `after` and reuse Monetra’s Gmail transport. Put the token in the link fragment and submit it to Better Auth in the request body.

**Tech stack** Next.js App Router, Better Auth, Drizzle, PostgreSQL, Nodemailer, Vitest, and Playwright.

**Spec** `docs/superpowers/specs/2026-12-10-forgot-password-design.md`

## Constraints

- Vietnamese forms and email, with the existing 8–128 character password policy.
- Identical confirmation for registered and unknown email addresses, limited reset requests and submissions, and a 30-minute single-use link.
- After a successful reset, revoke existing sessions and return to `/login`.

## Task 1 · Server and email

- [x] Extract the existing Gmail transport and its delivery result into `src/features/auth/gmail-mail.ts`. Retain the registration subject, text, message ID, timeouts, and result handling in `registration-mail.ts`.
- [x] Add `sendPasswordResetEmail(email: string, url: string, token: string): Promise<void>` in `src/features/auth/password-reset-mail.ts`. Construct `new URL('/reset-password', url)` and set `link.hash = new URLSearchParams({ token }).toString()`. Send it with the Vietnamese subject `Đặt lại mật khẩu Monetra` and log a generic message on delivery failure.
- [x] In `src/lib/auth.ts`, use `after(() => sendPasswordResetEmail(user.email, url, token))` in `sendResetPassword`, configure `resetPasswordTokenExpiresIn: 30 * 60` and `revokeSessionsOnPasswordReset: true`, and add rate limits for `/request-password-reset` and `/reset-password`.
- [x] Add focused integration coverage for equal registered and unknown responses, deferred email creation, expiry, single use, password changes, and revoked sessions. Run the password reset integration test against the isolated test database.

## Task 2 · Auth screens

- [x] Extract the shared auth layout into `src/features/auth/components/auth-page-shell.tsx`. Keep the same styles on login and registration, and add the forgot-password link to the login password field.
- [x] Add `/forgot-password` to the auth route group and give it an email form using `authClient.requestPasswordReset({ email: email.trim().toLowerCase() })`. On success, show the approved generic confirmation and a link to `/login`.
- [x] Add `/reset-password` outside the signed-out-only layout so links work in a browser that already has a session. Read the fragment in the browser. On matching valid passwords, call `authClient.resetPassword({ token, newPassword })`, then replace the page with `/login` and show success. Offer `/forgot-password` when the token is missing or rejected.
- [x] Allow both recovery routes through `src/proxy.ts`. Add browser coverage for navigation, generic feedback, confirmation mismatch, invalid links, and the successful return to login.
- [x] Run type checking, lint over `src` and `tests`, and the relevant automated tests.
- [ ] Check actual delivery on a protected preview using a test account and inbox.
