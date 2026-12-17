# Roadmap delivery tracker

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

**Single source of truth for roadmap progress.** Scope and acceptance criteria live in [FEATURE-ROADMAP.md](FEATURE-ROADMAP.md); release history lives in [CHANGELOG.md](../CHANGELOG.md). Do not maintain competing status tables elsewhere.

- Last reviewed: **7 December 2026**.
- Application version: **0.12.6**.
- Database schema: **1.3.0 / revision 4**. P7 delivered appended taxonomy, budget and wealth-ledger/API steps; earlier payloads remain intact.
- Feature scope: **offline-demo taxonomy/budgets/manual wealth/history plus locally verified online account taxonomy, budgets/copy and wealth lifecycle/history/trend screens/APIs**. Account services remain unconfigured here; this is integration-ready local work, not connected/hosted production certification.
- P1–P8 completion: **7 of 8 delivery phases** at their documented local scope. P0 is planning setup and excluded; this is not an effort-weighted percentage.
- Current work: **P8 remains Blocked after documentation organization**, v0.12.6, 7 December 2026. All 21 root project guides/phase notes now live under indexed `docs/`; only README/AGENTS/CHANGELOG/SECURITY remain at root. Links, release/schema metadata, production build and scoped browser/policy/docs fixtures pass. No finance/runtime/SQL change, push, deployment or acceptance waiver; **7 of 8**.

## Status rules

| Status      | Meaning                                                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Planned     | Scoped but not started; prerequisites or implementation instruction may still be outstanding.                                 |
| Ready       | Planning prerequisites are satisfied. This does not authorize implementation.                                                 |
| In progress | Work has actually started under a user request. Keep one primary phase active unless parallel scope is explicitly agreed.     |
| In review   | Deliverables exist but acceptance/verification is not complete.                                                               |
| Blocked     | A started/ready phase cannot proceed; record the specific blocker and what resolves it.                                       |
| Complete    | Every scoped exit criterion has evidence, tracker/checklists are updated, and completed work has its version/changelog entry. |

Dependency waiting alone is shown as Planned, not as a fabricated active blocker. Tests, dates and versions are actuals, not forecasts. Never mark a demo-only phase as account/hosted support; never mark all features complete because a plan, mockup or SQL file exists.

## Phase register

| ID  | Phase                                            | Complexity                | Depends on                     | Status   | Actual completed | Completion version | Evidence / next action                                                                                                                                                             |
| --- | ------------------------------------------------ | ------------------------- | ------------------------------ | -------- | ---------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0  | Rephase roadmap and establish tracking           | Low                       | Confirmed planning scope       | Complete | 2026-12-07       | 0.3.1              | Documents/links validated; build, 12 release-tool tests, 5 version/About tests, metadata/type checks and performance budgets pass.                                                 |
| P1  | Contracts, UX and migration/acceptance design    | Low → medium              | P0                             | Complete | 2026-12-07       | 0.3.2              | User accepted the reviewed baseline by instructing continuation to the next phase; design evidence in reports/p1-design-verification.json.                                         |
| P2  | Monthly overall budget MVP                       | Medium                    | P1                             | Complete | 2026-12-07       | 0.4.0              | Offline demo B01–B06 verified: 37 policy + 20 UI tests within 162 default checks; 9 HTTP fixtures, 12 release fixtures and unchanged performance budgets pass.                     |
| P3  | Manual current net-worth balances                | Medium                    | P1; after P2 in delivery order | Complete | 2026-12-07       | 0.5.0              | W01–W06 verified: 26 policy + 20 wealth UI tests within 208 default checks; dated revisions, offline/failed-save/race safeguards, unchanged performance budgets.                   |
| P4  | Optional expense subcategories and compatibility | Medium → high             | P1; after P3 in delivery order | Complete | 2026-12-07       | 0.6.0              | T01–T06: 32 policy + 19 UI checks; opt-in migration/recovery, retained snapshots, default CSV compatibility and unchanged-account boundary verified.                               |
| P5  | Category budgets and month-copy flow             | High                      | P2 + P4                        | Complete | 2026-12-07       | 0.7.0              | A01–A05 verified: 29 policy + 21 UI checks, atomic allocations/copy, compatibility migration, retained snapshots and unchanged account/schema boundary.                            |
| P6  | Net-worth history and month-end trends           | High                      | P3                             | Complete | 2026-12-07       | 0.8.0              | 28 history-policy + 25 history-UI checks; as-of/month-end reconciliation, exact-date corrections, unknown/stale/closure/archive, unchanged finance storage/API/SQL.                |
| P7  | Account backend and canonical schema integration | Very high                 | P2–P6                          | Complete | 2026-12-07       | 0.12.0             | Local integration-ready exit verified: taxonomy/budgets/wealth APIs and UI; 539 checks, missing actual-stack/type-generation/hosted gates explicitly recorded, not certified.      |
| P8  | Cross-feature acceptance and release readiness   | Very high / cross-cutting | P2–P7                          | Blocked  | —                | —                  | Local v0.12.2 stack evidence retained; v0.12.3 GitHub/Workers files and scoped local checks verified. Required hosted/security/recovery/device evidence absent. See DEPLOYMENT.md. |

## Phase checklists

### P0 — planning/tracking setup

- [x] Preserve the user's confirmed two-level/optional taxonomy, monthly overall/category budget and manual net-worth choices.
- [x] Split delivery into low-to-high-complexity slices with dependencies and acceptance gates.
- [x] Establish one progress register, status definitions and completion/change-record rules.
- [x] Verify documents, version/changelog consistency and unchanged schema; validate the rebuilt About/release notes.
- [x] Record P0's completion evidence and actual version. This does not complete P1–P8.

### P1 — contracts and design

- [x] Final navigation and unresolved product choices reviewed with the user.
- [x] Field/ID/limit, local storage and API contracts recorded in `docs/P1-DESIGN.md` (proposed baseline).
- [x] Additive SQL/local migration and incompatible-old-client write strategy internally reviewed and documented; no SQL executed.
- [x] Responsive illustrative studies and per-phase acceptance/recovery plan internally checked; 56 width/theme/study combinations pass.
- [x] User accepted the detailed baseline by instructing continuation to the next phase after the review handoff.

### P2 — overall monthly budget

- [x] Demo month selection and explicit budget create/edit/delete implemented.
- [x] Full-month spending, missing budget, remaining/overspend and warnings correct.
- [x] Exact arithmetic, date boundaries, >25-entry scope and failed-write/offline tests pass.
- [x] Transactions/configuration byte snapshots unchanged by budget edits/deletion; demo-only completion stated.

### P3 — current manual net worth

- [x] Demo asset/debt items and explicit dated balance updates implemented.
- [x] Current totals, zero values, negative net worth and last-updated labels correct.
- [x] Observations retained from first write; append-only same-date correction, earlier-date values and explicit zero closure tested.
- [x] Failed-write/offline, cross-tab/queued-lock and shared demo-login tests pass; budgets/configuration/transactions unaffected.

### P4 — expense subcategories

- [x] Configuration child add/rename/archive/restore and unused-only deletion implemented.
- [x] Optional searchable expense selection and parent/type switching correct.
- [x] Stable identity/snapshots and legacy migration preserve records without guessed mappings.
- [x] History, filters, reports and reviewed CSV compatibility reconcile.

### P5 — category budgets

- [x] Atomic cap/allocation editing with unallocated amount and zero allocations implemented.
- [x] Stable parent totals include children and No subcategory exactly once.
- [x] Renamed/archived/unmapped records and overspending remain visible.
- [x] Copy-month preview/confirmation and conflict/failure tests pass.

### P6 — net-worth history

- [x] Observation history, corrections and as-of/month-end views implemented.
- [x] Latest-eligible-value calculation avoids duplicate observations and future values.
- [x] Unknown pre-first history, stale carry-forward and closure/archive rules tested.
- [x] Historical totals reconcile without affecting spending or budgets.

### P7 — account/schema integration

- [x] New versioned steps appended only to `supabase/schema.sql`; prior payloads intact.
- [x] Owner-scoped bounded APIs, RLS/grants and revision-safe writes implemented.
- [x] Install/upgrade/replay/rollback, two-owner/anonymous and fixture API/UI tests pass.
- [x] Actual-stack/type-generation verification state recorded (pending, not certified); cloud stays online-only and separate from demo storage.

#### P7 first slice — delivered account taxonomy, not phase completion

- [x] Append schema revision 2 only; preserve the original step-1 payload and test canonical-v1 upgrade, replay and injected-failure rollback.
- [x] Explicit account-only format-2 opt-in, safe parent-ID backfill, null preexisting children, preserved recorded labels/values and revision invalidation.
- [x] Bounded/version-aware configuration and transaction APIs, owner/anonymous isolation, old-format rejection, SQL membership/history/deletion guards and full-month identity aggregates.
- [x] Shared account category/child/editor/details surfaces, paired parent/child filters, opening-base revision preservation, offline/failed-save drafts, no demo data import/fallback, responsive/light/dark scans.
- [x] Implement account overall/category budgets and copy with atomic revision/reference checks in appended schema revision 3; scoped local tests verified, direct-DML protocol limitation documented.
- [x] Complete local account wealth integration: ledger/APIs and account forms/history/trends/closure UI with fixture acceptance delivered through v0.12.0.

#### P7 third slice — delivered wealth ledger/API, not wealth UI or phase completion

- [x] Append schema revision 4 only; retain prior payload hashes and verify fresh/v3 upgrade/replay/injected rollback with existing budgets/allocations preserved.
- [x] Owner wealth item/append-only observation tables; classification/date/logical-ID/capacity/lifecycle guards; atomic initial value, corrections, metadata/archive and explicit zero closure with expected item/date revisions.
- [x] Independent wealth format-1 bounded APIs, full-owner as-of/archived/incomplete/stale totals, cursor history, completed-month trends, Auth/origin/private/no-store and invalid/stale/duplicate/cross-owner tests.
- [x] Integrate account wealth forms/list/history/trends/closure screens, draft/offline/conflict/uncertain-response handling, focus/Back and responsive/accessibility fixtures without demo repository imports.
- [x] Complete local P7 acceptance for the remaining modules and record actual full-stack/type-generation as pending at that historical boundary. The later P8 v0.12.2 follow-up supplies representative real local-stack evidence; hosted certification is still not claimed.

### P8 — integrated acceptance

- [x] Prior local-phase evidence and cross-feature totals/history/upgrade reconciliation rerun (468 default checks, including 5 new integrated cases).
- [x] Local automated accessibility, responsive/light/dark, keyboard and cache/offline boundaries rerun; 64 HTTP/browser fixtures pass. Manual assistive technology/device acceptance remains external.
- [x] Original performance budgets and representative large-data safeguards pass; dashboard initial-JS headroom is 2014 B.
- [x] Disposable real local stack/generated types, representative Auth/Data API/RLS, supported-RPC contention/CAS and same-cluster logical restore verified (19 stages).
- [ ] Required hosted/Auth email/runtime, security/advisor, intended-environment recovery and physical-device/manual accessibility evidence. **Absent evidence is explicitly blocking**, not waived by local results.
- [x] Local tracker, release scope, version/changelog, recovery and deployment-preparation documentation reconciled at v0.12.3.

Latest repository/Worker preparation: [DEPLOYMENT.md](DEPLOYMENT.md), `reports/github-readiness/verification.json`. Local acceptance evidence: [P8-LOCAL-STACK.md](P8-LOCAL-STACK.md), `reports/p8-local-stack/release-verification.json`; earlier fixture-only handoff: [P8-ACCEPTANCE.md](P8-ACCEPTANCE.md), `reports/p8-verification.json`. No P8 completion date/version is entered because its full exit remains blocked.

## Blockers, open decisions and external gates

P1 baseline is accepted, P2–P6 are complete in the offline demo, and P7 is locally integration-ready Complete at its documented scope. P8’s user-authorized disposable stack follow-up now supplies generated types and representative real local Auth/PostgREST/RLS/concurrency/logical-restore evidence. The temporary stack and dumps were removed. Required intended-environment gates below remain blocking; local evidence does not certify hosted activation.

| Item                                                             | State                                 | How it is resolved                                                                                                                                                                                   |
| ---------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation/starter lists/past edits and wealth lifecycle choices | Confirmed                             | Keep four tabs, empty children, confirmed past edits, >35-day staleness and explicit dated-zero closure/history.                                                                                     |
| Real local account stack/generated public types                  | Verified at disposable local scope    | 19 passing stages and regenerated/checked types; see P8-LOCAL-STACK.md. Stack is stopped/removed, not a persistent account service.                                                                  |
| Local supported-RPC concurrency and logical restore              | Representative checks pass            | Owner-lock contention on separate connections, one-winner stale writes, same-cluster dump/restore with row/owner/history/ledger/totals reconciliation. No load or production recovery certification. |
| Hosted Auth/email/Data API/runtime                               | Not configured/verified               | Explicit authorization and a disposable intended environment; include actual confirmation/recovery/PKCE, refresh/expiry/revocation, rate limits and runtime acceptance.                              |
| Security/advisors                                                | Not performed in intended environment | Full policy/grant/dependency/exposure/deployment review, findings/remediation/retest; local catalog checks do not waive this gate.                                                                   |
| Intended-environment backup/restore                              | Not verified                          | Approved backup/retention/encryption, isolated restore/reconciliation and recovery objectives; local same-cluster logical drill is only partial evidence.                                            |
| Physical-device/browser/manual accessibility                     | Not performed                         | Agree real browser/device and assistive-technology matrix; retain manual install/offline/update/keyboard/zoom/screen-reader results.                                                                 |

These are not approvals to connect, reset, migrate or deploy any hosted project.

## Completion journal — completed work only

### P0 — complete · 7 December 2026 · v0.3.1

- **Delivered:** low-to-high-complexity sequencing, dependencies/exit criteria, the sole progress register and maintenance/completed-work changelog instructions.
- **Evidence:** roadmap/tracker phase IDs and Markdown links checked; source formatting, `release:verify`, `db:schema:check`, TypeScript and production build pass. `test:release`: **12/12**; `tests/versioning.spec.ts`: **5/5**, including light/dark About and offline notes. Existing performance budgets pass after the rebuilt v0.3.1.
- **Scope/environment:** planning and release metadata only; no finance logic or SQL change, no hosted operation. The full finance regression/HTTP suites were not rerun for this documentation-only update; their prior run is not relabelled as new evidence.
- **Changelog:** [CHANGELOG.md](../CHANGELOG.md), version **0.3.1**, describes this completed planning/tracking revision only.
- **Remaining:** P1–P8 are not completed; subcategories, budgets and net worth remain unimplemented. P1 was Ready at that handoff; see the current register for subsequent authorized work.

Do not list P1–P8 as completed here until their exact phase scope passes its exit criteria.

For each completion, record: phase ID, actual date, version, delivered scope, verification evidence/environment, remaining exclusions and changelog heading/link. If a partial subtask is completed while the phase remains open, its release note must name the partial scope and the phase must stay In progress/In review.

## Partial-work record — P1 design baseline · 7 December 2026 · v0.3.2

Historical subtask handoff: this was **not a phase completion entry**. P1 was In review at that handoff; subsequent acceptance is recorded below.

- Delivered: confirmed product choices; proposed field/identity/limit, demo storage and account API contracts; staged migration/old-client recovery design; phase acceptance IDs; seven self-contained illustrative screen studies.
- Verified: 56 width/theme/study checks across 320/390/768/1440 widths and light/dark, with no horizontal overflow, script errors, external requests or automated WCAG A/AA violations. Phone light and desktop dark screenshots inspected. These are artifact checks, not working-feature acceptance.
- Release metadata/schema, formatting, TypeScript and production build pass; release-tool fixtures **12/12**, rebuilt About/version/offline tests **5/5**, unchanged performance budgets pass. Evidence: `reports/p1-design-verification.json`, `reports/p1-ux-checks.json` and local build/UI/performance logs.
- Not rerun: full finance regression and account HTTP fixture suites for this design-only change. No finance runtime or canonical SQL changes; no account/hosted/device validation, remote tag or deployment.
- At that handoff: detailed user review was pending and P2 was not started. Changelog v0.3.2 describes design work only. Subsequent user acceptance and P2 delivery are recorded below.

## P1 acceptance — complete · 7 December 2026 · design baseline v0.3.2

- User instructed “continue to next phase” after the P1 design review handoff; treated as baseline acceptance and P2-only implementation authorization.
- Delivered and verified design scope is unchanged from the v0.3.2 subtask evidence above. This acceptance completes design, not finance runtime or hosted support.
- Acceptance is recorded with the subsequent v0.4.0 request. Only P2 was authorized; its completion is recorded below.

## P2 completion — complete · 7 December 2026 · v0.4.0

- **Delivered:** explicit monthly cap create/edit/delete, selected month 1900–2100, full-month expense spending and remaining (including negative), missing-budget state, 80%/100% warnings, past-month acknowledgements, revision/timestamp metadata, separate delete confirmation and offline hash routes.
- **Safety:** dedicated strict v1 envelope; shared Web Lock and reread/expected-revision checks; quota/stale/missed-notification errors retain input; later migration metadata fails closed; unsupported locking is read-only. Transaction/configuration bytes are untouched by budget mutations. Overspending does not block a transaction. A save queued behind a Web Lock guards Back/navigation until commit completes.
- **UX:** drawer/sidebar + Home shortcut + command access, four existing mobile tabs, full-page form, connected input errors and focus restoration. Empty/form/saved/delete-confirmation states pass automated WCAG A/AA scans and no-overflow checks at 320/390/768/1440 widths in light/dark. Final phone-light and desktop-dark overview/form screenshots inspected.
- **Verified:** final production build, TypeScript, format/release/schema checks; full default suite **162/162** (includes **37 budget-policy + 20 budget-UI**, existing finance/configuration/PWA/accessibility/schema/version tests); account HTTP fixtures **9/9** and release-tool fixtures **12/12**. **183 distinct checks** across those three suites, not counting repeated targeted reruns.
- **Performance:** original budgets unchanged and passing. Gzip: login JS **234600B**, dashboard JS **284225B**, shared CSS **20100B**; dashboard headroom **2495B**. Three complete isolated Lighthouse mobile runs: median performance **99**, LCP **951ms**, TBT **115ms**, CLS **0**. Earlier loaded/incomplete measurements are retained separately, not counted as final evidence.
- **Evidence:** `reports/p2-verification.json`, `reports/performance-budgets.json`, `reports/current-lighthouse.json`, `reports/p2/` screenshots and `/home/user/raas-p2-{build,regression-final,http,release,performance-final}.log`. Changelog **0.4.0** records only P2 and accepted design scope.
- **Boundary:** browser-local demo, shared across demo logins on that origin; no budget export/durable backup. Sample-transaction reset leaves caps unchanged. No allocations, copy, rollover, subcategory or wealth implementation. No account budget API/table or canonical SQL change (still **1.0.0/revision 1**), hosted changes, remote tag or deployment. Full local Auth/PostgREST and physical-device verification remain future external gates.
- **Next:** P3 current manual net-worth balances is Ready but requires the user's instruction. P4–P8 remain Planned.

## P3 completion — complete · 7 December 2026 · v0.5.0

- **Delivered:** manual asset/liability items with fixed kind/group after initial valuation; explicit dated non-negative INR balances, current assets/debts/net worth, last-valued/updated labels, stale (>35 calendar days) and unknown/incomplete states. Zero balances and negative net worth are valid; debts are positive amounts owed.
- **History-ready:** item and initial observation commit atomically; same-date corrections append revisions and older-date entries never replace a later current value. Names and archive/restore remain explicit. Archived nonzero balances still count. Confirmed closure atomically appends a dated zero on/after the latest date; no reopening/hard deletion, no later observations, earlier-date corrections retained.
- **Safety:** strict `raas_paisa_demo_wealth_v1` envelope, shared Web Lock and reread/expected store/item/observation revisions; stable retry IDs; stale/missed-notification/quota errors retain input. Newer/corrupt/migration formats fail closed; unsupported locking is read-only. Capacity never trims history. Navigation/Back is guarded while an explicitly submitted save waits for the shared lock.
- **UX:** lazy Net worth screen via drawer/sidebar, Home shortcut and command palette; four phone tabs unchanged. Full-page forms and connected validation/focus. Empty/create/saved/close screens pass settled-notification WCAG A/AA scans and no-horizontal-overflow checks at 320/390/768/1440 widths in both themes. Phone-light balance form and desktop-dark totals screenshots inspected.
- **Verified:** final default suite **208/208**, including **26 wealth policy + 20 wealth UI** and all existing transaction/budget/configuration/PWA/accessibility/schema/version tests. Account HTTP fixtures **9/9**, release-tool fixtures **12/12**: **229 distinct checks** across the three suites; targeted repeats not counted again. Production build, TypeScript, formatting, release/schema gates pass.
- **Performance:** original budgets unchanged and pass. Gzip login JS **234608B**, dashboard JS **284430B**, shared CSS **20101B**; dashboard margin **2290B**. Three complete isolated mobile Lighthouse runs: median performance **99**, LCP **961ms**, TBT **113ms**, CLS **0**. Required metrics separately checked finite; no field/physical-device claims.
- **Evidence:** `reports/p3-verification.json`, `reports/p3/` screenshots, current Lighthouse/performance JSON and `/home/user/raas-p3-{build,regression,http,release,performance,format}.log`. Changelog **0.5.0** records P3 only; no further phase auto-starts.
- **Boundary:** browser-local, shared across demo logins; no encrypted/durable backup or wealth export. Clearing site storage loses it; transaction CSV and sample reset do not back up/clear wealth. No wealth history/trend browsing, feeds/prices, account APIs/tables or canonical SQL changes (still **1.0.0/revision 1**), hosted operation, tag or deployment. Actual full-stack/Auth/device/security/restore gates remain later work.
- **Next:** P4 optional expense subcategories and compatibility is Ready for an explicit request, not started. P5–P8 remain Planned.

## P4 completion — complete · 7 December 2026 · v0.6.0

- **Delivered:** optional expense-only children in expandable parent configuration. Add/rename/archive/restore, confirmed unused-only deletion, reserved aliases and global stable IDs. Parent archive disables future child selection without destroying child state. Custom lists start with no children.
- **Transactions/history:** searchable optional Subcategory, explicit No subcategory, parent/type clearing, valid saved-context archive/rename retention. Parent/child snapshots, paise amounts, IDs/dates preserved. Unmapped amount/note edits retain null IDs until explicit parent reclassification. Shared account forms default to their existing contract.
- **Migration/recovery:** explicit preview/acknowledgement; strict single workspace-v2 envelope, source fingerprints/SHA-256 checks, verified candidate copies and atomic manifest-pointer commit. Exact interrupted-candidate resume only. Legacy keys retained. Shared Web Lock, expected revisions, stale-detail/editor/configuration checks, quota/input retention and unsupported-browser read-only behavior. Old tabs cannot be forcibly upgraded: changed v1 keys produce a visible fork, block writes and preserve both raw branches for export. No unsafe stale-v1 rollback, auto-merge or restore/import is offered. See `docs/P4-UPGRADE.md`.
- **Reporting/export:** recorded-label search/details; child-ID and No subcategory filters. Insights identity-based parent drill-down reconciles children plus No subcategory, with Unmapped included; existing label chart retained. Default **seven-column CSV unchanged**; explicitly labelled extended export adds recorded Subcategory. Both preserve filtered/sorted/all-pages, formula-safe/BOM/CRLF behavior.
- **Boundaries/limits:** canonical v2 expense parents require children arrays; income/payment entries cannot contain them. 100/list, 50 children/parent, 1,000 children/configuration, 100 aliases/entry and 64 KiB configuration bound; preflight/authoritative validation never trim data. Budget v1/wealth v1 stay independent and compatible; overall spending uses all v2 expenses. Recovery JSON includes raw browser finance keys but is not an encrypted/durable backup or a tested automated restore.
- **Verified:** final v0.6.0 default suite **260/260** (including **32 taxonomy policy + 19 taxonomy UI** and the explicit unchanged-account taxonomy rejection check). The 19 taxonomy UI cases were repeated with strengthened offline-reload and configuration/editor accessibility assertions. Account HTTP fixtures **9/9**, release-tool fixtures **12/12**: **281 distinct checks**, targeted repeats not counted twice. Build/typecheck/format/release/schema gates pass. Canonical SQL byte-identical to P3, schema **1.0.0/revision 1**.
- **UX/performance:** new configuration/editor states have no horizontal overflow or automated WCAG A/AA violations at 320/390/768/1440 widths, light/dark; offline upgrade/configuration/selection and supported-manifest budget/wealth coexistence verified. Phone-light editor and desktop-dark configuration screenshots inspected. Original initial payload limits unchanged: gzip login JS **234567B**, dashboard JS **284274B**, CSS **20333B**; dashboard margin **2446B**. Three complete finite Lighthouse mobile lab runs: median performance **100**, LCP **956ms**, TBT **90.5ms**, CLS **0**. Not field/physical-device certification.
- **Evidence:** `reports/p4-verification.json`, `reports/p4/`, current Lighthouse/performance reports, `/home/user/raas-p4-{build,regression-final,taxonomy-final,http,release,performance,format-final}.log`. Changelog **0.6.0**; no remote tag/release, deployment, hosted project or database operation.
- **Next:** P5 category budgets is Ready for a separate explicit request. Category allocations/copy, wealth history/trends and P7 account taxonomy/API/SQL work remain outside P4. P5 has not started.

## P5 completion — complete · 7 December 2026 · v0.7.0

- **Delivered:** optional stable-parent category allocations saved atomically with the overall cap. Zero allocations, Not budgeted, missing plans, Unallocated versus actual Remaining, negative overspend and 80/100% status boundaries are distinct. Entire-month spending includes every child/No subcategory once, income/wealth excluded, and Unmapped remains counted. No rollover, automatic income cap, refund netting or subcategory limits.
- **Identity/history:** current category names label reports; allocations retain recorded parent labels across renames. Archived same-month allocations/spending remain visible; new references require active parents. Any retained monthly allocation, including zero, prevents parent hard deletion under the shared finance lock. Confirmed budget deletion removes the cap/allocations together, never transactions.
- **Copy:** dedicated previous-month preview, active allocation/current-name mapping, explicit archived exclusion list/acknowledgement and existing-target replacement acknowledgement. Cap/allocations only, never source IDs/spending/transactions. Source/target record plus store/workspace revision fences reject changed previews. Past-month acknowledgement is rechecked against Asia/Kolkata at commit and clears after edits. Cancel never writes.
- **Compatibility/recovery:** separate strict budget-v2 key, retained v1 source and initial candidate, SHA-256/source fingerprints and manifest revision 2 as migration commit point. Explicit upgrade requires stable P4 identities; preserves original cap/record IDs/revisions/timestamps with empty allocations. Pre-pointer failures leave v1 active; exact interrupted candidates resume only on acknowledgement. New legacy writers and older P4 manifest readers reject incompatible writes. Open legacy drafts stay visible/read-only if another tab upgrades. Old-tab v1 budget changes fork/block all participating finance writes; preserve/export both raw branches. No multi-key atomicity, unsafe stale-v1 rollback, automatic merge/restore or encrypted/durable backup claim. See `docs/P5-BUDGETS.md`.
- **Concurrency/offline:** one shared Web Lock coordinates budget allocation/copy/deletion and category reference changes; writes reread configuration and budgets inside it. Stale/missed-notification/quota failures keep inputs/preview. Queued saves guard Back and commit once. Explicit Reload does not replace a draft without the separate replace control. Offline first-entry upgrade, category save, copy and reload verified; unsupported secure-browser locking stays read-only.
- **Verified:** final v0.7.0 full default suite **310/310**, including **29 category-budget policy + 21 category-budget UI** cases and all prior finance/configuration/PWA/accessibility/schema/version checks. Account HTTP fixtures **9/9**, release fixtures **12/12**: **331 distinct checks**, targeted repeats excluded. Build/typecheck/format/release/schema gates pass. Canonical SQL byte-identical to P4, schema **1.0.0/revision 1**. The old-budget saved-state audit was scoped to its named progress section after adding the upgrade callout, and waits for notification entrance opacity; no WCAG rule or toast was excluded.
- **UX/performance:** overview/form/copy screens have no horizontal overflow or automated WCAG A/AA violations at 320/390/768/1440 in both themes. Phone-light allocation form and desktop-dark overview screenshots inspected. Original initial gzip limits pass unchanged: login JS **234567B**, dashboard JS **284670B**, CSS **20333B**; dashboard headroom **2050B**. Three complete finite isolated mobile Lighthouse runs: median performance **100**, LCP **956ms**, TBT **82ms**, CLS **0**. No field/physical-device certification.
- **Evidence:** `reports/p5-verification.json`, `reports/p5/`, current Lighthouse/performance reports and `/home/user/raas-p5-{build,regression-final,http,release,performance,budget-recheck,format-final}.log`. Changelog **0.7.0**; no remote tag/release, deployment, live project or hosted database operation.
- **Next:** P6 net-worth history and month-end trends is Ready for a separate explicit request, not started. Account budget/taxonomy/wealth APIs and SQL remain P7; no later phase is automatically authorized.

## P6 completion — complete · 7 December 2026 · v0.8.0

- **Delivered:** portfolio as-of controls and 3/6/12/24 completed-month ranges, accessible exact-value table and complete-only SVG points with gaps for unknown/incomplete months. Month rows open their snapshot; deep links and browser Back/Forward restore view parameters. No current/future partial month masquerades as month-end; dates are real 1900–2100 and future snapshot dates are rejected.
- **History/correction:** per-item revision history (25/50/100 per page), newest date/revision first, exact amount/note/IST saved time, retained superseded values, logical-date counts and explicit bad-page recovery. Correct a selected date through the existing full-page editor; prefill/reload that exact date, append under expected store/item/logical-observation revisions and restore focus on Save/Cancel. Closing zeros remain read-only; earlier corrections retain closure.
- **Correctness:** latest eligible observation per item and newest correction only, never sum revisions. Unknown before first value is not zero; incomplete known balances and coverage are explicit. Stale >35 calendar days is relative to each selected date. Archives remain included; closure is an atomic dated zero retaining prior history. Integer-paise asset/debt sums and large negative net worth reconcile at the 100-item maximum. Metadata is current, not historically reconstructed; corrections restate effective valuation history. No market-return claim.
- **Boundaries/recovery:** no migration, new key or editable monthly-total store. Browsing is read-only; corrections write only wealth-v1. Transactions, Recorded balance, configuration, budgets and manifests remain unaffected. Existing shared-lock and revision fences, quota/draft preservation, other-tab stale-save disabling and explicit reload are retained. First-entry lazy history and corrections work offline and after reload. Account APIs and canonical schema remain unchanged; no P7 work.
- **Verified:** production v0.8.0 full default suite **363/363**, including **28 new history-policy + 25 new history-UI** cases, plus **9/9 HTTP fixtures + 12/12 release fixtures = 384 distinct checks**. Targeted development/recheck runs are not double-counted. The maximum-history fixture was subsequently strengthened to validate a real single-item 50,000-revision envelope before bounded paging/24-month projection; the policy suite was rerun. Build/typecheck/format/release/schema gates pass; SQL SHA-256 remains `ae180962164ffce325ae623a414831a92b98cd52849fc1fc18d5d9b1a47eae27`, schema 1.0.0/revision 1.
- **UX/performance:** 24 history/trend/revision/correction screenshots across 320/390/768/1440 in light/dark, with no horizontal document overflow or WCAG A/AA scan violations. Phone-light trends/correction and desktop-dark revisions visually inspected. Fresh three-profile mobile Lighthouse sample median: performance **97**, LCP **904.991ms**, TBT **193ms**, CLS **0**. Run 1 TBT was **321.949ms** during concurrent fixture checks; the unchanged median gate passes, not an every-run guarantee. Initial gzip login JS **234567B**, dashboard JS **284682B** (2038B headroom), CSS **20333B**, all within unchanged limits. No field or physical-device certification.
- **Evidence:** [P6-HISTORY.md](P6-HISTORY.md), `reports/p6-verification.json`, `reports/p6/`, current Lighthouse/performance JSON and `/home/user/raas-p6-{build-final,regression-final,http,release,performance,policy-final,format-final}.log`. Generated offline worker `2d8abe3a44166071`, 47 public assets + 5 anonymous routes. Changelog 0.8.0; no remote tag/release, deployment, account connection or hosted database operation.
- **Next:** P7 account/backend/schema integration is Ready for a separate explicit request. P7/P8 are not automatically authorized.

## P7 first increment — account taxonomy delivered · 7 December 2026 · v0.9.0

**P7 remains In progress, not Complete.** This is a versioned delivery of its first independently verified integration slice; the P7 register completion date/version remain blank. P8 is not started or authorized.

- **Schema:** same canonical `supabase/schema.sql`, now **1.1.0 / revision 2**, with original step-1 payload byte-identical to the archived original (SHA-256 `ed19f02a2b3e59e7470ff8d0ba5f52436348fcb5f86ac917ce7b8d45f7b84f15`). Appended version/identity columns, JSON compatibility/history guards, owner-first identity/date index, account-only upgrade trigger and security-invoker usage/breakdown functions. No new privilege bypass, demo import or hosted operation.
- **Compatibility/API:** installing SQL leaves existing accounts format 1; explicit acknowledged account opt-in atomically maps unique recorded/current aliases, preserves original transaction data and created timestamps, advances revisions and never guesses a child. Format-2 configuration/transaction bodies required after opt-in, with 409/UPGRADE_REQUIRED for incompatible bodies. Old direct JSON clients cannot strip child arrays or downgrade. Body limits 64/4/1 KiB and private/no-store/origin/auth/revision guards retained. Paired parent/child filters and full-month exact expense aggregates added without changing Recorded balance.
- **Screens:** shared category/child managers, full-page searchable editor and details, storage-free taxonomy helpers and opening-revision/configuration capture. Used children/parents retain labels and cannot be deleted; new active/current-label selections versus unchanged historical selections are distinguished. Offline/failed/version-conflict drafts remain, with no local finance persistence, mutation queue or demo fallback. No account budget/wealth UI/table/API is delivered.
- **Verified:** production v0.9.0 **393/393 default checks**, including **22 new account-taxonomy PostgreSQL/WASM + 8 policy** checks, plus **23/23 HTTP/UI fixtures** (14 new account-taxonomy cases) and **12/12 release fixtures**: **428 distinct checks**. Targeted development repeats not double-counted. Typecheck/build/format/release/schema gates and local documentation links pass. Original step payload immutability, fresh install/canonical-v1 upgrade/replay/injected rollback, owner/anonymous isolation, malformed/cross-parent/forged values, deletion/history, stale replacements, >25-entry totals and byte bounds tested.
- **UX/performance:** 24 screenshots across account configuration/editor/breakdown at 320/390/768/1440, light/dark; no document overflow or automated WCAG A/AA violations. Mobile-light editor, desktop-dark configuration and narrow-dark breakdown visually inspected. Fresh finite isolated three-profile lab median: performance **100**, LCP **906.956ms**, TBT **85.5ms**, CLS **0**. Initial gzip login JS **234567B**, dashboard JS **284690B** (2030B headroom), CSS **20347B**, all within unchanged limits. Lab/fixture results are not physical-device or hosted certification.
- **Environment/evidence:** Docker and psql are absent; no `.env.local`/live project configured. Hand-authored database type contract updated but **not represented as generated**; full-stack generation/Auth/PostgREST/concurrent-connection/advisor/backup/device verification remains pending. [P7-ACCOUNTS.md](P7-ACCOUNTS.md), `reports/p7-taxonomy-verification.json`, `reports/p7-taxonomy/`, current Lighthouse/performance reports and `/home/user/raas-p7-{build-final,regression-final,http-final,release,performance,format-final}.log`. Worker `33e1e0d74b04e2fb`, 50 public static assets + 5 anonymous demo routes; account/API responses stay excluded.
- **Remaining authorized P7:** account budgets/allocations/copy/reference guards and wealth/history/closure, each with additional immutable schema steps, owner/revision validations and tests. P7 is not complete merely because this slice has a release. No background continuation, deployment, remote tag or automatic hosted connection is implied.

## P7 second increment — account budgets delivered · 7 December 2026 · v0.10.0

**P7 remains In progress, not Complete.** Account wealth/history is next; P8 is not authorized.

- **Scope:** online owner monthly caps, optional parent allocations with explicit zero, complete monthly spending/remaining, distinct Unallocated/Not budgeted states, explicit confirmed past changes and previous-month copy with replacement/excluded-archive review. Drafts survive failed/offline/conflicting requests in memory; explicit Reload replaces unsaved values. No demo finance storage, queue, rollover, income-derived cap or wealth/history implementation.
- **Schema/API:** canonical 1.2.0/revision 3 appended, earlier payloads intact; owner RLS/FKs, immutable identities, revisions/timestamps, deferred allocation sums/capacity, referenced-parent guards and security-invoker read/preview/atomic-write RPCs. Configuration/source/target fences checked under configuration-first locks. Direct table DML remains owner-granted for invoker execution: RLS/integrity triggers apply, while CAS/past/copy-confirmation is the supported RPC protocol, not an arbitrary direct-DML guarantee.
- **Verified:** production build/typecheck/schema/release/format pass. **422 default + 31 HTTP/browser fixtures + 12 release = 465 distinct checks**, including 22 budget database + 7 policy + 8 HTTP/browser cases. Initial simultaneous suites hit PGlite timeout/SIGKILL and one browser timeout; unchanged tests passed full sequential isolated reruns. Targeted reruns are not counted twice.
- **UX/performance:** 24 responsive/theme overview/editor/copy captures, automated A/AA scans and no-overflow pass; 3 development images inspected. Unchanged performance gates: median 100, LCP 918.3283ms, TBT 86ms, CLS 0; login JS gzip 234582B, dashboard 284706B (2014B headroom), CSS 20347B. Worker `fb61134c07bd8d5d`, 51 public assets + 5 anonymous routes; no account/API caching.
- **Evidence/environment:** [P7-BUDGETS.md](P7-BUDGETS.md), `reports/p7-budget-verification.json`, `reports/p7-budgets/`, `/home/user/raas-p7b-{build-final,regression-isolated,http-isolated,release,performance,format-final}.log`. PGlite/fixture gateway is not real Supabase; hand-authored types not generated; actual Auth/PostgREST/concurrency/advisor/backup/device checks pending. No hosted operations, deployment or remote release/tag.
- **Next:** separately continue the remaining authorized P7 account wealth/history/closure slice and appended schema step; do not mark P7 complete or start P8.

## P7 third increment — account wealth ledger/API delivered · 7 December 2026 · v0.11.0

**P7 remains In progress.** This continuation deliberately delivers backend/ledger before account wealth screens. P8 is not authorized.

- **Scope:** manual INR assets/positive liabilities, immutable classification, atomic initial values, append-only dated corrections, revision-checked metadata/archive, explicit closing zero with stable operation ID, as-of unknown/carry-forward/>35-day stale semantics and completed-month trends. Archived values stay in totals; no transaction/budget/Recorded-balance side effects, demo import, offline queue, automatic retry, hard delete or reopen.
- **Schema/API:** canonical 1.3.0/revision 4 appended; all three prior payload hashes asserted unchanged. Owner RLS/FKs/grants, append-only/capacity/identity/date/deferred lifecycle checks and security-invoker read/write RPCs. API format 1 is independent of taxonomy format 1/2. Item/history keysets and full-owner totals are bounded; pages are live reads, not multi-request snapshot exports. Expected revisions and future UI consent use the supported RPC protocol; arbitrary direct-owner DML is not certified as CAS/consent safe.
- **Verified:** production build/typecheck/schema/release/format gates pass; **459 default + 39 HTTP/browser fixtures + 12 release = 510 distinct checks**. New wealth coverage 30 SQL/WASM + 7 policy + 8 HTTP, no rerun double counting. 100-item and synthetic administrator-seeded 50,000-revision capacity fixtures verify no trim/bounded reads, not sequential-write throughput or live concurrency.
- **Performance:** unchanged payload/lab gates: median 100, LCP 927.7647ms, TBT 45ms, CLS 0; login gzip JS 234583B, dashboard 284707B (2013B headroom), CSS 20347B. Worker `6b28ffca51ae4d47`, 51 public assets + 5 anonymous routes; no account/API caching. No new wealth UI/a11y/screenshots claimed; existing UI regressions pass.
- **Evidence/environment:** [P7-WEALTH-API.md](P7-WEALTH-API.md), `reports/p7-wealth-api-verification.json`, `/home/user/raas-p7w-{build-final,regression-final,http-final,release,performance,format-final}.log`. Real Supabase/Auth/PostgREST/type generation/concurrent connections/advisors/backup/device verification remains pending. No hosted SQL, deployment, remote release/tag or automatic connection.
- **Next:** account wealth list/forms, as-of/history/trends and explicit closure UI with opening-revision/draft/uncertain-response handling, navigation/accessibility and responsive fixtures. Only then review remaining P7 acceptance; do not start P8.

## P7 fourth increment and local phase exit — account wealth UI · 7 December 2026 · v0.12.0

**P7 is Complete only at its documented locally integration-ready scope**, with pending actual-stack/type-generation verification explicitly recorded as allowed by the roadmap. No connected/hosted/production certification is claimed. P8 is Ready, not authorized or started.

- **Delivered:** lazy Account Wealth overview/as-of totals, item creation/metadata/archive, date-specific corrections, explicit zero closure, cursor history and completed-month trend tables, shared wealth styles without demo persistence imports. Opening item/date revisions, explicit reload, confirmation reset, unknown/stale/archived disclosures, in-memory navigation/filter state, error/heading/return focus and busy Back guards preserve account boundaries.
- **Uncertain writes:** typed HTTP status, stable item/logical/revision/close IDs, locked retry after network/server/ack ambiguity, explicit saved-state checks without mutations, no-match warning and deliberate reload/reset. Saved values/IDs are reviewed instead of silently rebasing or blindly retrying; metadata confirms current matching state, not an operation audit log. No offline queue, local finance storage or response replay promise.
- **Verified:** v0.12.0 **463 default + 64 HTTP/browser fixtures + 12 release = 539 distinct checks**. New 4 policy + 25 UI cases cover critical failures/conflicts/closure/history/pagination/no-side-effects. Forty viewport/theme/view screenshots and automated WCAG A/AA/no-document-overflow checks pass; final 320-light editor, 1440-dark trends, 390-dark closure inspected. Development exposed and fixed page-size/filter reset on return; no relaxed assertions/timeouts.
- **Schema/performance:** canonical 1.3.0/revision 4 and full file digest unchanged from v0.11.0; no SQL change. Build/typecheck/format/schema/release gates pass. Unchanged performance gates: median 99, LCP 990.3107ms, TBT 102ms, CLS 0; login JS gzip 234583B, dashboard 284707B (2013B headroom), CSS 20347B. Worker `05b07328e925728e`, 54 public assets + 5 anonymous routes, no account/API response caching. Lab/fixture results, not field/device evidence.
- **P7 exit reconciliation:** fresh/incremental/replay/rollback/checksum, owner/anonymous isolation, invalid/reference/stale/duplicate writes, bounded owner APIs, fixture UI and online/demo/PWA separation pass across the four P7 slices. Types remain hand-authored; missing real-stack verification is recorded, not relabelled as generated or live. Direct owner DML retains documented supported-RPC CAS/consent limits and pending concurrency/grant review.
- **Evidence:** [P7-WEALTH-UI.md](P7-WEALTH-UI.md), `reports/p7-wealth-ui-verification.json`, `reports/p7-wealth-ui/`, `/home/user/raas-p7wu-{build-final,regression-final,http-final,release,performance,format-final}.log`. Earlier slice notes are historical.
- **Next:** wait for a separate P8 request. Actual-stack/Auth/PostgREST/type-generation/advisor/security/backup/device checks still require a suitable environment and explicit hosted authorization; no connection/migration/deployment/remote release/tag or automatic P8 work occurred.

## Partial-work record — P8 local acceptance · 7 December 2026 · v0.12.1

**Not a phase-completion entry. P8 is Blocked**, with no full-completion date/version; roadmap progress remains 7 of 8 at documented scopes.

- **Authorization/scope:** user continuation after the P7 handoff authorized integrated local acceptance, not hosted configuration, migration or deployment. Earlier P7 handoffs describe the authorization state at their own historical boundary.
- **Delivered:** five integrated database cases for full-scope transaction/taxonomy/budget reconciliation, preserved labels/history through rename/archive/copy, wealth-only closure, owner/anonymous boundaries, v1→v4 installer rollback/retry/replay and a 1,001-row exact ledger plus maximum wealth valuation. No finance runtime, API, storage format or SQL changes.
- **Release harness:** dedicated sequential embedded-database worker after the first full run encountered a SIGKILL (467 passed/1 failure). Final clean full run **468 passed**, with no retries/skips. CI job allowance increased 15→45 minutes without changing test assertions or payload thresholds; remote CI not run.
- **Verified:** final production build/typecheck/schema/release/changed-file format gates; **468 default + 64 HTTP/browser + 12 release = 544 distinct checks**. Existing migration/fork/offline/no-store/keyboard/light-dark/responsive/capacity/date/overflow checks rerun. Fresh 40 account wealth screenshots; three representative images visually inspected. No manual screen-reader/physical-device certification.
- **Performance/schema:** three-run synthetic mobile median 99; LCP 958.1453 ms, TBT 137.5 ms, CLS 0. Initial gzip JS login 234583 B/dashboard 284706 B, CSS 20347 B; unchanged caps. Canonical schema 1.3.0/revision 4/full digest unchanged. Worker `23d08794cdf6907c`, 54 public assets + 5 anonymous shell routes only.
- **Recovery/exclusions:** demo source/candidate preservation and no stale-manifest rollback; raw exports are not tested restores. Account drafts are memory-only; uncertain saves require explicit stable-ID/read verification, never blind retry. [P8-ACCEPTANCE.md](P8-ACCEPTANCE.md) documents these limits and the required real-stack/generated-types/Auth/PostgREST/concurrency/security/backup/device gates.
- **Evidence:** `reports/p8-verification.json`, `reports/p8/` durable command logs and performance snapshots. No hosted operations, remote release/tag or deployment. Next action is to provision/authorize appropriate verification environments, not declare 8/8.

## Partial-work record — P8 disposable local stack · 7 December 2026 · v0.12.2

**Not a phase completion.** User explicitly chose the disposable-local-stack path; P8 remains Blocked on the required intended-environment gates above, with no completion date/version.

- **Delivered:** actual local PostgreSQL/Auth/PostgREST/pg-meta/Kong setup and opt-in reproducible verification tools; generated public database types with a separate four-argument nullable-budget overlay; SQL default-null wealth cursors and validated non-null configuration JSON reconciliation. Canonical SQL and all applied payloads remain unchanged.
- **Real-stack evidence:** 19 passing stages against the production v0.12.2 build: install/replay/checksum; real Auth-schema v1→v4 rollback/retry preserving records; generated-type drift check; confirmed/unconfirmed/anonymous sessions and HttpOnly cookies; owner transaction/budget/wealth flows; JWT/getUser and RLS denials; separate-connection owner-lock contention; local RLS/anonymous-RPC catalog checks; one-winner concurrent wealth/budget updates; append-only correction/closure; same-cluster logical backup/restore row/owner/history/ledger/totals reconciliation; logout.
- **Fresh broad checks:** 468 default + 64 HTTP/browser fixtures + 12 release-tool + 6 typegen-tool = **550 individual checks**, plus the 19 real-stack stages separately. First full run had 467 pass/1 SIGKILL. After distinct sequential workers for all six embedded-database suites, clean full rerun passed 468/468 (11.9m); no retries or skipped/relaxed assertions. Build/typecheck/schema/release/format gates pass.
- **Performance:** unchanged caps pass; synthetic three-run mobile medians 100, LCP 944.1566 ms, TBT 74.5 ms, CLS 0. JS gzip login 234583 B/dashboard 284706 B; CSS 20347 B. Dashboard headroom 2014 B. Worker `4726fd7b3f6a48fc`: 54 public assets/5 anonymous routes, no account/API caching.
- **Boundaries/recovery:** minimal application-relevant stack, not every Supabase service. No SMTP/email/PKCE/refresh-expiry/hosted/deployment/advisor/device certification. Restore used a separate database on the same cluster and existing roles/extensions with privileged replay; not PITR/cross-cluster/production disaster recovery. Supported-RPC contention is not high-volume or arbitrary direct-DML CAS certification. All disposable containers/volumes and raw dumps removed; temporary Docker daemon stopped; preview remains unconfigured.
- **Evidence:** [P8-LOCAL-STACK.md](P8-LOCAL-STACK.md), `reports/p8-local-stack/verification.json`, `reports/p8-local-stack/release-verification.json`, redacted logs/performance snapshots in the same directory. Earlier reports retain their historical scope. No hosted migration/deployment or remote tag/release occurred.

## Partial-work record — P8 GitHub/Workers preparation · 7 December 2026 · v0.12.3

**Not a phase completion or deployment approval.** User selected Cloudflare Workers + Supabase after the Pages/server-side architecture distinction was explained; repository readiness only, no push/hosted changes.

- **Delivered:** separate staging/production Worker names/self-bindings, dashboard variable preservation, query-string redaction, private-path Worker-first exact asset routing, public asset/service-worker headers, empty local env examples and ignores for secrets/dumps/builds. No finance logic, account API/storage contract, SQL or applied payload changed.
- **GitHub preparation:** reusable read-only quality CI retains full Chromium/HTTP/performance and adds deployment-policy plus local Worker jobs. Deployment is manual/default-branch only, requires DEPLOY confirmation, quality completion and a selected owner-protected environment; helper checks target/approval/token/account and additionally production gate attestation. No automatic SQL, repository push or deployment. PR/security/dependency-review guidance and [DEPLOYMENT.md](DEPLOYMENT.md) provide owner setup and recovery limits.
- **Fresh checks:** 23 focused PWA/version/disabled-account/policy + 64 HTTP/browser fixtures + 12 release-tool + 6 typegen-tool + 8 deployment-policy + 6 local unconfigured Worker smoke checks pass (**119 scoped checks**). Adapter/Next build, staging and production local dry-run bundling, TypeScript/release/schema/format/link/YAML policy checks pass. Full 468 default and 19 real-stack stages were last rerun at v0.12.2, not freshly repeated for repository/config-only changes; historical results remain separately labelled.
- **Performance/schema:** original caps pass; fresh synthetic mobile medians 98, LCP 938.7182 ms, TBT 152.5 ms, CLS 0. Gzip login JS 234583 B/dashboard 284706 B/CSS 20347 B, dashboard headroom 2014 B. Canonical 1.3.0/revision 4/digest unchanged. Worker identity `39e8dbc7b54a510c`, 54 public assets + 5 anonymous routes.
- **Limitations:** OpenNext continues to warn Node middleware is experimental. Local Worker checks intentionally have accounts unconfigured; no hosted Supabase/Auth/PKCE/refresh, advisor/dependency certification, intended-environment restore, device/manual AT or remote CI acceptance is implied. GitHub environment reviewers, branch protection, actual provider secrets/domains/account IDs and approval attestations must be configured by the owner, never invented. P8 remains Blocked.
- **Evidence:** [DEPLOYMENT.md](DEPLOYMENT.md), `reports/github-readiness/verification.json` and its logs. Clean source ZIP excludes secrets/caches/builds and is for owner review/import, not a pushed repository or deployment. No Git author/commit/tag/remote or license was invented.

## Maintenance record — report packaging · 7 December 2026 · v0.12.4

- **User-approved scope:** exclude generated `reports/` from Git and the smaller source ZIP, retaining the local files and separate reports archive. The independent `screenshots/` folder is unchanged. No finance/runtime/API/schema changes, evidence deletion or acceptance waiver.
- **Delivered:** root report ignore rule and deployment-policy regression guard; CI uploads remain enabled with 14-day retention/missing-file warnings. [EVIDENCE.md](EVIDENCE.md) explains local/archive paths, CI downloads/expiry and regeneration. Report hyperlinks became labelled local paths; historical versions/counts/results remain intact. Source and evidence are packaged separately.
- **Verified:** production build/TypeScript/release/schema/deployment-policy/format/docs checks; 8 version/account-boundary browser cases + 9 deployment-policy cases + 12 release-tool fixtures = **29 scoped checks**. A clean source tree without `reports/` passes metadata/schema/deployment checks and regenerates fresh performance reports; unchanged budgets pass (synthetic mobile median 100, LCP 943.1717 ms, TBT 82 ms, CLS 0; gzip login 234583 B/dashboard 284707 B/CSS 20347 B). No full 468-case regression, real Supabase or Worker runtime rerun for this packaging-only change; previous evidence remains historical.
- **Packaging evidence:** `reports/report-packaging/verification.json` (local/archive artifact) and the separate export-verification manifest accompany the handoff. Source ZIP excludes reports/env/cache/builds/dumps; reports ZIP preserves the evidence snapshot. CRC/entry checks and extracted source metadata/schema/deployment checks pass. Original local reports are retained.
- **Boundary:** P8 is still Blocked on the documented external gates. No project Git initialization/commit/push, remote CI run, hosted settings/migration or deployment was performed.

## Maintenance record — screenshot packaging · 7 December 2026 · v0.12.5

- **User-approved scope:** exclude `screenshots/` from Git/source ZIPs, preserve historical images outside the main project and regenerate the smaller package. All ZIP handoffs stay in `/home/user/raas-paisa-downloads/`, outside the project.
- **Preservation:** 73 original files moved to `/home/user/raas-paisa-evidence/screenshots-v0.12.4/` and checked byte-for-byte against their original hashes, with a separate screenshot ZIP. Four newly generated validation images were moved separately to `screenshots-v0.12.5-validation/` in the same external evidence directory, never overwriting the historical set. Reports and their earlier archive are retained.
- **Delivered:** root screenshot ignore/deployment-policy guard, one added policy test, and fresh screenshot uploads in the existing 14-day quality artifact. [EVIDENCE.md](EVIDENCE.md) explains local/archive paths, automatic regeneration and artifact expiry. No runtime imports from `screenshots/` exist.
- **Verified:** build/TypeScript/release/schema/deployment policy; 8 version/account-boundary browser + 10 policy + 12 release-tool cases = **30 scoped checks**. Browser validation started without a screenshot directory and successfully regenerated outputs. Clean source export excludes both evidence folders, credentials/caches/builds and all ZIPs; CRC/entry checks and extracted metadata/schema/deployment checks pass. SQL 1.3.0/revision 4/digest unchanged. No full regression, real Supabase, Worker runtime or fresh performance rerun for packaging-only work; earlier results remain historical.
- **Boundary:** no project Git commit/push, remote CI run, hosted settings/migration/deployment or P8 completion. External gates remain blocking. Packaging manifests/logs are local `reports/screenshot-packaging/` artifacts and the external handoff manifest.

## Maintenance record — documentation organization · 7 December 2026 · v0.12.6

- **User-approved scope:** maintain project documentation in one folder. Moved all 21 root guides/planning/status/phase documents to `docs/`, preserving contents/history and rebasing links. `docs/README.md` indexes every moved guide. The only root Markdown files are README/AGENTS/CHANGELOG/SECURITY for standard discovery/tooling. Database-local READMEs and the GitHub template remain beside their governed files.
- **Maintenance:** governance and GitHub manual-deployment guidance refer to the new paths. `docs/IMPLEMENTATION-TRACKER.md` remains the sole phase-status authority; the roadmap is scope/acceptance only. Guides explain that inline paths/commands remain project-root relative. New `check:docs` and `test:docs` run in CI and locally to enforce the layout, index coverage and local Markdown-link file targets, not anchors or remote URLs.
- **Verified:** 30 Markdown documents / 167 local links / 21 indexed guides; 5 docs-checker cases (including negative fixtures) + 12 release-tool + 10 deployment-policy + 8 version/account-boundary browser = **35 scoped checks**. Production build, TypeScript, release/schema/deployment policy and formatting pass. Schema stays 1.3.0/revision 4 with unchanged digest. No full default/HTTP/real-Supabase/Worker/performance rerun for this docs/tooling-only change.
- **Packaging:** refreshed source ZIP and export-verification manifest are outside the project in `/home/user/raas-paisa-downloads/`. Extracted source release/schema/deployment/docs checks and CRC/entry checks pass, with reports/screenshots/builds/caches/secrets/ZIPs excluded. Existing separate report/screenshot archives and original external images remain intact. Fresh validation screenshots were moved to `/home/user/raas-paisa-evidence/screenshots-v0.12.6-validation/`.
- **Boundary:** no project Git commit/push, remote CI execution, hosted settings/migration/deployment or closure of P8 blockers. Verification logs remain ignored local artifacts under `reports/docs-organization/`.

## Maintenance procedure for subsequent requests

1. Read the roadmap and this register before starting. Confirm that the requested phase/subtask is authorized and prerequisites hold.
2. Set the real working phase to In progress, or record a concrete blocker. Do not pre-check tests or enter forecast completion versions.
3. During work, update the affected checklist and evidence; keep planned scope out of the shipped-feature list.
4. Once scoped work is complete and verified, record the actual version/date/evidence and add its completion journal entry. If work is unfinished, preserve an accurate partial status instead.
5. Update `lib/release-history.json` with completed changes, apply the appropriate version bump and regenerate `CHANGELOG.md` via the release tool. A completed planning/tracking-only request receives a patch entry describing documents, not feature implementation.
6. Run `release:verify` and relevant schema/build/test checks. The version gate does not replace phase acceptance or prove a hosted deployment.
7. Hand off the completed scope, remaining work and next recommended phase. This tracker is maintained during requested work; no background monitoring or automatic phase execution is implied.
