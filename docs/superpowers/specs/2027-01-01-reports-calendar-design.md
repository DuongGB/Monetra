# Monthly calendar in Báo cáo

## Intent and scope

Give Monetra users a single place to spot spending patterns, check monthly cash flow and manage any day's transactions. Add a Lịch view to the existing responsive Reports page. Preserve the current charts, routes and transaction records. Separate navigation, scheduling, forecasts, new transaction types and changes to native clients are outside scope.

## Approaches

- **A, visible details (selected by the user).** Keep a day panel beside the calendar on desktop and directly below it on mobile. It takes some desktop width and may require scrolling on phones. Comparing days takes one tap and keeps the month in context.
- **B, pop-up details.** A full-width calendar gives each cell more space. A dialog or bottom sheet covers the month and adds a dismissal step between days.

The user chose A after comparing mockups. The interaction defaults and calculation details below are proposals for approval.

## Screen and navigation

Keep Báo cáo and its existing wallet selector. Offer Biểu đồ (existing default) and Lịch. In Lịch replace period presets with previous month, month and year, next month and Hôm nay. Add a single category selector from Giao dịch. Both filters default to all, combine by intersection and persist across month changes and Hôm nay. Keep the wallet shared across views. Preserve chart period settings separately. On first calendar entry open today in APP_TIMEZONE. Keep view, selected ISO date and filters in validated URL state for reload, history and links. Invalid dates fall back to today. Reject invalid or inaccessible filter IDs without exposing another user's data.

Show Tổng thu, Tổng chi, Dòng tiền ròng and Không chi in one row or a 2×2 block on narrow screens. Use Monetra's typography, glass surfaces, theme tokens and dark mode. Place the calendar and day panel in roughly a 2:1 split where both fit, otherwise stack. Keep all seven columns visible at 320px. Use compact Vietnamese amounts in cells with exact VND totals in the panel and accessible labels.

Weeks start Monday. Leave padding cells blank. Show expense in red with a minus and income in green with a plus on separate lines, omitting zero amounts. Use a progressively deeper red background for positive spending, scaled by the square root of daily expense divided by the largest visible daily expense. Zero stays neutral. Display a low-to-high legend and the highest spending date and amount, taking the earliest tie. Omit the peak when there is no spending. Mark today with an outline and selection with a high-contrast filled accent. Preserve legibility and distinguish keyboard focus. Support keyboard day selection, touch, visible names for controls and reduced motion.

Select today when entering the current month and day one for other months. Hôm nay returns to and selects today. Filter changes keep the selected date. All dates are selectable, including empty and future days. On mobile keep the panel in normal flow and bring its heading into view if below the viewport after an explicit selection. Avoid scrolling on initial load.

## Data and calculations

Use the authenticated Reports page, reports service and repository with shared range and transaction predicates. Reuse Giao dịch filter options and validation, extending calendar queries to include category. Group by local transaction date in APP_TIMEZONE over the half-open month interval. Fetch daily aggregates for the entire month independently of list pagination. Derive cards and peak from those same buckets. Fetch selected-day rows separately with existing transaction permissions and ordering, supporting more pages when needed. Avoid one request per cell. No schema change expected.

- Monthly and daily income and expense include all matching recorded entries, even future-dated entries, consistent with the full report range. Net equals income minus expense. Compute in exact stored units before formatting.
- Internal transfers affect neither totals nor heat intensity. Show them as labeled transfers in the day list when either wallet matches, once per transfer. A category filter excludes uncategorized transfers. Transfer-only days count as no spending.
- Không chi counts elapsed dates with zero matching expense, including today, divided by elapsed dates in the month. Past months use all days. Future months show a dash. Income alone does not count as spending. When a category or wallet is active, clearly label this as filtered spending.

## Day panel and changes

Show selected date, exact income and expense, Thêm and rows with time, title, wallet, category or transfer label and amount. Reuse transaction details, TransactionFormSheet and existing edit and confirmed-delete flows. Prefill the selected date and compatible active filters for new entries, preserving existing form validation. Always allow changing these defaults. Keep Thêm available when no rows match.

After success, refresh monthly buckets, selected rows and affected reports using existing invalidation patterns. Keep selection and filters stable. If an edit moves a row outside the selection, remove it from the panel and show the normal success feedback. Cancellation leaves data intact. Keep form input on errors and offer retry on failed reads. Use loading states that prevent stale responses being attributed to a newly selected day or month.

## Verification and builder discretion

Check agreement with Reports for identical ranges and wallets, and with filtered transactions for category totals. Cover month boundaries in APP_TIMEZONE, leap years, six-week grids, transfers, income-only days, future dates, zero spending, ties, combined filters, an edit crossing dates, last-row deletion, pagination and isolation between users. Exercise desktop and mobile selection, keyboard focus, theme contrast, long amounts, history, failed saves and rapid navigation.

The builder chooses component boundaries, query mechanics, breakpoints, exact spacing and transitions within existing conventions.
