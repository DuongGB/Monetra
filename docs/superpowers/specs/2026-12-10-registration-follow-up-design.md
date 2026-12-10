# Registration duplicates and Gmail delivery

Monetra must refuse a second registration for the same email regardless of casing, including accounts created before public registration. Clicking **Gửi mã xác thực** for an existing account shows the Vietnamese message and sign-in link immediately and skips email delivery. Existing account data and credentials stay intact.

## Approaches

- The selected approach checks for an account before reserving delivery and returns the notice under the existing request rate limit. This means someone who submits an address can learn whether it is registered. The completion transaction repeats the check for accounts created after a code was sent. The email constraint and registration lock still protect concurrent submissions.
- Checking only after verification keeps account membership private and requires existing users to receive and submit a code. The latest request explicitly moves the notification to the send button.
- Keep Google Gmail SMTP, as approved. Diagnose spam placement from the recipient's authentication results and Gmail's spam explanation. A transactional provider with a verified domain was considered and would require a provider and DNS change.

Verify the public API and form behavior for an existing account and keep addresses with provider-specific aliases distinct. For email, check production-shaped Gmail delivery to controlled inboxes and record placement and authentication. Never include verification codes or credentials in diagnostic records.
