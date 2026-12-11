# Authentication hardening verification

Date: 2026-12-11. Branch: `auth-production-hardening`. Implementation base: `a408a7a`; initial implementation: `c4f27ee`. This record covers the subsequent security fix pass as well. Code is implemented and locally verified; production deployment and operational acceptance have not occurred.

## Final checks

| Check | Observed result |
| --- | --- |
| Full Vitest unit project | 41 files, 272 tests passed |
| Full isolated integration project | 20 files, 81 tests passed |
| Targeted Playwright authentication/MFA, navigation and Settings regressions | 12 tests passed, one worker |
| Web TypeScript (`tsc --noEmit`) | Passed |
| Mobile TypeScript (`tsc --noEmit -p apps/mobile/tsconfig.json`) | Passed |
| Repository ESLint | Passed |
| Next.js production build | Passed with isolated test-database and synthetic staging configuration |
| Additive migrations 0011–0013 | Applied successfully only to the isolated test database |
| Desktop/mobile challenge inspection | Passed at 1440×1000 and 390×844; no mobile horizontal overflow |
| Visual artifact integrity | Passed, nine source/artifact files checked |

The runtime was Node.js 24.21.0. Browser checks used Chromium 159.0.8154.6. The final screenshots came from the final release production build; see [visual evidence](authentication-hardening/visual-evidence.json). Browser form tests mock selected responses; integration tests exercise actual auth APIs, PostgreSQL state, session assurance, recovery consumption and protected mutation boundaries. Browser screenshots do not prove native WebView/device acceptance.

Fixtures require `NODE_ENV=test` and an explicit test database distinct from both application connections. Browser runtime connections were overridden to that same isolated database; SMTP was disabled. The breach lookup was mocked only through a test-process preload. Production credentials and the existing auth secret were not changed. Production builds required network access to download the application's existing fonts.

## Regression and review evidence

An independent whole-change reviewer reported findings, then stopped because the workspace was out of credits. This is an interrupted review, not a completed clean security review. The reported high/medium findings were addressed in one fix pass with reproducing regressions observed failing before implementation and passing afterwards. No second independent review was completed.

- Canonicalize password policy and breach screening with the verifier's NFKC normalization, including Unicode code-point length. Preserve localized password-policy errors through registration, reset and secure actions; legacy short passwords still authenticate.
- Stop account-target quota charging when requester quota is already exhausted; clean old auth quotas in bounded batches.
- Bind each MFA-authorized session to its current factor in persistent state. Reject stale password-only sessions even when inserted after enrollment cleanup, including protected API access; preserve assurance after verified password rotation.
- Consume the signed MFA challenge on cancellation. Replaying a previously issued challenge cookie cannot complete a canceled login.
- Persist delivery-attempt reservation before SMTP so a crash cannot create an uncounted sixth submission; classify permanent rejection without retry; measure eligible queue age without treating scheduled backoff as an overdue job.
- Reject unsafe integration environments before destructive fixture operations. Preserve real secure-action error contracts.

Additional regressions corrected immediate mail-drain timing against PostgreSQL timestamp precision, password-change navigation after cookie rotation, and an unusable recovery selector during pending enrollment. The enrollment browser regression was observed failing before its UI fix.

Deferred minor: a malformed non-ASCII recovery code with equal JavaScript string length but unequal UTF-8 byte length can cause `timingSafeEqual` to throw. It returns a generic internal error and rolls back that factor's failed-attempt increment. Outer requester/user/session quotas still apply; the invalid code is never accepted. This remains a known defect, rather than a claim of clean review.

## Execution rulings

1. Use native PowerShell bookkeeping because the installed execution skill's helper scripts are absent. Cost if wrong: less automated task provenance; the ledger and test logs provide the manual record.
2. Commit the interdependent initial implementation together because schema, auth hooks, outbox and proof capabilities share initialization boundaries. Cost: a larger review unit and less granular rollback.
3. Keep the internal account-deletion service's confirmation-only contract, with fresh password/factor proof at its sole public server action. Cost: every future public caller must preserve that boundary.
4. Use persisted session-to-factor assurance in addition to enrollment session cleanup because cleanup alone permits a concurrent stale password session. Cost: an additive table and database lookup on MFA-authorized session access.

## Required production acceptance

Follow [authentication operations](../operations/authentication.md) for migrations, secrets, scheduler, monitoring and rollout order. No production migration, deployment, scheduler, alert integration, real mailbox delivery check, or native device acceptance was performed. Staging must verify HTTPS cookies, trusted Vercel requester attribution, origin rejection, real SMTP/retries, legacy verification and supported WebView behavior before rollout flags are enabled. Retain MFA enforcement and session assurance during rollback.

The local branch is ready for human review with the above limitations. It is not a production security certification. Scratch execution evidence is retained because the independent review did not finish.
