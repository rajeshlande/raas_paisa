# Staged implementation plan

2026-12-07 · [Spec](spec.md) · [Inspiration scan](research.md) · [Tasks](tasks.md)

## Guardrails / constitution check

Existing Next/React/TypeScript/TanStack/Radix/Lucide stack. All changes are compatible UI refinements, no API/schema/finance model changes. Keep green/system font, public-shell-only offline policy, confirmed destructive actions and original payload budgets. docs/IMPLEMENTATION-TRACKER.md alone owns phase status; do not restart or mark P8 complete. Stage boundaries below are delivery slices for this request, not new P0–P8 phases.

## Stage1 — foundations + dashboard (implement now)

1. Review three representative shots against actual existing app and record adopt/adapt/reject decisions, sources and licensing boundaries.
2. Add a small shared CSS token file for consistent rounded surfaces, separators, spacing and chart labels. Load after existing responsive styles; no wholesale replacement of proven CSS or form logic.
3. Add selected-month income/expense context to the existing cash-flow panel using already-computed values. Clearly separate current reporting month from3/6-month plotted history; no alternate total algorithm or automatic period changes.
4. Apply consistent quiet surfaces/control treatment to existing dashboard/card shells; retain mobile hierarchy, theme variables, semantic data tables and navigation.
5. Add targeted responsive/chart-context tests, run existing mobile/PWA/version/appearance/UI-composition/boundary checks, WebKit, performance, metadata/docs/tool fixtures and build. Report exact scope, not prior broad suites as freshly rerun.
6. Patch release and external source/review handoff. No Git push or hosted deployment.

## Stage2 — activity and entry (planned, next review)

- Audit list/card/filter density and hierarchy against both phone and desktop real flows. Reduce duplicated chrome without removing transaction metadata, all-matches CSV or sort/filter scope.
- Standardize labelled filter/empty/error/loading treatments and form spacing within existing components. Preserve native dates, paise validation, explicit Save, history Back, draft retention and focus restoration.
- Verify demo transactions, online fixture CRUD/conflict/offline errors, searchable selects, large datasets, CSV and keyboard navigation before its own release.

## Stage3 — budgets and manual wealth (planned)

- Apply tokens deliberately to budget status/progress, explicit copy/replace and wealth asset/liability/history surfaces.
- Preserve cap/spend/remaining vs manual valuation semantics, unknown/stale/closed disclosure and confirmation rules.
- Verify existing policies/UI/HTTP fixtures and owner isolation; no implicit migration or automatic balance correction. No new decorative progress/delta is invented.

## Stage4 — integration and release/device review (planned)

- Full default regression and complete HTTP/browser suite, Worker adapter build/dry-run/smoke, unchanged performance/payload gates and final cross-screen visual review.
- Physical iPhone/iPad/Android, actual keyboard/zoom/screen-reader/installation/update/resume tests and hosted intended-origin Auth/privacy/recovery/security are separate required owner gates. Automated engines do not close them.
- Only a separately authorized owner action may push or deploy. Do not bypass existing manual-deployment guard or change Cloudflare production settings.

## Acceptance and stop conditions

A stage is done only with its implemented files + scoped evidence and accurate release notes. If screen density, contrast, hit targets, finances or original performance caps regress, fix within the slice or stop; do not weaken tests or budgets. If the reference requires a rebrand/purchased kit/new financial feature, ask rather than infer approval. Later stages remain pending after the current Stage1 handoff.
