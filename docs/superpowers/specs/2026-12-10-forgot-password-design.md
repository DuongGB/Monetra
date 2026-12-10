# Forgot password

## Goal

Let a signed-out Monetra user recover access to an existing account by entering the account email and opening a reset link sent to that address. Recovery requires access to the account mailbox. Support-assisted recovery is outside this feature.

## Approaches

- **Email a reset link (selected).** The user opens the email and goes straight to the new-password form. Better Auth provides the reset token and password update.
- **Email a six-digit code.** The user can enter the code on a different device from the one they use for email. This matches sign-up and adds a code entry step to recovery.

## User flow

1. On `/login`, the user selects **Quên mật khẩu?** and goes to `/forgot-password`.
2. The user enters their account email and selects **Gửi liên kết đặt lại**. For a valid email, the normal response is always “Nếu email này có tài khoản Monetra, bạn sẽ nhận được liên kết đặt lại mật khẩu.” The page also offers a way back to sign-in.
3. The Vietnamese email links to **Đặt lại mật khẩu**. The user enters and confirms their new password using Monetra’s existing 8–128 character policy. An invalid, expired, or used link offers a way to request a new one.
4. A successful reset ends existing sessions and returns the user to sign-in with a success message.

## Implementation decisions

- Use Better Auth’s built-in password reset flow with a 30-minute, single-use token and a return path on Monetra’s configured origin. Opening the link shows the form. Submitting a valid new password consumes the token.
- Reuse the existing Gmail SMTP configuration. Process email delivery independently of the public response so delivery failures and SMTP latency do not reveal whether an account exists. Apply server-side rate limits to both reset operations. Exclude reset secrets from application logs and referrers.
- Use Monetra’s existing auth styling and Vietnamese copy for both forms. Keep registration and the signed-in password change as separate flows.

## Verification

Check registered and unknown email responses, mailbox delivery on a configured preview, expired and used links, password validation, sign-in with the new password, rejection of the old password, and revocation of existing sessions.
