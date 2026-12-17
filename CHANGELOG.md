# Changelog

All notable application changes are recorded here. Versions follow Semantic Versioning
(major.minor.patch). Every completed file-changing request receives a versioned entry.

Generated from `lib/release-history.json` using `npm run release:notes`.
An undated baseline records existing functionality, not a verified historical release date.
A version entry does not imply a deployment or hosted Supabase release.

## [Unreleased]

No pending changes recorded.

## [0.12.6] — 2026-12-07

### Changed

- Organize all 21 root project guides, roadmap/status documents and phase notes under docs/ with a single navigation index. Keep only the conventional README, AGENTS, SECURITY and generated CHANGELOG at the root; database-local READMEs and GitHub templates stay alongside their governed files.
- Rebase documentation links and update maintenance/deployment references to the new locations; add a documentation layout/link verification command to local and CI quality checks. Preserve historical records and unresolved phase gates. Refresh the source ZIP outside the project; no finance runtime, SQL, hosted settings, repository push or deployment changes.

## [0.12.5] — 2026-12-07

### Changed

- Exclude generated screenshots from Git and source packages; preserve the original historical images outside the project with a separate downloadable archive. Keep all ZIP handoffs outside the main project and retain the separate reports archive.
- Include freshly generated screenshots in the existing 14-day GitHub Actions quality artifact, add a packaging policy regression guard and document historical evidence locations. No finance runtime, SQL, hosted settings, repository push or deployment changes.

## [0.12.4] — 2026-12-07

### Changed

- Exclude generated reports from Git and the clean source package while preserving the local evidence and a separate downloadable reports archive. Document local/CI artifact locations instead of broken repository links; existing phase results and unresolved gates are retained.
- Keep fresh GitHub Actions report uploads with explicit 14-day retention and warnings when outputs are absent; add a deployment-policy regression check for evidence exclusion and CI preservation. No finance runtime, SQL, hosted configuration, repository push or deployment changes.

## [0.12.3] — 2026-12-07

### Added

- GitHub-ready Cloudflare Workers + Supabase preparation: reusable read-only quality CI, local Worker build/dry-run/smoke checks, manually dispatched default-branch deployment with separate protected staging/production targets, explicit owner approval and environment-scoped token guidance. No repository push, hosted setup or deployment.
- Deployment configuration/guard tooling and eight unit cases, local environment examples, pull-request/security/dependency-review guidance and an operator deployment checklist.

### Changed

- Preserve dashboard runtime variables, bind each Worker to its own self-reference, route account/API requests through the Worker before static assets and set immutable versioned-asset versus no-store service-worker headers. Retain existing account isolation and PWA financial-data exclusions.

### Fixed

- Ignore Wrangler secret files, backup/key artifacts and generated shell output before the initial Git commit; redact platform request query strings to reduce exposure of Auth callback parameters. P8 hosted/security/recovery/device gates remain open.

## [0.12.2] — 2026-12-07

### Added

- Opt-in disposable local Supabase startup/verification tooling covering real PostgreSQL install/upgrade/rollback/replay, confirmed/unconfirmed Auth sessions, PostgREST owner isolation, supported-RPC lock contention/concurrent writes and isolated logical backup/restore reconciliation. No hosted connection or deployment.
- Six type-generation tool fixtures cover formatted aliases, check-only mode, drift, generation failure, incomplete schema and remote/unknown-flag rejection.

### Changed

- Replace the handwritten public database contract with reproducible locally generated types. Keep a narrow separately documented nullable-budget-RPC argument overlay; use SQL defaults for absent wealth cursors and non-null validated configuration JSON without weakening runtime validation.
- Record the local-stack acceptance evidence and recovery prerequisites separately from hosted/security/advisor/email/device gates, which remain unresolved and keep P8 incomplete.

### Fixed

- Local type generation now refuses incomplete output, formats deterministically, offers a non-writing drift check and replaces the contract atomically after successful generation.
- Isolate each embedded PostgreSQL suite in its own sequential worker pool after a full-run SIGKILL; keep all assertions, per-case database lifecycle and zero automatic retries.

## [0.12.1] — 2026-12-07

### Added

- Five P8 integrated local database acceptance cases reconcile transaction/taxonomy/budget totals, preserve historical labels through category changes and copy, verify owner isolation and whole-installer rollback/retry, and exercise a 1,001-row ledger alongside independent exact-bound wealth.

### Changed

- Document the integrated acceptance/recovery handoff and external release-gate matrix. P8 remains blocked on actual-stack/generated-types/Auth/PostgREST/concurrency/security/restore/device verification; this is not production certification and authorizes no hosted changes.

### Fixed

- Increase the sequential Chromium quality job timeout from 15 to 45 minutes to accommodate the expanded regression, HTTP fixture, build and performance stages without weakening tests or payload budgets. Synchronize the release guide current-version reference.
- Give the integrated embedded-database suite a dedicated sequential worker to avoid accumulating prior-suite WASM memory; retain fresh per-case databases, all assertions and zero automatic retries.

## [0.12.0] — 2026-12-07

### Added

- Fourth P7 slice: lazy online Account Wealth screens for manual assets/positive debts, exact INR item creation, metadata/archive, dated valuation corrections, explicit zero closure, full-owner as-of totals, cursor history and completed-month trend tables.
- Account-only date-context/revision checks, explicit saved-version reload and saved-state verification for uncertain create/valuation/metadata/close responses, with retained stable IDs and no blind retries or offline queue.

### Changed

- Reuse wealth layout styles without importing demo persistence; account form/history/trend navigation, busy Back guards, error focus, archived/incomplete/stale disclosures and responsive light/dark accessibility coverage are added. No SQL or hosted project changes.
- P7 local integration-ready exit is recorded after fixture verification, with real Supabase/type-generation/concurrency/security/backup/device gates explicitly pending. P8 is ready but not started or authorized; no hosted operations occurred.

### Fixed

- Returning from account wealth forms/history preserves overview as-of/archive/page-size/cursor state so items beyond the default first page remain reachable.
- The shared account request error now retains HTTP status so the wealth UI distinguishes conflicts from uncertain network/server responses without stripping or retrying submitted fields.

## [0.11.0] — 2026-12-07

### Added

- Third P7 integration slice: account wealth ledger and APIs for atomic manual asset/liability creation, append-only dated valuation corrections, metadata/archive changes, explicit zero closure, bounded as-of/history reads and completed-month trends. Account wealth screens are not included and P7 remains in progress.
- Canonical schema 1.3.0 / revision 4 appends owner-isolated wealth tables, lifecycle/identity/capacity guards, security-invoker revision-checked writes and full-owner aggregate reads without changing prior schema payloads.

### Changed

- Wealth API writes use independent contractVersion 1, stable operation/observation/revision IDs, exact non-negative integer-paise balances, server Asia/Kolkata date validation and explicit conflicts; no demo import, offline queue, automatic retry or transaction/budget side effect.

### Fixed

- Correct current application/schema metadata at the top of the delivery tracker after the prior budget handoff.

## [0.10.0] — 2026-12-07

### Added

- Second P7 integration slice: online account monthly overall caps, optional parent allocations, full-month spending and explicit previous-month limit copying with replacement/archive review. Wealth/history account integration remains pending.
- Canonical schema 1.2.0 / revision 3 appends owner-scoped budget/allocation tables, integrity and category-reference guards plus security-invoker read, preview and revision-checked atomic mutation RPCs; prior payloads remain unchanged.

### Changed

- Lazy account Budgets workspace keeps failed/offline/conflicting drafts in memory, supports explicit saved-version reload and browser Back, separates unallocated from remaining and never reads or uploads demo finance storage.

### Fixed

- Configuration displays budget references and prevents deleting referenced parents; archiving and retained allocation labels remain supported.

## [0.9.0] — 2026-12-07

### Added

- First P7 account integration slice: explicitly enabled account expense subcategories, version-aware configuration/transaction APIs, owner-scoped full-month breakdowns and parent/child filters. P7 account budgets and wealth remain unimplemented.
- Canonical schema 1.1.0 / revision 2 appends account taxonomy columns, identity/history/compatibility guards, account-only opt-in backfill and aggregate RPCs; the original schema-step payload remains unchanged.

### Changed

- Reuse storage-free taxonomy helpers and proven configuration/child/transaction components without reading or uploading demo finance data. Legacy accounts remain format 1 until explicit opt-in; upgraded clients require contractVersion 2 and preserve drafts on UPGRADE_REQUIRED conflicts.

### Fixed

- Account initialization can read upgraded configuration without stripping children; configuration and transaction drafts retain their opening base/revision/format instead of silently rebasing on a reload.

## [0.8.0] — 2026-12-07

### Added

- P6 demo net-worth history: explicit-date snapshots, completed month-end trends with exact-value coverage table, and bounded per-item revision history with retained superseded values.
- Correct a selected historical valuation through the full-page editor with exact-date prefill, append-only revision fences and return-focus restoration.

### Changed

- Label unknown pre-first valuations, incomplete known balances, as-of stale carry-forwards, archived balances and immutable closing zeros explicitly; complete-only trend points never plot unknown history as zero. No editable monthly-total store, account API or SQL change.

### Fixed

- Reloading a selected historical correction refreshes that date rather than the latest current balance; current totals with no eligible observations show Unknown instead of a fabricated zero.

## [0.7.0] — 2026-12-07

### Added

- P5 demo category budgets: atomic overall caps and optional parent allocations, zero/Not budgeted/Unallocated states, reconciled full-month spending and preserved renamed/archived identities.
- Confirmed Copy previous month previews active allocations, explicitly acknowledges archived exclusions and existing-target replacement, and never copies transactions or spending.
- Opt-in budget-v2 migration with retained v1 sources, verified interrupted-candidate resume, old-tab fork detection and recovery-copy coverage.

### Changed

- Protect budget-referenced parents from permanent deletion and preserve explicit past-month confirmations, shared-lock revision fences, failed-save inputs and offline operation. Account APIs, default transaction CSV and canonical SQL remain unchanged.

### Fixed

- Retain an open legacy budget draft when another tab upgrades its format; disable the old writer instead of discarding or silently submitting unsaved input.

## [0.6.0] — 2026-12-07

### Added

- P4 optional demo-only expense subcategories: expandable child management, searchable optional transaction selection, stable identity with recorded labels, child filters/details and reconciled parent/No subcategory reporting.
- Explicit verified workspace-v2 upgrade with retained legacy keys, interrupted-candidate resume, recovery-copy export, shared-lock revision checks and old-tab data-fork detection.

### Changed

- Keep the default seven-column transaction CSV unchanged; offer a separately labelled extended CSV with recorded Subcategory after Category.
- Lazy-load demo configuration and migration code to preserve existing initial-route payload limits; overall budgets and manual wealth remain compatible with the supported workspace manifest. Account payloads and canonical SQL are unchanged.

### Fixed

- Retain unsaved transaction input on cross-tab configuration refreshes and reject stale detail/editor/configuration writes rather than overwriting newer workspace data.

## [0.5.0] — 2026-12-07

### Added

- P3 manual net worth in the offline demo: assets, positive debts, dated balances, current totals, stale/unknown labels and retained same-date correction revisions.
- Explicit item rename/archive/restore and confirmed dated-zero closure preserve history without changing transactions or budgets; versioned local storage protects against stale and failed writes.

### Changed

- Added lazy-loaded Net worth access through the drawer/sidebar, Home and command palette while retaining four phone tabs; no history/trend UI, account wealth APIs or SQL changes.

## [0.4.0] — 2026-12-07

### Added

- Monthly overall budgets in the offline demo: explicit monthly caps, full-month spending and remaining, 80/100% warnings, confirmed past-month changes and deletion without changing transactions.
- Versioned browser-local budget storage with Web Locks, revision conflicts, retained failed-save input and read-only compatibility safeguards; no category allocations or account budgets yet.

### Changed

- Accepted the P1 design baseline and implemented only the requested P2 slice; kept four mobile tabs and added drawer/Home budget access with lazy-loaded budget and About screens.

## [0.3.2] — 2026-12-07

### Added

- P1 contract, migration and acceptance design with responsive illustrative screen studies; detailed review pending, no finance features or SQL implemented.

## [0.3.1] — 2026-12-07

### Changed

- Reorganized the unimplemented finance roadmap into low-to-high-complexity phases and added a progress register with dependencies, completion evidence and completed-work-only changelog rules.

## [0.3.0] — 2026-12-07

### Added

- Single canonical supabase/schema.sql, schema v1.0.0, with administrator-only version history, checksum-verified replay and build-time schema checks.
- Searchable Category and Payment method dropdowns in Add/Edit transaction, with keyboard selection and unchanged configured-option validation.
- Documented the approved plans for optional expense subcategories, monthly overall/category budgets and manual net-worth tracking; these features are not implemented yet.

### Changed

- Retired the original CLI SQL migration to a read-only historical archive; schema.sql is the sole maintained database definition.
- Require an appropriate version bump and changelog entry for every completed file-changing request; added a handoff/CI check for pending release notes.

## [0.2.0] — 2026-12-07

### Added

- Light, Dark and System appearance preferences, saved on the device and available offline.
- Version information and release notes in Settings → About.
- Validated semantic-version release tooling and a maintained changelog.

### Changed

- Add and Edit transaction now use individual full-page screens instead of pop-ups; validation and save logic are unchanged.
- Mobile navigation now has Home, Activity, Insights and Settings. Category and payment-method setup remains available through Settings and the drawer.

### Fixed

- Tablet header overflow and dark-mode chart contrast.
- Stable phone login layout while page controls initialize.

## [0.1.0] — Undated baseline

### Added

- Recorded baseline: INR demo transactions, configurable categories and payment methods, charts, CSV export and responsive navigation.
- Installable PWA with offline browser-local demo data.
- Separate integration-ready Supabase account code, migrations and access controls; no hosted project is configured.
