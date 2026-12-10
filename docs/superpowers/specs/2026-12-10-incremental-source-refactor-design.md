# Incremental source refactor

## Intent

The user selected an incremental refactor spanning Monetra's web frontend, mobile frontend, and backend. The proposed outcome is source code that is easier to read and maintain through consistent naming, focused components, and less duplicated validation. These quality goals are the author's interpretation of the request.

This is one coordinated project delivered in small, independently verifiable batches.

## Approaches

1. The user selected incremental refactoring within the existing feature structure. It allows each change to be checked against its current callers and tests. Some feature-specific differences remain appropriate.
2. Broader restructuring would reorganize modules and introduce shared packages. That approach requires a larger migration and wider verification. The user chose option 1.

## Existing structure

- Next.js and React provide the web frontend and server entry points. Features live under `src/features`, with components, schemas, services, repositories, and server actions.
- The Expo app in `apps/mobile` embeds the responsive website through a React Native WebView. Its native responsibilities include URL handling, external navigation, loading and connection feedback, device back navigation, keyboard behavior, and safe areas.
- Backend services use Zod validation and Drizzle repositories. Registration includes locked database transactions, email delivery leases, retry handling, and legacy verification-code compatibility.
- Root ESLint uses the installed Next.js presets and excludes `apps/mobile`. Prettier specifies single quotes, semicolons, trailing commas, and a 100-character width. Root TypeScript is strict and the mobile app has its own TypeScript check.

## Goals and boundaries

Use the existing frameworks, directories, and formatting rules. Make public behavior, responsive presentation, Vietnamese messages, authentication, validation, and persisted data compatibility acceptance criteria for every batch.

The scope is internal source organization and duplication reduction. Product additions, visual redesign, framework upgrades, database migrations, package restructuring, and dependency additions require a separate scope decision. Avoid abstractions that increase the effort needed to follow a function or component.

## Web frontend

Review feature views and shared components, beginning with settings and wallet forms. The settings view already contains separate cards inside one large file, including repeated password field markup. Move cohesive components into adjacent files when that makes ownership and dependencies clearer. Consolidate genuinely identical field rendering through narrowly scoped components that retain labels, autocomplete attributes, error associations, focus behavior, and submission state.

Keep state close to its owning component. Reuse the existing dialogs, form controls, preference provider, and result handling where they fit. Preserve server/client module boundaries when moving imports. Apply the same criteria to other feature views, prioritizing demonstrable repetition over file size alone.

## Mobile frontend

Refactor the native shell around its existing responsibilities. Separate the website container and reusable feedback presentation from app composition where useful. Keep origin parsing in the existing URL module. Preserve the relationship between WebView references, back navigation, reloads, external links, and connection state.

Check same-origin navigation, external windows, Android Back, iOS navigation gestures, offline retry, process recovery, cookies, safe areas, and keyboard layout. Continue using the website as the mobile content source.

## Backend

Begin with duplicated wallet create/update field constraints and comparable category and settings schemas. Share field definitions when their validation semantics match. Explicitly account for defaults, optional update fields, normalization, and error messages when deriving schemas.

Review services and repositories for repeated error mapping and unclear names. Keep helpers local until multiple existing callers justify sharing. Reuse the project's application-error and result representations. Keep user scoping, transaction boundaries, uniqueness handling, query filters, ordering, and balance calculations explicit.

For authentication and registration, limit initial work to mechanical naming or extraction supported by existing coverage. Delivery timing, locks, retry state, password hashing, account creation, default-data seeding, and legacy record handling are compatibility requirements. Exclude a module from editing when inspection finds no justified simplification.

## Execution and verification

First record baseline lint, root and mobile type checks, and unit-test results. Inspect available integration and browser test configuration before running suites that require services. Read the relevant installed Next.js guides before editing Next.js code.

Deliver backend schema cleanup, web component cleanup, and mobile shell cleanup as separate batches. Explore callers before editing and update all affected imports together. Check each batch with relevant existing tests and type checks. Add a narrowly targeted regression test only when a specific refactor risk lacks coverage.

Final verification includes root lint, both TypeScript checks, unit tests, the production web build, and mobile exports for iOS and Android where the environment supports them. Run applicable integration and browser suites using the repository's configured disposable test services. Do not substitute production services for missing test infrastructure.

Compare affected web flows in desktop and narrow viewports. Verify native behavior on an available simulator or device. Record every check's result and any environmental blocker, with device behavior labeled unverified when hardware is unavailable.

## Completion criteria

Each of the three areas has a concrete, justified refactor, affected callers compile, existing checks pass or pre-existing failures are identified, and compatibility-sensitive behavior has appropriate verification. The final report names the actual changes and any unresolved verification limits. Review the diff for unrelated formatting or generated-file changes.

## Decisions left to implementation

The builder chooses component filenames, local helper names, and additional instances of the same demonstrated duplication after inspecting callers. The initial batch order and the quality goals above are author proposals. Report discoveries that would require behavior changes or a broader migration for a separate decision.
