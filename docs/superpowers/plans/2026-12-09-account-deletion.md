# Account Deletion Implementation Plan

**Goal** Allow a signed-in user to permanently delete their Monetra account and all associated transactions by typing `delete` and confirming in Settings.

**Spec** `docs/superpowers/specs/2026-12-09-account-deletion-design.md`

## Implementation

1. Add a Playwright case to `tests/e2e/settings.spec.ts`. Register a disposable user, seed income, expense, and transfer records, and verify that canceling preserves the user and that confirmation deletes all of their transactions and sessions. Verify that an unrelated account and transaction survive.
2. Add `deleteUserAccount(userId: string)` to the Settings repository. Lock the user row, delete their transactions, then delete the user row in one PostgreSQL transaction. Use the existing foreign keys for the remaining records.
3. Add `deleteAccountAction(input: unknown)` to Settings and pass the authenticated user ID to the service. The service requires exact `delete` and a matching account ID from the confirmation dialog before calling the repository. Clear the browser session using Better Auth after the commit and return the existing action result type.
4. Add the **Xóa tài khoản** control to Settings. Extend the existing alert dialog with optional content and a way to disable confirmation. Show a labeled text input, cancel and retry behavior, and the permanent deletion warning in Vietnamese. Keep keyboard focus in the dialog during submission and navigate to `/login` when the action succeeds.
5. Verify rollback in the integration suite, run the targeted browser case, and run lint, type checking, and the unit suite.
