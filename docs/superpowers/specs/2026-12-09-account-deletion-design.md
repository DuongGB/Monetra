# Account deletion

Signed-in users can permanently delete their Monetra account and all of its transactions, including income, expenses, and transfers. Deletion also removes the account’s wallets, categories, preferences, linked credentials, and sessions. The operation applies only to the signed-in user.

## Confirmation

Add **Xóa tài khoản** to Settings and reuse Monetra’s confirmation dialog pattern. The dialog explains which records will be permanently removed. **Hủy** closes the dialog and clears the input. The final delete button stays disabled until the user types exactly `delete`. The server checks the same value and requires the authenticated session to belong to the account shown in Settings. Typing `delete` is the only confirmation.

On success, Monetra sends the user to the login page. Revoking all sessions signs the user out on every device. If deletion fails, the dialog displays an error and allows the user to retry.

## Approaches

- **Delete in one database transaction (selected).** Delete the user’s transactions first because they reference wallets and categories. Delete the user row next and let the existing foreign keys remove the remaining records. An error rolls back the operation. This preserves the existing wallet and category deletion behavior.
- **Change the foreign keys.** A migration could let the database handle the dependency ordering when deleting the user. This would change constraints used by wallet and category operations and would require broader verification.

## Verification

Verify that canceling, entering any other confirmation text, and submitting after an account switch leave all data intact. Verify that valid confirmation removes all transaction types and all sessions for the signed-in account, leaves a second account intact, and redirects to login. Verify that a failed deletion leaves the account and its transactions intact and keeps keyboard focus in the dialog.
