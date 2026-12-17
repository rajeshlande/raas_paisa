# P7 account budgets — second integration slice

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

> Historical slice handoff: the later [account wealth UI/local exit](P7-WEALTH-UI.md) is delivered in v0.12.0. Earlier counts/statuses below describe that earlier slice; consult the [tracker](IMPLEMENTATION-TRACKER.md) for current phase status and pending environment gates.

**Delivered locally:** app **0.10.0**, 7 December 2026; canonical schema **1.2.0 / revision 3**. **P7 remains In progress**; [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md) is the sole phase-status source. The later [wealth ledger/API slice](P7-WEALTH-API.md) is now delivered; account wealth screens remain pending and are not delivered by this budget slice. P8 is not authorized.

## Use and boundaries

After separately reviewing/applying the complete [canonical schema](../supabase/schema.sql), configuring Auth/server environment and enabling account format 2 in Configuration, open **Account → Budgets**. Schema installation does not connect the app, opt accounts in, create budgets or import demo data. Existing format-1 accounts first see an enable-format notice.

- Select a month between January 1900 and December 2100. Create/edit/delete only on explicit confirmation; month/owner identities cannot change.
- Overall INR limit is ₹0.01–₹9,99,99,999.99, parsed into integer paise without floating-point rounding. Optional parent allocations allow explicit zero, are unique, and sum to at most the overall cap.
- Remaining is cap minus **all** monthly expenses, not filtered/paged transactions or income. Unallocated is cap minus assigned category limits, not Remaining. Missing plan is `null`; missing allocation means Not budgeted. Zero allocated, nearing (≥80%), fully used and over budget are distinct textual states. Children and No subcategory count once; null legacy identities remain visibly Unmapped.
- Create/save/delete of past months requires acknowledgement, checked again in the mutation RPC using Asia/Kolkata. Editing any amount/selection clears the form acknowledgement. Cancel/Back never saves.
- Copy previous month previews caps only, excludes archived allocations and preserves the source cap as Unallocated where appropriate. Explicit replacement and excluded-archive review are required. Confirmation atomically rechecks source, target and configuration revisions; no spending, transaction, income or source budget ID is copied.
- New archived allocations are rejected; existing archived allocations can be retained/edited in their existing month. Rename/archive preserve identity and recorded allocation labels. Referenced parents (including zero allocations) cannot be hard deleted: archive them. Configuration shows budget reference counts separately from transaction counts.
- Online-only, private/no-store account traffic stays outside the public PWA cache. No demo repository, local finance persistence, offline queue, automatic merge/retry, rollover, income-derived cap, subcategory caps, budget CSV export or budget audit ledger is added. Drafts live only in memory and are lost on a full page reload/unmount.

## Additive HTTP contract

All routes authenticate and validate mutation origin. Unknown owner/extra fields are rejected. Writes require `contractVersion: 2`; missing/incompatible format returns 409/UPGRADE_REQUIRED. Bodies use decimal INR strings, revisions use bounded integers, and the existing streaming byte limit remains in force. Money returned by HTTP snapshots is safe integer paise (SQL bigint values are validated before conversion).

| Route                                         | Purpose / required body beyond format                                                                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/finance/budgets?month=YYYY-MM`      | One snapshot: budget or null, current parent names/archive states, configuration revision and complete monthly spending. Exactly one month parameter; no paging. |
| `POST /api/finance/budgets`                   | `id`, `month`, `limit`, `allocations: [{categoryId, limit}]`, `configurationRevision`, `confirmPastEdit`; 201 acknowledgement.                                   |
| `PATCH /api/finance/budgets/:id`              | `revision`, full `limit`/`allocations`, configuration revision and past confirmation.                                                                            |
| `DELETE /api/finance/budgets/:id`             | `revision`, configuration revision and past confirmation. Deletes limits only.                                                                                   |
| `GET /api/finance/budgets/copy?month=YYYY-MM` | Source/target snapshots, included/excluded allocations and resulting Unallocated. Missing source returns 404.                                                    |
| `POST /api/finance/budgets/copy`              | Target `id`/`month`/`revision` (0 if absent), `sourceId`/`sourceRevision`, configuration revision, `confirmPastEdit`, `confirmReplace`, `acknowledgeExcluded`.   |

Success acknowledges a commit; the client reloads the snapshot rather than optimistically fabricating totals/revisions. Revisions are monotonic, **not guaranteed to increase by exactly one**: allocation changes invalidate the parent too. Conflict/offline/failure preserves input. **Reload saved version** intentionally replaces every unsaved amount/selection and clears confirmation. Reload copy preview explicitly refreshes all three revision fences. If a response is interrupted, inspect/reload saved state before retrying; no blind retry is queued.

## SQL and privilege boundary

Step 3 is appended to the same canonical file; step 1 and step 2 checksummed payloads remain unchanged. Added owner-indexed `finance_budgets` and `finance_budget_allocations` have forced owner RLS, anonymous denial, composite owner/budget foreign keys, immutable identities, server revisions/timestamps, allocation membership/snapshot guards and deferred cross-row cap/capacity checks. Reference checks also protect parent deletion. The `finance_usage()` wrapper retains prior keys and adds `budgetparent:<id>` counts.

`finance_budget_month`, `finance_budget_copy_preview` and `finance_write_budget` are security-invoker with empty search paths and no anonymous/public execution. Configuration-before-budget locks serialize participating mutation RPCs and configuration changes; read previews use one statement snapshot. All writes in one RPC commit or roll back together. There is no security-definer owner bypass.

**Direct client limitation:** security-invoker mutation requires authenticated owner table DML grants. RLS/integrity/reference triggers apply to direct table writes, and allocation edits invalidate the budget revision, but expected-revision/past-confirmation/copy-review checks are the **mutation RPC protocol**, not an unbypassable confirmation UI for an owner issuing arbitrary direct DML. Supported clients must use the revision-checked RPC/API, not raw table mutations. Real PostgREST/grant exposure and concurrent-connection review remains a pending production gate; this release does not certify arbitrary direct-client safety or live concurrency.

## Verification and recovery

- Production build/typecheck/schema/release/format checks pass. **465 distinct automated checks:** 422 default + 31 HTTP/browser test-double + 12 release fixtures. This includes 22 budget PGlite database tests, 7 budget policy tests and 8 budget HTTP/browser checks; targeted development reruns are not extra checks.
- Database/WASM checks cover fresh install, revision-2 upgrade, replay, injected rollback/ledger preservation, two owners/anonymous denial, cross-owner references, invalid bounds/duplicate/sum failures, atomic rollback, stale target/config/source, past acknowledgements, rename/archive/references and >one-page spending. Existing revision-1 upgrade and schema drift/newer-version checks also pass.
- Initial simultaneous default+HTTP runs encountered a timed-out/closed PGlite instance, a SIGKILL worker and one browser timeout. **No assertions or timeout limits were relaxed**: sequential isolated full reruns passed 422/422 and 31/31. See retained logs; these passes do not prove memory-pressure resilience.
- 24 screenshots (overview/editor/copy × 320/390/768/1440 × light/dark), no horizontal document overflow or automated WCAG A/AA violations. Three development images were visually inspected (320 light editor, 1440 dark copy, 390 dark overview); final screenshots regenerated with the final scoped heading styling. No physical-device or manual screen-reader certification.
- Unchanged payload/lab gates pass: login gzip JS 234582B, dashboard 284706B (2014B headroom), CSS 20347B. Three-run mobile lab median performance 100, LCP 918.3283ms, TBT 86ms, CLS 0. Synthetic localhost measurements, not field results. Public worker `fb61134c07bd8d5d` includes 51 public assets and 5 anonymous demo routes, not account/API responses.
- Evidence: `reports/p7-budget-verification.json`, `reports/p7-budgets/`, `/home/user/raas-p7b-{build-final,regression-isolated,http-isolated,release,performance,format-final}.log`. Earlier failed concurrent logs are retained separately.

Docker/psql/full local Supabase and configured hosted credentials are unavailable here. Database types are hand-authored, **not generated or actual-stack verified**. Real Auth/PostgREST, multi-connection concurrency, advisors/security, backup/recovery and device gates remain pending. No hosted schema operation, deployment, remote release/tag or automatic account connection occurred.

Before applying anything to an existing project, back up and review the full canonical file. Do not edit applied payloads, forge ledger entries, run archived SQL or downgrade/drop budget tables to roll back. After account writes, use reviewed forward fixes and inspect actual saved state following an interrupted response; no automatic budget history/restore is promised. Unversioned installations still require separately reviewed adoption.
