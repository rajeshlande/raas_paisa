# Integrated acceptance and release-readiness handoff

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

**Local application v0.12.1 · reviewed 7 December 2026.** This is a verified local acceptance subtask, **not full roadmap completion or production certification**. [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md) is the only phase-status source. The user’s continuation authorized local P8 work, not hosted operations.

> Historical v0.12.1 handoff: the local-stack/type-generation absence described below was subsequently narrowed by [P8-LOCAL-STACK.md](P8-LOCAL-STACK.md) at v0.12.2. Earlier counts and boundaries are retained as historical evidence; consult the tracker for current status.

> Current follow-up: [P8 readiness review](P8-READINESS-REVIEW.md) records the supported-runtime/local Worker checks and open dependency/middleware findings from the later review. The historical environment limitations and counts below are not relabelled as fresh results.

## Delivered in this request

- Five new integrated embedded-PostgreSQL acceptance cases in `tests/p8-integration-database.spec.ts` cross transaction, taxonomy, budget and wealth boundaries. No application finance logic, API contract, storage format or SQL payload changes.
- A dedicated sequential test worker prevents prior-suite embedded-WASM allocations accumulating behind this suite. Each case still closes its own fresh database; no automatic retries, skipped checks or relaxed assertions.
- Chromium CI timeout increased from 15 to 45 minutes to accommodate the expanded sequential suite plus installation/build/HTTP/performance. This is a workflow configuration change, **not a claim that remote CI ran**.
- Reconciled release metadata, recovery guidance and outstanding release gates. Local patch version only; no tag, push, deployment or hosted SQL execution.

## Acceptance evidence

All final checks ran against the production v0.12.1 build, sequentially in this workspace, using Chromium, PGlite and a local Auth/Data API double. These are deliberately not real Supabase credentials/services.

| Gate                                                              | Final evidence                                                                                                               |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Default regression                                                | **468 passed**, 11.8 minutes; includes the five new integrated cases                                                         |
| HTTP/browser fixtures                                             | **64 passed**, 2.2 minutes; Auth/Data API double, not hosted PostgREST                                                       |
| Release-tool fixtures                                             | **12 passed**, no failures/skips                                                                                             |
| Distinct checks                                                   | **544 = 468 + 64 + 12**; development/rechecks not added again                                                                |
| Production build / TypeScript                                     | Pass                                                                                                                         |
| Canonical schema / release verification / changed-file formatting | Pass                                                                                                                         |
| Performance                                                       | Three-run synthetic mobile median **99**, LCP **958.1453 ms**, TBT **137.5 ms**, CLS **0**                                   |
| Initial gzip payloads                                             | Login JS **234583 B / 245760 B**; dashboard JS **284706 B / 286720 B**; CSS **20347 B / 24576 B**                            |
| Schema                                                            | **1.3.0 / revision 4**, unchanged full-file SHA-256 `759936382e56a0784052833cf03cacacc78d841f259ab9fef09b8ccfbbbd9785`       |
| PWA                                                               | Worker `23d08794cdf6907c`; 54 public assets and 5 anonymous shell routes; account/API responses and finance records excluded |

The dashboard retains only **2014 B** initial-JS headroom. Keep feature loading lazy; no thresholds were raised. Local Lighthouse is not field INP, low-end-device or network certification.

The first full regression run finished **467 passed / 1 worker SIGKILL**; it is not reported as passing. All five new cases passed in isolation. After adding the dedicated sequential worker, the entire **468-case suite passed in a clean run**, without retrying only the failed test. The failed log is retained alongside final evidence.

Machine-readable evidence and durable logs: `reports/p8-verification.json`, `reports/p8/`. Historical phase handoffs remain historical; their earlier versions/counts are not rewritten as current results.

## Cross-feature coverage

| Requirement                               | Evidence and boundaries                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| X01 — reconciliation and retained history | New integrated cases reconcile income/expense, child breakdown and monthly-budget spending; archive/zero closure changes wealth only. Rename/archive preserves recorded transaction and allocation labels. Copy explicitly excludes archived allocations, copies limits only and leaves source transactions/history unchanged.                                                                                                                                                                                                                                                         |
| X02 — scale/exactness/date safety         | A new 1,001-row mixed-child ledger uses 999999999 paise per expense and reconciles **1000999998999 paise** independently of display pages. A maximum **9999999999999-paise** valuation leaves its spending and budgets unchanged. Rerun existing wealth tests cover 100 retained items, a synthetic 50,000-revision database fixture, bounded history, 1–24-month trends, checked aggregate overflow, debt subtracted once, real/leap/calendar/Kolkata boundaries, unknown/stale and corrections. Synthetic capacity reads are not a 50,000-write throughput or multi-connection test. |
| X03 — migration and recovery              | New whole-installer v1→v4 injected failure rolls back the ledger, retry preserves original records, separate format opt-in retains IDs/amounts/dates/labels/timestamps, and installer replay changes no ledger entries. Existing demo suites rerun opt-in manifests/candidates, quota failure, interrupted resume, old-tab forks and shared-lock revision fences. PGlite rollback is not a hosted backup restore.                                                                                                                                                                      |
| X04 — privacy, navigation and offline     | New integrated two-owner/anonymous checks exercise cross-module reads and failed foreign mutation with unchanged owner state. Existing suites rerun account offline draft/no-queue/no-demo-storage/no-store boundaries, explicit saved-state checks after uncertain writes, native/Back navigation guards, demo first-entry offline chunks, and public-only worker policy. RLS emulation is not real Auth/PostgREST/grant certification.                                                                                                                                               |
| Accessible responsive UI                  | Existing default and fixture suites rerun light/dark, keyboard/focus and automated WCAG A/AA/no-document-overflow checks at **320/390/768/1440 px**. The account wealth fixture regenerates 40 view screenshots. Fresh 320-light editor, 1440-dark trends and 390-dark closure screenshots were visually inspected. These are automated Chromium plus limited visual inspection, not manual assistive-technology or physical-device acceptance.                                                                                                                                        |

Further contracts: [P1-DESIGN.md](P1-DESIGN.md), [P4-UPGRADE.md](P4-UPGRADE.md), [P5-BUDGETS.md](P5-BUDGETS.md), [P6-HISTORY.md](P6-HISTORY.md), [P7-WEALTH-API.md](P7-WEALTH-API.md), [P7-WEALTH-UI.md](P7-WEALTH-UI.md).

## Recovery rules and limitations

### Browser-local demo

1. Before an opt-in format upgrade, finish drafts, close old tabs and privately export **Settings → App & data → Export recovery copies** outside the browser. Ordinary transaction CSV is not a full backup of configuration, budgets or wealth.
2. Failed pre-pointer writes leave the source active. Resume only the reviewed exact candidate; preserve mismatched/corrupt candidates and both branches for review. Never reset to defaults to hide a parse/storage failure.
3. **After v2 writes, do not delete/revert the manifest or reactivate stale v1 bytes.** Retained sources cannot represent later changes. Old-tab forks require reviewed reconciliation/conversion, not overwriting either branch.
4. Recovery exports contain plain-text financial data. They are not encrypted, a tested automatic restore/import flow, or protection against browser eviction before export. Local browser data is neither a secure account nor a durable managed backup.

### Online account

1. Account drafts remain in component memory only. Native unload warnings and guarded pending-write navigation do not make them persistent. Reload, sign-out or leaving the feature can discard them. No demo storage fallback, offline queue, background sync or automatic retry exists.
2. After a conflict, keep the draft visible and explicitly reload the saved version before reviewing a new save. Never silently rebase an expected revision.
3. After a lost/ambiguous write response, use the explicit stable-ID/saved-state check. A missing match is **not permission for a blind retry**. Metadata matching proves current state, not that a particular operation committed or that intervening edits never occurred.
4. Archive retains amounts/history; close requires explicit dated zero. Earlier corrections remain possible under the documented rules; no reopen or later post-close values. SQL installer rollback tests are unrelated to a production point-in-time restore.
5. The canonical installer is append-only with immutable applied payloads. Do not reset a database, edit the ledger, run archive SQL or attempt an unreviewed down-migration. An unversioned legacy installation needs a separately reviewed adoption plan.

### Excluded from this release

No bank feeds, market prices, multi-currency, automatic amortization, transaction-to-wealth reconciliation, rollover, bulk demo import into accounts, automatic restore, OAuth/realtime/account deletion, or cloud parity for every demo chart/CSV feature. No guarantee of post-eviction demo recovery, screen-reader conformance, production backup recovery or hosted security approval is made.

## Required external gates — unresolved

These are release blockers, not optional caveats or authorizations. P8 cannot close while required evidence is absent.

| Gate                                       | Needed to unblock                                                                                                                                                                                                                                               |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Real local Supabase and generated types    | Provision an appropriate local stack; apply/replay/upgrade the canonical installer, generate types from it and review the diff. Current `database.types.ts` remains hand-authored. Docker and `psql` are unavailable here.                                      |
| Actual Auth/PostgREST and grants/RLS       | Explicitly authorized disposable environment/users; verify sessions, confirmation/recovery, API/role/anonymous behavior, owner isolation and real returned error contracts. Never use a privileged browser key.                                                 |
| Multi-connection concurrency               | Test competing writes/locks/CAS/capacity and supported RPC protocols with separate real connections. Direct owner DML is not certified to enforce the UI expected-revision/confirmation protocol.                                                               |
| Security/advisor review                    | Review actual configured grants, RLS, functions/search paths, exposure, dependency/deployment settings and advisor findings; document remediation and retest.                                                                                                   |
| Backup and restore                         | Use an authorized isolated target to take/restore an appropriate backup and reconcile ledger, all modules, ownership, labels, history and revisions; record recovery limitations and restore evidence. A raw demo export or installer rollback is insufficient. |
| Devices, browsers and manual accessibility | Agree target browser/device matrix, then exercise physical mobile/desktop browsers, keyboard-only and screen readers, forms/zoom/contrast/install/offline/update behavior; retain manual results. Automated Chromium viewports do not satisfy this gate.        |

Next work needs a suitable environment and explicit authorization for any hosted actions. Do not supply production secrets in documents, logs or browser code. No hosted connection, migration, deployment, remote release or tag was performed.
