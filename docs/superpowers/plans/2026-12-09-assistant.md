# Monetra Assistant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add a signed-in Vietnamese chat for app help and account questions with verified answers.

**Architecture:** The model selects an intent validated by Monetra. The authenticated backend renders replies from shared guide facts and existing account services. The app shell hosts chat state and follows balance visibility.

**Tech Stack:** Next.js App Router, React, Zod, Vitest, Playwright, OpenAI Responses API.

**Spec:** `docs/superpowers/specs/2026-12-09-assistant-design.md`

## Global constraints

- Keep chat read-only and keep account records and account replies inside Monetra.
- Follow the existing report periods and show date range or wallet scope with links.
- Keep conversation history in memory and follow the active balance privacy state.

## Review focus

- Unknown topics and model errors should produce clarification or retry messages.
- A hidden balance must stay hidden even if the answer loaded before the setting changed.
- Requests without a session should end before classification or account reads.
- Invalid model intent or date should never silently default to an unrelated report.
- Duplicate names should prompt for clarification if they match multiple account records.

### Task 1 — Verified reply endpoint

- [x] Write focused failure tests in `tests/unit/assistant.test.ts` for unknown intent, private replies, source links and calculated totals.
- [x] Run `pnpm test:unit tests/unit/assistant.test.ts` and confirm it fails before the implementation.
- [x] Extract shared help facts to `src/features/assistant/guide.ts`. Add validated input and intent schemas and use them in the classifier and `answerAssistant` service. Add a session-scoped `POST` handler at `src/app/api/assistant/route.ts`. Verify that the classifier receives question context only.
- [x] Rerun the focused tests, plus type checking and lint.

### Task 2 — Conversation panel

- [x] Inspect the UI design target and implement `AssistantChat` in `src/features/assistant/components/assistant-chat.tsx`. Mount it in `src/components/app-shell.tsx`.
- [x] Exercise the launcher, starter questions, composer, retry states, conditional account answer privacy, and keyboard dismissal in a desktop and mobile browser.
- [x] Run the unit suite and Webpack production build. Capture and inspect desktop and mobile browser states.
