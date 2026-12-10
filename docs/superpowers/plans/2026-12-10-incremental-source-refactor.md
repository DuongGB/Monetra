# Incremental Source Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Improve readability and reduce duplication across Monetra's backend, web frontend, and Expo shell through independently verifiable refactors.

**Architecture:** Retain the feature-oriented Next.js application and Expo WebView architecture. Consolidate matching schema fields locally, split the settings view by responsibility, and separate mobile presentation from WebView lifecycle handling. Existing public exports and user flows define compatibility.

**Tech Stack:** Installed Next.js, React, TypeScript, Zod, Drizzle, Expo, React Native WebView, Vitest, and Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-incremental-source-refactor-design.md`

## Global Constraints

- Use the existing frameworks, directories, and formatting rules.
- Make public behavior, responsive presentation, Vietnamese messages, authentication, validation, and persisted data compatibility acceptance criteria for every batch.
- Root ESLint uses the installed Next.js presets and excludes `apps/mobile`.
- Prettier specifies single quotes, semicolons, trailing commas, and a 100-character width.
- Product additions, visual redesign, framework upgrades, database migrations, package restructuring, and dependency additions require a separate scope decision.
- Add a narrowly targeted regression test only when a specific refactor risk lacks coverage.
- Read relevant installed Next.js guides before editing Next.js code. The client boundary guidance is at `node_modules/next/dist/docs/app/getting-started/server-and-client-components.md` and `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`.
- Run integration and browser tests against the repository's disposable test services. Report unavailable services and native devices as verification limits.
- Limit changes to justified simplifications. Existing modules with clear responsibilities can pass review without edits.

## Review Focus

- Wallet updates with omitted or explicitly undefined opening balances must not introduce a create-only zero default. Task 1 pins this through schema tests.
- Category updates containing `kind` must keep the existing unknown-key stripping behavior and optional quick-note semantics. Task 1 pins this through schema tests and the existing quick-note suite.
- Settings password controls must retain accessible labels, per-field errors, autocomplete, and independent visibility state after extraction. Task 2 checks this through the existing settings browser flow and targeted visibility assertions.
- Account changes during deletion confirmation must retain the account-specific remount and stale-account rejection. Task 2 runs the existing browser regression covering this race.
- Mobile retries, external windows, and device back navigation must retain their WebView lifecycle and origin rules. Task 3 runs the URL tests and an explicit device acceptance sequence.

## File Structure

- Modify `src/features/wallets/schema.ts` and `src/features/categories/schema.ts` for local field reuse.
- Create `tests/unit/wallet-schema.test.ts` for uncovered create/update compatibility and `tests/unit/category-schema.test.ts` for category update shape.
- Modify `src/features/settings/components/settings-view.tsx` into the settings composition entry point.
- Create adjacent `profile-card.tsx`, `password-card.tsx`, `personalization-card.tsx`, and `account-deletion-card.tsx` for the four existing responsibilities.
- Create adjacent `password-field.tsx` for repeated password input presentation and `settings-styles.ts` for the existing shared class strings.
- Modify `tests/e2e/settings.spec.ts` only for the visibility and accessibility assertions required by the field extraction.
- Modify `apps/mobile/App.tsx` into native app composition.
- Create `apps/mobile/src/website.tsx`, `feedback.tsx`, and `theme.ts` for the existing website container, feedback presentation, and palette types and values.
- Existing services, repositories, other feature views, schemas, and mobile URL utilities are review inputs. Change an additional file only when a concrete duplication or caller update justifies it.

## Task 1 — Backend validation consistency

**Files**

- Modify `src/features/wallets/schema.ts` and `src/features/categories/schema.ts`.
- Create `tests/unit/wallet-schema.test.ts` and `tests/unit/category-schema.test.ts`.
- Reuse `tests/unit/category-quick-notes.test.ts`, `tests/unit/settings-schema.test.ts`, `tests/integration/wallets.integration.test.ts`, and `tests/integration/categories.integration.test.ts`.

**Interfaces**

- Consume `MAX_AMOUNT = 999_999_999_999` from `src/lib/money.ts`.
- Retain exports `walletTypeSchema`, `WalletType`, `createWalletSchema`, `updateWalletSchema`, `WalletOptionDto`, and `WalletDto`.
- Retain category schema/type exports, including `createCategorySchema`, `updateCategorySchema`, `quickNotesArraySchema`, and `CategoryDto`.
- Keep schema inputs and parsed outputs compatible with existing services, forms, and repositories.

- [x] Record baseline results for `pnpm lint`, `pnpm typecheck`, `pnpm --filter @monetra/mobile typecheck`, and `pnpm test:unit`. Record pre-existing failures separately in execution notes in this plan. Inspect test service configuration without exposing environment secrets.
- [x] Add wallet tests that assert creation trims `name` and supplies `openingBalance: 0`, while `updateWalletSchema.parse({})` returns `{}` and parsing `{ openingBalance: undefined }` never supplies zero. Assert explicit zero and both `MAX_AMOUNT` bounds pass, fractions and values beyond the bounds fail, and blank/over-50-character names fail under both schemas. Capture existing Vietnamese name error messages.
- [x] Add category tests that assert `updateCategorySchema.parse({ kind: 'income' })` returns `{}`, omitted quick notes remain absent, and matching create/update name and icon inputs produce matching normalized values. Reuse existing quick-note normalization and limits tests.
- [x] Run `pnpm exec vitest run --project unit tests/unit/wallet-schema.test.ts tests/unit/category-schema.test.ts tests/unit/category-quick-notes.test.ts tests/unit/settings-schema.test.ts` against the current implementation. Expected result is passing characterization tests.
- [x] In the wallet schema, introduce private `walletNameSchema` and `openingBalanceSchema`. Apply `.default(0)` only to the create field and `.optional()` to update fields. In the category schema, introduce private `categoryNameSchema` and `categoryIconSchema` and reuse them in the two objects. Preserve explicit object shapes and existing messages.
- [x] Review settings schemas, wallet/category services and repositories, and registration with CodeGraph. Record any justified additional simplification or a concrete reason to leave each area as written. Keep registration transaction and delivery algorithms outside this mechanical batch.
- [x] Rerun the focused unit command and `pnpm typecheck`. When disposable database services are available, run `pnpm exec vitest run --project integration tests/integration/wallets.integration.test.ts tests/integration/categories.integration.test.ts tests/integration/settings.integration.test.ts`. Expected result is all selected tests passing.
- [x] Inspect the diff, stage only Task 1 changes, and commit with `refactor: share feature validation fields`.

## Task 2 — Focused web settings components

**Files**

- Modify `src/features/settings/components/settings-view.tsx`.
- Create the six adjacent component/style files named in File Structure.
- Modify `tests/e2e/settings.spec.ts` for the targeted assertions below.

**Interfaces**

- Keep `SettingsView({ user, wallets }: { user: SessionUser; wallets: WalletOptionDto[] })` as the public entry point.
- Export `ProfileCard({ user }: { user: SessionUser })`, `PasswordCard()`, `PersonalizationCard({ wallets }: { wallets: WalletOptionDto[] })`, and `AccountDeletionCard({ accountId }: { accountId: string })` from their respective files.
- Export existing `CARD_CLASS`, `INPUT_CLASS`, and `PRIMARY_BUTTON_CLASS` values from `settings-styles.ts`.
- Export `PasswordField(props: PasswordFieldProps)` with `id`, `label`, `value`, `onChange: (value: string) => void`, `autoComplete: 'current-password' | 'new-password'`, `placeholder`, `showLabel`, `hideLabel`, `visible: boolean`, `onToggle: () => void`, and optional `error: string` props. It renders existing markup and derives the error element ID as `${id}-error`.
- Password visibility, form errors, and submission state remain owned by `PasswordCard`. Keep `mapChangePasswordError` private in that file.

- [x] Read the installed Next.js client boundary guides listed above. Inspect callers of the settings entry point and the existing alert dialog before moving code.
- [x] Extend the existing settings browser test immediately before its password-change submission. Assert each password input starts with `type="password"`, current/new fields retain their autocomplete values, toggling one field changes only its type and accessible toggle name, and toggling back restores masking. Submit mismatched confirmation and assert `aria-invalid` and `aria-describedby` point to the visible confirmation error before correcting it. Run `pnpm exec playwright test tests/e2e/settings.spec.ts` against disposable local services. Expected result is passing assertions on the current markup.
- [x] Move each card and its exclusive imports/constants to its named file, with a client directive on interactive component modules. Move shared style strings to `settings-styles.ts`. Preserve `key={user.id}` on `AccountDeletionCard`, dialog ownership, and all current class strings and copy.
- [x] Implement `PasswordField` with the stated controlled interface and replace the three repeated input/toggle/error blocks. Keep the current field-specific clearing of errors and the post-success reset behavior in `PasswordCard`.
- [x] Review wallet and remaining feature views for duplication using the same criteria. Reuse existing UI primitives where a matching API already exists. Record follow-up edits only when they remove concrete duplication without adding branching or changing presentation.
- [x] Run `pnpm lint`, `pnpm typecheck`, and the settings browser suite. The stale-account deletion test must still reject a changed account and keep keyboard focus in the dialog. At desktop and 390-pixel widths, check profile saving, independent password toggles, preference updates, deletion cancellation, both themes, and keyboard accessibility. Record unavailable browser services explicitly.
- [x] Inspect the diff, stage only Task 2 changes, and commit with `refactor: split settings components by responsibility`.

## Task 3 — Focused Expo app composition

**Files**

- Modify `apps/mobile/App.tsx`.
- Create `apps/mobile/src/website.tsx`, `apps/mobile/src/feedback.tsx`, and `apps/mobile/src/theme.ts`.
- Reuse `apps/mobile/src/website-url.ts` and `tests/unit/mobile-website-url.test.ts`.

**Interfaces**

- Export `light`, `dark`, and `type MobileColors = typeof light` from `theme.ts`, retaining current color values.
- Export `Feedback({ text, colors, loading = false, onRetry }: { text: string; colors: MobileColors; loading?: boolean; onRetry?: () => void })` from `feedback.tsx`.
- Export `Website({ origin, colors }: { origin: string; colors: MobileColors })` from `website.tsx`.
- Keep `openExternal(url: string): void` private in `website.tsx`. Consume `parseWebUrl(value: string): URL | null` from the existing URL module.
- Keep `getWebsiteOrigin(value: string | undefined, development: boolean): string | null`, environment resolution, safe-area provider, status bar, and keyboard container in their current roles. The `App` default export composes them.

- [x] Run `pnpm exec vitest run --project unit tests/unit/mobile-website-url.test.ts` and the mobile type check. Expected result is passing URL policy tests and compilation.
- [x] Move palette constants into `theme.ts`, feedback markup and its styles into `feedback.tsx`, and the website component plus `openExternal` into `website.tsx`. Keep the fill style local to `App.tsx`. Preserve hook ownership, effect cleanup, callbacks, WebView props, and retry remount behavior.
- [x] Run `pnpm --filter @monetra/mobile typecheck`, `pnpm --filter @monetra/mobile export:ios`, `pnpm --filter @monetra/mobile export:android`, and the focused URL test command. Expected result is successful compilation, both exports, and passing tests.
- [x] On an available Android device/emulator, navigate within Monetra and use Back, open an external link and window, start offline then reconnect and retry, and verify form keyboard clearance. On an available iOS device/simulator, check swipe Back and safe-area/keyboard layout. Verify sign-in persists across an app restart and both themes render. If process termination can be triggered, verify feedback and retry recover. Record unavailable device/process checks as unverified.
- [x] Inspect the diff, stage only Task 3 changes, and commit with `refactor: separate mobile website and feedback components`.

## Task 4 — Final verification and review

**Files**

- Review every changed source/test file and update this plan's execution notes and checkboxes.

**Interfaces**

- Consume the preserved public entry points from Tasks 1–3. Produce a final report naming source changes, passing checks, pre-existing failures, and environmental limitations.

- [x] Run `pnpm lint`, `pnpm typecheck`, `pnpm --filter @monetra/mobile typecheck`, `pnpm test:unit`, and `pnpm build`. Expected result is clean lint/type checks, passing unit tests, and a successful production build.
- [x] Run `pnpm test:integration` and `pnpm test:e2e` with configured disposable services. Browser registration fixtures require a local database and the configured test auth secret. Record service blockers without printing secret values.
- [x] Review public call paths and the diff against the approved design, checking validation defaults, client imports, registration compatibility, account deletion identity, mobile origin policy, and generated-file noise. Resolve actionable findings and rerun only affected checks.
- [x] Use the chosen execution method's final independent review. Complete required fixes before reporting the work done.
- [x] Report verification honestly, including any native-device behavior that could not be exercised.

## Execution Notes

Implementation completed on `feature/refactor` in commits `0a11c29`, `4015f1d`, and `cd8e646`. A final test-only follow-up makes the settings sign-out flow work through the existing mobile utility menu.

Verification passed for 153 unit tests, 42 integration tests on an isolated fully migrated local database, 11 browser tests, root and mobile TypeScript checks, source-only ESLint, the production web build, and both Expo exports. The build used network access to fetch the existing configured Google Fonts. The configured integration database initially lacked the existing revision migration, so verification used a newly created disposable local database that was dropped afterward.

Root `pnpm lint` already failed before source changes because it scans generated `.next` files and local skill scripts. Source lint passed using `pnpm exec eslint src tests scripts next.config.ts vitest.config.ts playwright.config.ts`.

A fresh reviewer found no runtime regressions. Two minor test improvements were deferred under the execution skill's review policy, adding an explicit visibility assertion to the confirmation-error test and using strict object equality for the empty wallet update. Both current tests pass.

Native device checks remain unverified because no device or simulator was available. Both platform bundles compile, and URL-policy tests pass. All three settings browser tests also passed at a 390 by 844 viewport after adapting sign-out to the existing mobile utility menu. Native-device behavior is a separate verification limit.

Execution decisions were to work in the current feature checkout, maintain a manual progress ledger because sibling helper scripts were unavailable, and use characterization tests for mechanical refactoring. These decisions trade workspace isolation and automatic bookkeeping for keeping the authorized work in the active checkout. Characterization tests protect existing contracts while existing integration and browser suites exercise user-facing behavior.
