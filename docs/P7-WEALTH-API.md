# P7 account wealth ledger/API — third integration slice

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

> Historical slice handoff: the later [account wealth UI/local exit](P7-WEALTH-UI.md) is delivered in v0.12.0. Earlier counts/statuses below describe that earlier slice; consult the [tracker](IMPLEMENTATION-TRACKER.md) for current phase status and pending environment gates.

**Local delivery:** application **0.11.0**, 7 December 2026; canonical schema **1.3.0 / revision 4**. [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md) remains the sole phase-status source. **P7 is In progress**; this slice deliberately ships the account ledger and APIs, **not an account wealth screen**. The account UI/history/trends/forms integration is next. P8 is not authorized.

## Delivered scope

- Manual INR assets and positive liabilities, with atomic item + initial valuation creation. Net worth subtracts liabilities once, independently of transactions, Recorded balance, budgets and income/expense spending.
- Asset groups: cash/bank, investment, property and other asset. Liability groups: credit card, home/personal/vehicle loan and other liability. Kind/group/currency are immutable; no hidden reclassification/sign flip.
- Non-negative exact decimal INR input, zero permitted, maximum **₹99,99,99,99,999.99** (9,999,999,999,999 paise) per valuation. No commas, exponent notation or floating-point rounding. Maximum 100 retained items and 50,000 observation revisions per owner; reaching capacity fails explicitly without trimming history.
- Append-only valuation revisions. One logical observation ID belongs to exactly one owner/item/date; a correction appends the next revision, retaining previous values. Latest eligible date/latest revision wins, never sum every observation or use insertion order.
- Metadata rename/archive uses item revision checks; archive hides from the default list but **not** totals/history. As-of reads before an item's first valuation report unknown/incomplete, not a fabricated zero. Carry-forward shows the valuation date and age; stale means **strictly more than 35** calendar days relative to the requested as-of date.
- Explicit closure atomically appends zero and records a stable close-operation ID/date. The closing date must not precede the latest valuation and cannot be future. An existing same-day logical observation is reused with its expected revision; an absent date receives the supplied new logical ID. Corrections before closure remain allowed; no later valuation, nonzero closing correction, reopen or item/history hard-delete workflow.
- Completed-month trends (1–24 months) compute the same full-owner as-of totals at calendar month ends, including leap-day boundaries, archived balances, unknown values and closing zeroes.

All account date boundaries use the server's **Asia/Kolkata** date. Wealth format **1 is independent of account taxonomy format 1/2**; wealth requires initialized account configuration but does not force subcategory opt-in. No starter balances, import of demo data, offline queue, client storage, automatic merge/retry, bank feed, market pricing, transfers or automatic reconciliation is introduced.

## HTTP contracts

All routes use confirmed-account Auth validation, same-origin mutation checks and private/no-store responses outside public PWA caching. Mutation bodies are bounded to 64 KiB, strict about unknown/owner fields and require numeric `contractVersion: 1`. Wrong/missing version is 409/UPGRADE_REQUIRED; validation 400, oversized body 413, unsupported media 415, no session 401, wrong origin 403, missing/cross-owner ID 404, stale/duplicate ID 409. Inconsistent/unavailable read output fails closed with 503 rather than replacing data or fabricating zero.

| Route                                             | Contract                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/finance/wealth`                         | Optional `asOf=YYYY-MM-DD` (default server Kolkata today), `limit=1..100` (default 25), `after=<item UUID>`, `includeArchived=true                                                                                                                                                          | false`(default false). Returns`contractVersion`, `asOf`, full-owner `totals`, paginated `items`and`nextCursor`. |
| `POST /api/finance/wealth/items`                  | `{contractVersion:1,id,initialObservationId,initialRevisionId,kind,group,name,balance,valuationDate,note}`; decimal INR `balance`; name 1–80, note ≤240 characters. Atomic creation; 201 acknowledgement with saved IDs.                                                                    |
| `PATCH /api/finance/wealth/items/:id`             | `{contractVersion:1,revision,name,archived}`; metadata only. Balance/classification/lifecycle fields rejected.                                                                                                                                                                              |
| `POST /api/finance/wealth/items/:id/observations` | `{contractVersion:1,id,observationId,itemRevision,expectedObservationRevision,valuationDate,balance,note}`. `id` is the new immutable revision UUID. Expected observation revision is 0 only for a new item/date; corrections must reuse that date's saved logical ID. 201 acknowledgement. |
| `GET /api/finance/wealth/items/:id/observations`  | Optional `limit=1..100`, `before=YYYY-MM-DD:revision`. Newest-date/newest-revision first. Returns item revision/closure metadata, total dates/revisions, bounded revision rows with `currentRevision`, and `nextCursor`.                                                                    |
| `POST /api/finance/wealth/items/:id/close`        | `{contractVersion:1,id,observationId,observationRevisionId,revision,closedOn,expectedObservationRevision}`; `id` is the stable close-operation UUID. Zero valuation and closure commit together.                                                                                            |
| `GET /api/finance/wealth/trends`                  | Optional `endMonth=YYYY-MM` (default last completed Kolkata month) and `count=1..24` (default 12); returns oldest-to-newest month-end `points` with dates and full-owner totals. At the minimum supported year, the range is clipped rather than inventing pre-1900 dates.                  |

Unknown/duplicate query parameters and malformed/beyond-bound cursors are rejected. Item pages sort immutable UUIDs ascending; history pages use `(valuationDate, revision)` descending keysets. These are **live keyset reads, not a retained multi-request snapshot token**: a later valuation can change an item revision/totals between page requests. Clients should restart/review when revisiting changed data, not treat all separately fetched pages as one immutable audit export. Aggregates always cover the full owner, independent of cursor/limit/archive-list filtering.

`totals` includes positive assets/liabilities, signed net worth, archived asset/liability amounts, item/known/stale counts and `incomplete`. Empty accounts return zero counts and an empty list; before first known values, incomplete flags distinguish unknown from actual zero. Individual item rows include current metadata, nullable selected valuation/logical/revision IDs, valuation date, age and stale flag. HTTP paise values are validated safe integers; raw SQL bigint JSON strings are converted only after range/safety checks.

### Conflict and uncertain-response protocol for the forthcoming UI

Capture item revision and the selected date's logical observation ID/revision when opening a draft; do not silently rebase onto a fresh fetch. Stable item/observation/revision/close IDs make duplicates reject rather than create extra history. **An acknowledgement is not response replay or automatic idempotent retry.** After an interrupted response, read saved history (following bounded cursors as needed), match submitted IDs and closure metadata, and review before retrying or generating a new operation. Revision increments are monotonic, not guaranteed to be exactly one (closure changes both valuation and lifecycle).

No account forms are shipped here, so account draft retention, explicit UI confirmation, Back/focus/error handling, offline UI and account wealth responsive/accessibility acceptance **remain pending**. Existing demo wealth screens are not cloud screens and are not imported into these contracts/routes.

## Canonical SQL and privilege boundary

Only [supabase/schema.sql](../supabase/schema.sql) is maintained. New step 4 adds `finance_wealth_items`, `finance_wealth_observations`, owner-first indexes, forced owner RLS, composite owner/item references, immutable identities/classification, server revisions/timestamps, append-only/date/logical-identity guards, deferred initial-valuation/closing-zero integrity and retained-capacity checks. Steps 1–3 are byte-identical and their known payload hashes are asserted in schema tests.

`finance_write_wealth` locks owner configuration before the owned item, validates operation-specific fields/version/revisions, and commits creation/correction/closure atomically. Read/aggregate/history/trend RPCs are security-invoker with empty search paths and no public/anonymous execution. No service role or security-definer owner bypass is used. Ordinary authenticated owners receive item SELECT/INSERT/UPDATE and observation SELECT/INSERT, **not DELETE or observation UPDATE**. Item creation without an initial value and closure without a final zero fail deferred integrity checks.

As with [account budgets](P7-BUDGETS.md), invoker writes require owner table grants. Database RLS/integrity/history/lifecycle guards apply to direct DML, but explicit **expected item revision and UX confirmation are the supported RPC/client protocol**, not an unbypassable consent mechanism for an owner issuing arbitrary direct table SQL. Supported clients must use the API/RPC. Direct-DML lock ordering/exposure and actual concurrent-connection/PostgREST review remain production gates. Nothing in a local test double certifies arbitrary direct-client safety.

## Verification

- Production build, typecheck, formatting, canonical schema/release verification and unchanged performance gates pass.
- **510 distinct automated checks:** 459 default + 39 production HTTP/browser fixture + 12 release fixtures. New wealth coverage is **30 database/WASM + 7 policy + 8 HTTP tests** (45 checks); development reruns are not counted twice.
- SQL coverage: fresh install; revision-3 upgrade preserving configuration/budgets/allocations; replay; failed appended-step rollback/ledger preservation; immutable prior payload checks; owner/anonymous isolation, missing/cross-owner references and invoker metadata; invalid date/money/shape/classification/identity; append-only/no-delete grants; item/observation/duplicate conflicts; archive/unknown/35-day boundaries; same/absent-date close and rollback; pre-close corrections; pagination-independent totals, maximum amounts, history keysets and month-end/as-of reconciliation.
- Retained-capacity checks include 100 item RPC creates and a **synthetic administrator-seeded 50,000-revision fixture** with user triggers temporarily disabled during fixture loading, then re-enabled for bounded reads/append rejection. That is not a benchmark or certification of 50,000 sequential writes/concurrent sessions.
- HTTP tests exercise real built Next routes against a local gateway double: Auth/origin/version/media/byte/body/query guards, exact paise/IDs, duplicate/conflict/status/no-store, metadata/archive, close, cross-owner/missing IDs, cursor history and trend/summary reconciliation. PGlite is PostgreSQL/WASM, **not actual Supabase Auth/PostgREST**.
- No new UI or wealth screenshots/accessibility certification is claimed. Existing transaction/taxonomy/budget/demo-wealth UI regressions still pass.
- Three-run synthetic mobile lab median: performance **100**, LCP **927.7647ms**, TBT **45ms**, CLS **0**. Login gzip JS **234583B**, dashboard **284707B** (2013B headroom), CSS **20347B**, unchanged budgets. No field/physical-device claim. Worker `6b28ffca51ae4d47`: 51 public assets + 5 anonymous routes; account/API traffic excluded.

Evidence: `reports/p7-wealth-api-verification.json`, `/home/user/raas-p7w-{build-final,regression-final,http-final,release,performance,format-final}.log`, current Lighthouse/performance JSON. Full suites ran sequentially rather than overlapping two memory-heavy runners.

Docker/psql/full local Supabase and a configured hosted project are not available here. Types were extended by hand, **not generated against a real stack**. Actual Auth/PostgREST, multi-connection serialization/concurrency, advisors/grant/security review, backup/restore and device/screen-reader checks remain pending. No connection, deployment, hosted SQL, remote release/tag or P8 work occurred.

## Apply and recover safely

Review/back up the intended project, then apply the entire latest canonical file as administrator; verify **1.3.0 / revision 4**. Old canonical projects apply missing steps only; unversioned projects still need separately reviewed adoption. Installing SQL does not configure Auth, connect the app, initialize balances or upgrade taxonomy.

Do not edit applied payloads, forge ledger records, run archived SQL, drop append-only history to repair a conflict or downgrade after new writes. A failing installer/write rolls back atomically; after committed writes use a reviewed forward fix and appropriate database backup/recovery. There is no automated wealth import/export/restore, budget rewrite, item deletion or reopen path in this delivery.
