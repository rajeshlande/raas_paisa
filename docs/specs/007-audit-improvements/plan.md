# Implementation plan — feature 007

## Summary

Use the installed GitHub Spec Kit scripts: actual create-feature 007, setup-plan, setup-tasks and final prerequisites. Templates are adapted to the existing Next.js/React application. Upstream reference: https://github.com/github/spec-kit . Canonical audit owns rationale; this plan maps implementation, not competing phase progress.

## Technical context

Next.js 16 / React 19, React Hook Form/Zod, native CSS, Radix dialogs, TanStack query/table, existing Playwright/Axe tooling. No added runtime dependencies. Browser-local demo and account HTTP remain isolated.

## Constitution check

Finance correctness, green identity, native semantics, honest offline behavior and original payload caps retained. The audit asks for incremental CSS consolidation, not rewriting all 8,488 lines. PWA safety chooses defer-update while edited forms are present instead of persisting private drafts.

## Design & sequence

1. Record tests for overlay hit tests, validation summary, deep links, update guard, live list notifications and account partial failures.
2. US1: in-flow combobox popup on transaction pages, preserving options/search separation; submit-first empty validation and summary; capture form edits for update deferral with no stored values.
3. US2: semantic CSS tokens imported before main styles, targeted typography/hit-area improvements; source counts and refreshed-list status; explicit saved-vs-reference setup copy and next step.
4. US3: allowlisted hash paths for demo/account sections and nested hubs; no URL financial content. Preserve existing budget/wealth and editor history. Independent account read publishing/readiness; settings always reachable. Lazy editor loading to fund readability improvements under original caps.
5. US4: controlled details disclosure, phone-collapsed/desktop-expanded; preserve existing charts and data tables. Net worth terminology parity.
6. Verify all affected flows serially. Fix real regressions without forced clicks, disabled Axe rules, skipped assertions or relaxed budgets. One controlled semantic release before handoff; record actual results and limits in convergence.md/main tracker.

## Contracts & data model

No persistence/API/schema contract changes. Navigation hashes carry allowlisted section identifiers only. Update guard holds transient DOM metadata, never financial values. Existing data/fingerprints/identity/history/revision guards stay authoritative.

## Validation

New feature 007 Playwright cases plus current transaction/searchable-select/configuration/live-refresh/PWA/appearance/quality and account HTTP suites. Responsive/contrast/Axe across themes, mobile and desktop; keyboard summary/choice navigation, overlay clicks, reload/back, update activation deferral and network-specific partial failures. Typecheck/build/schema/release/docs and original performance caps. Physical/hosted/manual assistive-technology checks explicitly pending.
