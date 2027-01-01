# Reports Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the approved Lịch view with visible day details and transaction management inside Báo cáo.

**Architecture:** The authenticated Reports page selects the chart or calendar data path from URL state. Reuse daily report buckets for the entire month and the existing paginated transaction service for the selected date. Render the approved Option A layout with existing transaction dialogs and actions.

**Tech Stack:** Next.js App Router, React, TypeScript, Drizzle/PostgreSQL, Tailwind, Vitest and Playwright.

**Spec:** [Approved design](../specs/2027-01-01-reports-calendar-design.md)

## Global Constraints

- Keep Biểu đồ as default, preserve chart periods and share wallet selection. No schema changes, new dependencies or native client changes.
- Use APP_TIMEZONE and half-open local ranges. Exclude transfers from totals. Filter both queries by authenticated user, wallet and category.
- Use Vietnamese labels and exact VND values before display rounding. Keep seven columns at 320px and support both themes, keyboard interaction and reduced motion.

## Review Focus

- Local midnight on January 1 belongs only to January, even when UTC still shows December.
- Future recorded expenses change totals without changing elapsed days.
- Incoming and outgoing transfers appear once in the appropriate wallet list without changing heat.
- Switching filters during pagination must never append stale rows.
- Moving or deleting the last matching row must clear the day and update monthly totals.

---

### Task 1: Calendar model

**Files:** Create src/features/reports/calendar.ts and tests/unit/reports-calendar.test.ts.

**Interfaces:** Consume existing date helpers and the daily bucket shape. Export buildCalendar(date: string, today: string, points: {bucket: string, income: number, expense: number}[]): CalendarMonth. Return days with ISO date, income, expense and intensity plus offset, income, expense, net, elapsed, noSpend and peak (day or null).

- [ ] Write Vitest cases using December 2026 points with expenses 25 on Dec 1 and 100 on Dec 3 and 4, plus 50 income on Dec 2. With today Dec 2 assert `expect(month).toMatchObject({offset:1, income:50, expense:225, net:-175, elapsed:2, noSpend:1})`, `expect(month.days[0].intensity).toBe(0.5)` and `expect(month.peak?.date).toBe('2026-12-03')`. Assert 29 days for February 2024, zero elapsed for future months, null peak and zero intensity for empty months.
- [ ] Run `pnpm test:unit tests/unit/reports-calendar.test.ts` and confirm the missing model fails.
- [ ] Fill the month with zeroes before merging daily points. Use Monday offset, earliest maximum, square-root expense scaling and elapsed dates through today inclusive.
- [ ] Repeat the unit command and require all assertions to pass.
- [ ] Commit the model and tests with `git commit -m "feat: derive calendar metrics from daily report buckets"` after staging only the task files.

### Task 2: Scoped month and day reads

**Files:** Modify src/features/reports/repository.ts and service.ts in that directory. Extend tests/integration/reports.integration.test.ts.

**Interfaces:** Append categoryId?: string to getTrendSeries and baseScope. Export getCalendarData(userId: string, date: string, walletId?: string, categoryId?: string) returning Promise<{month: CalendarMonth, transactions: ListTransactionsResult, query: ListTransactionsQuery}>. Use buildCalendar from Task 1 and listTransactions from src/features/transactions/service.ts.

- [ ] Seed two users, two wallets and categories with an expense of 25 just before local Jan 1 and income of 100 at midnight, plus a transfer. Assert `expect(january.month).toMatchObject({income:100,expense:0})` and `expect(december.month.expense).toBe(25)` for that user. Compare unfiltered and wallet totals against getReportData. Verify both sides of the transfer, category exclusion, intersection of filters, foreign rows excluded and 51 same-day expenses counted with only 50 rows loaded.
- [ ] Run `pnpm test:integration tests/integration/reports.integration.test.ts` against the isolated test database and confirm the missing service fails.
- [ ] Add the optional category predicate without changing chart calls. Run one daily getTrendSeries for the local month and one listTransactions for the local day concurrently. Return the exact day query for loadMoreTransactionsAction. Use the existing clock and timezone helpers for today.
- [ ] Repeat the integration command and require passing totals, boundaries and row counts.
- [ ] Stage only these files and commit with `git commit -m "feat: load scoped monthly reports and selected day transactions"`.

### Task 3: Reports navigation and responsive view

**Files:** Modify src/app/(app)/reports/page.tsx and src/features/reports/components/reports-view.tsx. Create calendar-view.tsx and calendar-day.tsx in the reports components directory and tests/e2e/reports-calendar.spec.ts.

**Interfaces:** CalendarView receives Awaited<ReturnType<typeof getCalendarData>>, date, today, walletId and categoryId plus wallet and category options from the same services as Giao dịch. CalendarDay receives these props and is keyed by date and both filters.

- [ ] Register a test user using tests/e2e/register.ts. Assert `await expect(page.getByRole('button',{name:'Hôm nay'})).toBeVisible()` after opening Lịch. Exercise back, reload, invalid dates, inaccessible IDs, December to January, six-week months, filters, chart period restoration and keyboard selection. At 320px assert `expect(await page.locator('body').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)` with long amounts.
- [ ] Run `pnpm test:e2e tests/e2e/reports-calendar.spec.ts` and confirm missing Lịch fails.
- [ ] Branch before chart queries on view=calendar. Validate date=YYYY-MM-DD, walletId and categoryId against owned options. Preserve preset/from/to and inactive calendar state across view changes. Keep category calendar-only. Use URL navigation, pending feedback and retry for reads.
- [ ] Build the four cards, month controls, filters, legend, peak and Monday grid following the spec. Use exact accessible amounts, signed compact labels and distinct focus, selection and today indicators. Stack at narrow widths and reveal the day heading on explicit mobile selection. Render complete day totals and paginated rows with transfer labels. Discard old page responses when scope changes.
- [ ] Repeat Playwright with desktop and mobile viewports. Delay a load-more response, change the wallet, release the response and assert `await expect(page.getByText('Old wallet row')).toHaveCount(0)` using a uniquely named fixture. Inspect light and dark themes, focus, reduced motion and mobile scroll.
- [ ] Stage the view and navigation files and tests and commit with `git commit -m "feat: add responsive calendar view to reports"`.

### Task 4: Day actions and regression checks

**Files:** Modify src/features/reports/components/calendar-day.tsx, src/features/transactions/components/transaction-form-sheet.tsx and tests/e2e/reports-calendar.spec.ts. Check src/features/transactions/actions.ts for Reports invalidation and extend only if missing.

**Interfaces:** Add optional initialDate?: string, initialWalletId?: string and initialCategoryId?: string to TransactionFormSheet for create mode. Existing edit values take precedence. Use the same detail dialog, revision-aware mutation actions and delete confirmation as TransactionsView.

- [ ] Test creating an expense of 35000 on the selected day with compatible filter defaults, changing it to another month, cancelling and confirming deletion. Assert `await expect(page.getByText('Calendar coffee')).toHaveCount(0)` after moving the sole row and after deletion. Assert the original monthly expense returns to zero, the selected date persists and a rejected save retains input.
- [ ] Repeat the calendar Playwright command and confirm missing Thêm or edit controls fail.
- [ ] Wire actions, editable defaults and confirmation. Refresh affected data after success including any appended rows. Preserve the current URL and display existing error feedback on failure.
- [ ] Run `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`, `pnpm test:integration` and `pnpm test:e2e tests/e2e/reports-calendar.spec.ts tests/e2e/monetra.spec.ts`. Require exit code 0 and verify chart, transaction and calendar flows.
- [ ] Stage only the changed task files and commit with `git commit -m "feat: manage transactions from calendar days"`.
