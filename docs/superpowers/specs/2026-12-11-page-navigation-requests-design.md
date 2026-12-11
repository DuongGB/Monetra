# Reduce repeated requests when switching Monetra pages

Status: approved by the user on 2026-12-11.

## Intent

Reduce unnecessary requests when navigating from Settings to other Monetra pages, while keeping financial edits visible immediately.

## Findings

- `next.config.ts` already reuses dynamic page segments for 60 seconds.
- `updatePreferencesAction` invalidates the root layout after each preference save, discarding visited pages even though no financial data changed.
- `UserPreferencesProvider` applies the saved response to shared client state and handles failed saves and concurrent updates.
- Transaction, wallet, and category actions invalidate the root layout to refresh financial data.

## Approaches

1. Recommended: remove root layout invalidation from preference saves. Keep the existing 60-second cache and the provider's immediate updates.
2. Extend navigation cache duration. Reduces requests after 60 seconds but increases how long external changes can remain unseen.
3. Add a separate client data cache. More invasive and duplicates existing page caching for this issue.

## Proposed change

Remove `revalidatePath('/', 'layout')` and its unused import from settings actions. Preference persistence, error handling, authentication, and financial mutation invalidation continue through their existing paths.

Review correction: pass `lastUsedWalletId` independently from the authenticated layout to the app shell. Resolve the effective wallet from the current preference or that fallback only in the shell. This prevents clearing a saved default from falling back to its stale server value.

## Validation

Verify that visiting a financial page, changing a preference in Settings, and returning within 60 seconds reuses the visited page. Verify that preferences survive reload, and financial edits still refresh affected data. Run TypeScript and the relevant available checks.

## Limits

First visits, expired cache entries, explicit refreshes, and financial mutations may still request data. Development mode does not reproduce the production page-data request-count behavior; that assertion is enabled with `MONETRA_TEST_PRODUCTION=1` against a production server.

## Follow-up: returning to Settings

The user reported repeat API requests on return to Settings. The notification card fetches settings and checks device registration on remount independently of page caching. Cache both successful results in memory for 60 seconds, scoped to the current account and device client. Share in-flight reads, update cached settings from PATCH responses, and invalidate device state on enable/disable. Late reads must not overwrite newer saves or another account's data. Clear the cache on sign-out and account changes; refresh after browser focus or native readiness. Failures must remain retryable. Local notification previews do not change device state.

Extend the browser regression to return to Settings before and after changing the notification time. Assert zero notification API requests on both returns, preserved saved values, and zero Settings page-data GETs in production mode. This follow-up was requested after the original review.

## Review and verification

Standards review: no findings. Spec review: one wallet fallback defect and one browser validation gap, both addressed. See [verification record](../../verification/page-navigation-requests.md).
