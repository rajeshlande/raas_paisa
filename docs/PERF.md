# Performance ledger

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` or `screenshots/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

## Method

Production build on localhost:3000, Node 22.24, bundled Playwright Chromium. Each Lighthouse result is **three fresh Chromium profiles**, Lighthouse's simulated mobile throttling (390×844) on `/login`. The list benchmark uses three fresh contexts at 390×844 with exactly 1,000 fictional records, service workers blocked, clicking Activity and waiting two animation frames. Its “click to paint” includes Playwright input/action overhead: it is a lab comparison, **not field INP**. Same commands/data for baseline and result.

Payloads are the gzip sizes of observed JS/CSS response bodies, not raw bytes, Brotli transfer sizes or solely application code. The payload measurement blocks service workers to avoid counting a separate full-PWA precache as route-critical JS; initial offline setup intentionally fetches all build assets. Lighthouse uses its normal browser/worker behavior. No network benchmarks imply a hosted deployment.

## UI-only pass results (historical medians of three runs)

These measurements are from the UI-only composition follow-up, against the original pre-optimization baseline. The subsequent backend-preparation build is reported separately below.

| Measurement                              | Original baseline | UI-only build | Interpretation                                                   |
| ---------------------------------------- | ----------------: | ------------: | ---------------------------------------------------------------- |
| Login mobile LCP                         |          2,626 ms |        955 ms | ~64% lower in this local simulated-mobile comparison             |
| Login mobile TBT                         |            138 ms |         72 ms | Lower in this run set; individual current runs ranged 68.5–191ms |
| Login CLS                                |                 0 |             0 | Stable auth layout retained                                      |
| Lighthouse performance                   |                95 |           100 | Median login lab score, not a whole-product score                |
| Lighthouse accessibility                 |                94 |           100 | Automated login checks only; not certification                   |
| Login observed JS (gzip)                 |         247,786 B |     229,476 B | ~7.4% lower route payload than original baseline                 |
| Dashboard observed JS (gzip)             |                 — |     274,598 B | ~268.2KiB; below unchanged 280KiB limit                          |
| Shared observed CSS (gzip)               |                 — |      16,979 B | Below unchanged 24KiB limit                                      |
| 1,000-record Activity transition         |            881 ms |         98 ms | ~89% lower end-to-end local automation timing                    |
| DOM elements in 1,000-record Activity    |            53,343 |         2,293 | ~96% fewer; desktop/mobile representations remain bounded        |
| Rendered records per list representation |             1,000 |            25 | Filtering, totals and all-matches CSV scope retained             |

Raw UI-pass evidence: `reports/baseline-lighthouse.json`, `reports/ui-pass-lighthouse.json`, `reports/baseline-list.json`, `reports/ui-composition-list.json`, `reports/baseline-audit.json`, `reports/ui-pass-audit.json`. Current payload/Lighthouse evidence is in the current reports listed below.

The prior completed quality pass measured median LCP995ms, TBT154ms and performance98, with 258982B dashboard JS and 1689 list DOM nodes (`reports/pre-ui-lighthouse.json`, `reports/pre-ui-audit.json`, `reports/improved-list.json`). The new shared Table runtime, sort controls and native action popovers add about **15.6KB gzip** to the dashboard and additional bounded row markup; the existing payload and <2500-node guards still pass. This is a functional UI tradeoff, not a claim that the follow-up shrinks every metric.

Results vary by sandbox load. Prior TBT measurements ranged enough that the previous final build was slower than the original baseline on that metric. Do not attribute current TBT improvements to UI code alone: the login's critical functionality did not change, and these are three-run local samples, not field measurements.

## Experiment ledger

| Hypothesis                                                                    | Evidence                                                                                                                                                                               | Decision                                                                                                  |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Delay dashboard download and render auth HTML before client-session hydration | Intermediate split-only mobile LCP median 963ms vs baseline 2626ms; previous final 995ms. Auth JS dropped from 247786B to 224412B at intermediate split, then ~229KB after UX changes. | Keep. Largest improvement is removing the client-only content gate, not claiming enormous bundle savings. |
| Bound the dual desktop/mobile transaction DOM to pages of 25                  | Previous pass: 53343→1689 DOM elements and Activity median881→124ms with1,000 records; 1,001 CSV lines still exported.                                                                 | Keep. Far beyond run noise and regression tests preserve scope.                                           |
| Add blanket memoization or a worker to every calculation                      | Seed calculations small; no evidence they dominate measured interaction after pagination.                                                                                              | Not attempted. No speculative useMemo/worker dependency.                                                  |
| Add third-party font/image pipeline, resource hints or analytics              | Interface uses system fonts, SVG charts and same-origin assets; no external critical connection.                                                                                       | Not attempted. No payload/privacy cost without a measured need.                                           |

## Regression guards

`npm run test:performance` (running production server required) runs three Lighthouse samples, checks the median, then measures both routes' observed payloads:

- Login LCP ≤2,500ms, CLS ≤0.1, TBT ≤200ms, performance ≥90.
- Login JS ≤240KiB gzip, dashboard JS ≤280KiB gzip, CSS ≤24KiB gzip.
- E2E test seeds1,000 records and asserts25 rows, <2,500 DOM elements, pagination/filter reset and all-matches CSV.
- `.github/workflows/quality.yml` runs production build, Chromium workflows and these budgets. It is added locally, not remotely executed.

No RUM/CrUX integration, p75/p95 field assertion, field INP, actual4G device or production response-time claim. Add consent-aware, privacy-safe field monitoring only with a reviewed production deployment. Reassess budgets if functionality or framework dependencies change; never relax them silently to hide a regression.

## UI composition tradeoff

Use TanStack Table 8.21.3 for a single sorting/paging model across semantic desktop rows, phone cards and all-results CSV. Stable IDs preserve React row identity, text comparisons use a collator, currency comparisons use raw integer paise, and only 25 matches are mounted per representation. Keep the chart implementation lightweight rather than adding a chart/theme/animation bundle without a requirement. The 56-check suite verifies the behavior; unchanged performance budgets verify the payload boundary.

## Backend-preparation build (historical; before appearance support)

The Supabase account area is separate from the public demo. These numbers continue to measure the demo login/dashboard, **not** hosted Supabase latency or account-session refresh. No live project is configured in this preview.

| Current measurement           |     Result | Limit / interpretation                               |
| ----------------------------- | ---------: | ---------------------------------------------------- |
| Login observed JS gzip        |    230807B | ≤240KiB                                              |
| Dashboard observed JS gzip    |    277524B | ≤280KiB                                              |
| Shared CSS gzip               |     17857B | ≤24KiB                                               |
| Login mobile median LCP       |      904ms | ≤2500ms, local simulation                            |
| Login mobile median TBT       |      105ms | ≤200ms; samples 46.5–117ms                           |
| Login CLS                     |          0 | ≤0.1                                                 |
| Median Lighthouse performance |         99 | ≥90; three fresh profiles                            |
| 1000-record Activity median   |    94.48ms | Same Playwright/two-frame benchmark; not field INP   |
| 1000-record Activity DOM      | 2297 nodes | 25 desktop rows +25 phone cards; regression cap<2500 |

Evidence: `reports/current-lighthouse.json`, `reports/performance-budgets.json`, `reports/current-audit.json`, `reports/backend-preparation-list.json`. Existing budgets are unchanged. The 71-check default suite and 8-check HTTP-contract fixture suite pass. Shared editor extraction and the account link do not pull Supabase Auth into the demo's browser bundle. The public worker precaches public static code, but never live account pages or data.

Backend capacity remains unmeasured: offset pagination/exact counts, owner-configuration locking, full-history aggregate cost, email limits, hosted concurrency and the target runtime all need actual-stack query-plan/load tests before a production/free-tier capacity promise. OpenNext emits an experimental Node middleware warning; see BACKEND.md.

## Appearance build (before full-page transaction entry)

Added the explicitly requested light/dark/system preference using pinned next-themes 0.4.6. No chart or animation dependency was added. Unchanged budgets still pass after the theme initialization/provider and semantic palette changes.

- Login JS gzip: **233399B**; dashboard JS gzip: **280287B**; shared CSS gzip: **18928B**.
- Three mobile Lighthouse performance scores: **99, 99, 100**; median **99**. Median LCP **951ms**, TBT **116.8ms**, CLS **0**. Local synthetic measurements only.
- **76/76** default checks and **9/9** isolated gateway checks passed. Dark-mode axe checks plus overflow guards pass at 320/390/768/1440px on the demo and at 390/1440px in the configured account fixture.
- Evidence: current lighthouse and budget JSON, `tests/appearance.spec.ts`, `tests/backend-http.spec.ts`, `screenshots/dark-*.png`. Historical backend-pass figures above are retained for comparison; no hosted Supabase or deployment verification was performed.

## Full-page transaction entry (before version management)

Presentation-only change: the shared transaction editor now uses an individual document screen instead of a Radix modal. Existing validation, demo mutations and account API save handlers remain unchanged. No dependency or budget changes.

- **85/85** default checks, **9/9** isolated account-gateway checks, production build and TypeScript pass.
- Payloads: login JS **233484B**, dashboard JS **281037B**, CSS **19250B** gzip; existing route budgets pass.
- Mobile Lighthouse: **100, 100, 98**, median **100**; median LCP **938ms**, TBT **79ms**, CLS **0**. Synthetic localhost only, not field measurements.
- Evidence: current lighthouse/budget JSON, `tests/transaction-screen.spec.ts`, and `screenshots/transaction-page-*.png`.

## Version management build (before canonical schema, v0.2.0)

About/release notes use locally bundled structured data; no runtime version API or dependency was added. Release metadata is checked before production builds. All existing transaction save functions and policies are unchanged.

- **90/90** default checks, **9/9** isolated account-gateway checks and **11/11** release-tool tests passed, plus production build, release metadata consistency and TypeScript checks.
- Final payloads: login JS **233484B**, dashboard JS **282500B**, CSS **19577B** gzip. All original payload limits remain unchanged and pass.
- Final three-run mobile Lighthouse median: performance **99**, LCP **966ms**, TBT **118.9ms**, CLS **0**. Synthetic localhost measurements, not field/physical-device results.
- Two earlier measurement batches failed the unchanged CLS budget. Layout-shift diagnostics identified mobile `.auth-form-wrap` movement; top-aligning the phone form instead of vertical auto-centering removed the observed shifts in the next two three-run batches. Diagnostics now retain layout-shift nodes in Lighthouse summaries. These observations are not a universal no-shift guarantee.
- Evidence: `reports/current-lighthouse.json`, `reports/performance-budgets.json`, `reports/versioning-verification.json`, `tests/versioning.spec.ts`, `tools/tests/release.test.mjs`. No hosted Supabase changes, repository commits/tags, remote releases or deployments were performed.

## Canonical single-file schema (before searchable options)

Schema **1.0.0 / revision 1** is maintained in `supabase/schema.sql`, independently of app **0.2.0**. Shipped app notes are unchanged; pending database tooling work is recorded under Unreleased. The former CLI migration is archived, not executed alongside the canonical installer.

- **98/98** default checks, **9/9** isolated HTTP gateway checks and **11/11** release-tool tests passed: **118 total**, with the 14 SQL/file checks included in the default suite. Production build, typecheck, metadata checks and unchanged performance budgets pass.
- Payloads: login JS **233483B**, dashboard JS **282661B**, CSS **19577B** gzip. Mobile median LCP **958ms**, TBT **165ms**, CLS **0**, Lighthouse performance **98**. Synthetic localhost only; original budget limits unchanged.
- Evidence: `reports/schema-verification.json`, `reports/current-lighthouse.json`, `reports/performance-budgets.json`, `tests/schema-file.spec.ts`, `tests/backend-database.spec.ts`.
- The PostgreSQL/WASM fixture has mocked Supabase Auth prerequisites. No live SQL Editor run, full Docker Supabase stack, hosted Auth/PostgREST verification or deployment is claimed.

## Searchable transaction options (before v0.3.0 policy/roadmap)

The reusable combobox uses React and existing icons, with React Hook Form Controller wiring. No new dependency, remote search, schema change or save-handler change. Keyboard/pointer selection commits only configured option names.

- **105/105** default checks and **9/9** isolated account-gateway checks passed; the unchanged release tooling suite remains **11/11**. Production build, typecheck and metadata checks pass.
- Payloads: login JS **234780B**, dashboard JS **285310B**, CSS **20025B** gzip. Original budgets unchanged and pass; dashboard is now close to its 280KiB limit, so avoid adding dependencies without measurement.
- Three mobile lab runs: median performance **99**, LCP **1005ms**, TBT **76ms**, CLS **0**. One LCP sample was **2910ms** (others **903/1005ms**), so this is variable localhost evidence, not a claim every load is below 2.5s or real-device/field verification.
- Evidence: `tests/searchable-select.spec.ts`, updated configuration/account fixture tests, `reports/searchable-options-verification.json`, current lighthouse/budget reports and `screenshots/search-dropdown-*.png`.

## Versioned completion policy and roadmap (v0.3.0)

This update versions the pending compatible schema-file/searchable-dropdown changes and records the user-required completion policy plus planning decisions. Expense subcategories, budgets and net worth remain plans, not implemented features. No finance logic or canonical SQL was changed by this planning request.

- **105/105** default checks, **9/9** account-gateway fixture checks and **12/12** isolated release-tool tests passed: **126 total**. Build, typecheck, release/schema metadata and the new no-pending-notes handoff gate pass.
- Payloads: login JS **234779B**, dashboard JS **285483B**, CSS **20025B** gzip. Original limits remain unchanged; dashboard headroom is small, so feature routes should be lazy-loaded.
- Three-run mobile lab median: performance **99**, LCP **966ms**, TBT **118ms**, CLS **0**. Local synthetic evidence only, not field metrics or real-device certification.
- Evidence: current lighthouse/budget JSON, `reports/roadmap-verification.json`, `docs/FEATURE-ROADMAP.md`, `AGENTS.md`, `tools/tests/release.test.mjs`. No remote tags/releases, live schema changes or deployments were performed.

## Rephased plan and progress register (v0.3.1)

Documentation/metadata-only update: phase scope is now ordered by relative complexity and dependencies, with actual status/evidence in `docs/IMPLEMENTATION-TRACKER.md`. P0 planning is complete; no future finance feature is implemented. Schema 1.0.0 and application logic are unchanged.

- Targeted validation: **12/12** release-tool and **5/5** version/About/offline tests, metadata/schema checks, typecheck, formatting and production build pass. The full 105-check finance/UI suite and 9-check account fixture suite were **not rerun for this documentation-only request**; their prior results remain historical.
- Current gzip payloads: login JS **234780B**, dashboard JS **285578B**, CSS **20025B**. Original budgets unchanged and pass. Local three-run medians: LCP **968ms**, TBT **81.5ms**, CLS **0**, performance **100**. Synthetic evidence only.
- Evidence: `reports/rephasing-verification.json`, current performance reports and the P0 completion journal. No live/hosted/device verification or deployment was performed.

## P1 illustrative design baseline (v0.3.2)

Design/documentation and release-metadata update only; no finance runtime or SQL implementation. P1 detailed user review remains pending in the tracker.

- Standalone artifact: **56/56** study/width/theme combinations pass, no horizontal overflow, script errors, external requests or automated WCAG A/AA violations. These checks do not certify unimplemented finance screens or replace user/device review.
- Targeted app validation: **12/12** release fixtures and **5/5** rebuilt About/version/offline tests; formatting, metadata/schema, typecheck and production build pass. Full finance and account HTTP fixture suites were not rerun for this design-only change.
- Gzip payloads: login JS **234780B**, dashboard JS **285653B**, CSS **20078B**. Original limits pass without changes; dashboard headroom **1067B**. Feature screens must remain lazy-loaded.
- Three-run mobile lab medians: performance **100**, LCP **914.8ms**, TBT **87ms**, CLS **0**. One run scored 92 with TBT 359ms; the unchanged gate uses the three-run median. These are synthetic localhost results, not field or physical-device evidence.
- Evidence: `reports/p1-design-verification.json`, `reports/p1-ux-checks.json`, `reports/performance-budgets.json` and `reports/current-lighthouse.json`. No live/hosted operations performed.

## P2 overall monthly-budget demo (v0.4.0)

New overall budget screens/logic are lazy-loaded; the existing demo About panel is now lazy-loaded too. This preserves the original initial-route limits while retaining offline availability through the generated worker's static-asset precache. No category allocations, net worth, account budget APIs or SQL changes are included.

- Full final regression: **162/162** default checks (including 37 budget policy + 20 budget UI), **9/9** account HTTP fixtures and **12/12** release fixtures. **183 distinct checks**; targeted repeats are not added to this total. Build, TypeScript, format/release/schema checks pass.
- Budget UX scans cover empty/form/saved/delete-confirmation states at 320/390/768/1440 widths in both themes; keyboard/focus, horizontal overflow, quota failures, cooperative Web Lock contention, missed storage notifications and first-entry-offline lazy screen loading are verified.
- Original gzip limits unchanged: login JS **234600B**, dashboard JS **284225B**, CSS **20100B**. Dashboard margin **2495B**. Budget screen code is not in the measured initial dashboard payload; the offline test verifies its separately precached chunk loads without first visiting it online.
- Final three-run isolated mobile lab medians: performance **99**, LCP **951ms**, TBT **115ms**, CLS **0**. Each run's required metrics were separately checked to be finite. No field/physical-device claims.
- Earlier concurrent HTTP/performance measurement exceeded the TBT gate, and a later retry contained one incomplete Lighthouse run. Neither is final evidence: retained as `reports/p2-lighthouse-concurrent.json` and `reports/p2-lighthouse-incomplete.json`. The unchanged gate passed on complete isolated final runs; no thresholds were relaxed. The existing measurement tool can accept an incomplete run, so the additional finite-metric check was required for this handoff; the tool itself was not changed in P2.
- Evidence: `reports/p2-verification.json`, `reports/performance-budgets.json`, `reports/current-lighthouse.json`, `reports/p2/` final overview/form screenshots and `/home/user/raas-p2-*.log`. P3 has not started; hosted/Auth/device/security/restore checks remain explicitly separate.

## P3 current manual net-worth demo (v0.5.0)

Net-worth screens and storage/calculation code are lazy-loaded; the static-asset worker precaches their chunks for first-entry-offline use. No history/trend UI, feeds, account wealth APIs or SQL implementation is included.

- Final full regression: **208/208** default checks, including **26 wealth-policy + 20 wealth-UI** checks and all previous budget/finance/configuration/PWA/a11y/schema/version checks. Account HTTP fixtures **9/9**, release fixtures **12/12**: **229 distinct checks**. Build, typecheck, format/release/schema checks pass.
- W01–W06 verify positive debt subtraction, exact zero/negative totals, atomic initial storage, append-only same-day corrections, older-date selection, 35-day/Kolkata boundaries, explicit closure, archived totals, corrupt/migration data, quotas/capacity, shared demo storage, offline first entry, stale notifications and queued shared-lock saves.
- Empty/create/saved/close screens have no horizontal overflow or automated WCAG A/AA violations at 320/390/768/1440 widths in light/dark. Notification scans wait for the existing entrance opacity transition to settle; no audit rule was excluded. Final phone-light form and desktop-dark totals screenshots inspected. No physical-device certification.
- Original initial-route budgets unchanged: gzip login JS **234608B**, dashboard JS **284430B**, shared CSS **20101B**. Dashboard headroom **2290B**. New feature payload is lazy, not included in initial-page totals; offline tests prove it is precached separately.
- Three complete isolated mobile lab runs: median performance **99**, LCP **961ms**, TBT **113ms**, CLS **0**. All required run metrics were separately checked finite. These are localhost synthetic results, not field metrics.
- Evidence: `reports/p3-verification.json`, `reports/p3/`, current Lighthouse/performance reports and `/home/user/raas-p3-*.log`. Schema source is byte-identical to the prior canonical 1.0.0/revision 1. No hosted change or deployment; P4 has not started.

## P4 optional demo taxonomy and compatibility (v0.6.0)

Migration/configuration/child/report code is loaded on demand. The first attempt statically included the migration engine and exceeded the unchanged dashboard payload limit; that arrangement was rejected. Configuration and the v2 repository now load only when needed, and the public-asset worker precaches the lazy chunks for offline use.

- Final production-build default suite **260/260**, including **32 taxonomy policy + 19 taxonomy UI** checks; **9/9** account HTTP and **12/12** release fixtures: **281 distinct checks**. The same 19 taxonomy UI cases were subsequently repeated with strengthened offline-reload and optional-field accessibility assertions; repeats are not added to the total. Build/typecheck/format/release/schema gates pass.
- T01–T06 cover optional/type/parent selection, historical aliases/archive/custom lists, identity/snapshots, strict count/byte limits, unmapped reclassification, default/extended CSV, migration interrupted at each commit stage, candidate conflicts, old-tab forks, stale writes/quota failures, read-only compatibility and independent budget/wealth behavior.
- Configuration and the new optional-field editor pass settled-notification WCAG A/AA scans and no-horizontal-overflow checks at 320/390/768/1440 in both themes, including offline operation. Mobile-light editor and desktop-dark configuration screenshots inspected. Not an exhaustive or physical-device audit.
- Unchanged initial gzip budgets pass: login JS **234567B**, dashboard JS **284274B**, shared CSS **20333B**. Dashboard headroom **2446B**. Optional feature chunks are precached separately, not counted as if they were initial-page assets.
- Three complete isolated mobile Lighthouse runs, all required metrics finite: performance median **100**, LCP **956.451ms**, TBT **90.5ms**, CLS **0**. No field metrics or deployment claim.
- Evidence: `reports/p4-verification.json`, `reports/p4/`, `reports/current-lighthouse.json`, `reports/performance-budgets.json` and `/home/user/raas-p4-*.log`. Account strict-v1 payload/SQL unchanged (canonical file SHA-256 verified); no account subcategories/API/schema or live operations.

## P5 category budget demo and copying (v0.7.0)

The budget extension remains lazy-loaded behind Budgets. The public-asset worker precaches the new budget-v2/upgrade/copy chunks for first-entry-offline operation. Retained budget-v1 behavior remains available until explicit upgrade; account APIs and canonical SQL are unchanged.

- Final production-build full default suite **310/310**, including **29 category-budget policy + 21 category-budget UI** checks. Account HTTP fixtures **9/9**, release-tool fixtures **12/12**: **331 distinct checks**, no duplicate counting of targeted runs. Build/typecheck/format/release/schema verification pass.
- A01–A05 verify exact zero/positive allocations, sum/cap and Not budgeted/Unallocated/Remaining distinctions, full-month child/No subcategory/Unmapped reconciliation, renamed/archived snapshots, reference-locked deletion, copy cancel/overwrite/archived-exclusion/past confirmations, atomic writes, migration interruption/resume/forks, quotas/corruption/revisions and missing-notification/queued-lock conflicts. Offline first-entry upgrade, allocation save, copy and reload pass. An open legacy draft survives another tab's format activation but cannot overwrite allocations.
- Overview, allocation editor and copy preview pass WCAG A/AA scans and no-horizontal-overflow checks at 320/390/768/1440 in light/dark. Mobile-light form and desktop-dark overview screenshots inspected. Legacy saved-state scans now target the actual progress section rather than also matching the new upgrade callout and wait for notification entrance opacity, without excluding toasts or audit rules.
- Initial gzip budgets unchanged: login JS **234567B**, dashboard JS **284670B**, CSS **20333B**. Dashboard headroom **2050B**. Optional feature chunks remain separate from the initial route measurement.
- Three complete isolated Lighthouse mobile runs, all required metrics finite: performance median **100**, LCP **956.4369ms**, TBT **82ms**, CLS **0**. Local lab evidence only, not field or physical-device certification.
- Evidence: `reports/p5-verification.json`, `reports/p5/`, current Lighthouse/performance JSON and `/home/user/raas-p5-*.log`. No live project, database operation, remote tag/release or deployment.

## P6 net-worth history and month-end trends (v0.8.0)

History/trend code is a separate lazy module; its static chunks are included in the public offline worker inventory. No new persisted dataset or migration is introduced. The existing current-net-worth projection and write path are reused.

- Production default regression **363/363**, including **28 history-policy + 25 history-UI** cases. HTTP fixtures **9/9**, release fixtures **12/12**: **384 distinct checks**. Build/typecheck/release/schema checks pass. A strengthened maximum-envelope policy fixture validates 50,000 retained revisions before 25-row paging and 24-month projection within the 3-second local smoke-test threshold; this is not a physical-device SLA.
- Twenty-four screenshots and WCAG A/AA scans cover portfolio/trend, revisions and correction states at 320/390/768/1440 in both themes. No document overflow; exact-value table scrolls in its labelled region. Mobile-light trends/correction and desktop-dark revision screenshots inspected. Offline first-entry history and old-date correction/reload, quota/input preservation and other-tab disabling/reload are verified.
- Unchanged initial gzip limits pass: login JS **234567B**, dashboard JS **284682B**, CSS **20333B**. Dashboard headroom **2038B**. Lazy feature payload is separate; offline installation still fetches its complete static asset inventory.
- Three fresh finite Lighthouse profiles: performance **93/97/100**, LCP **1045.103/902.716/904.991ms**, TBT **321.949/193/58.5ms**, CLS **0**. Median performance **97**, LCP **904.991ms**, TBT **193ms**, CLS **0** pass the existing median gate. HTTP/release fixtures overlapped the first samples; run 1 exceeded the single-run TBT target. These are variable localhost lab samples, not field INP/Core Web Vitals or an every-run/physical-device guarantee.
- Evidence: `reports/p6-verification.json`, `reports/p6/`, `reports/current-lighthouse.json`, `reports/performance-budgets.json`, `/home/user/raas-p6-*.log`. Account APIs and canonical SQL remain unchanged; no deployment or hosted operation.

## P7 first account-taxonomy slice (current, v0.9.0; P7 still In progress)

The account taxonomy manager/breakdown is lazy-loaded. Only storage-free taxonomy helpers are shared with the demo. Account runtime data and APIs remain outside the public PWA cache; the static JS inventory is still precached. This slice does not implement account budgets/wealth.

- Final production default regression **393/393**, including **22 new SQL/WASM + 8 policy** checks, HTTP/UI fixtures **23/23** (14 new), release fixtures **12/12**: **428 distinct checks**, no duplicate counting of targeted repeats. Build/typecheck/format/release/schema gates pass.
- Twenty-four account configuration/editor/breakdown screenshots with WCAG A/AA and no-document-overflow checks at 320/390/768/1440 in both themes. Phone-light editor, desktop-dark configuration and narrow-dark breakdown visually inspected. Failed/offline/version-conflict transaction drafts, configuration replacement conflicts and demo finance-key invariance are tested.
- Unchanged initial gzip budgets pass: login JS **234567B**, dashboard JS **284690B**, CSS **20347B**. Dashboard headroom **2030B**; keep subsequent P7 modules lazy instead of enlarging the dashboard entry chunk.
- Three fresh finite Lighthouse profiles, run before fixture checks (no parallel browser suite): median performance **100**, LCP **906.9556ms**, TBT **85.5ms**, CLS **0**. Local synthetic mobile evidence, not field/physical-device certification. Account fixture scans are separate from login Lighthouse metrics.
- Evidence: `reports/p7-taxonomy-verification.json`, `reports/p7-taxonomy/`, `reports/current-lighthouse.json`, `reports/performance-budgets.json`, `/home/user/raas-p7-*.log`. Canonical schema 1.1.0/revision 2 is locally tested only; original step-1 payload intact. No actual full Supabase stack/type generation or hosted operation; P7 remains incomplete.
