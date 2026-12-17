# P1 — contracts, UX and migration/acceptance design

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

**Design baseline: 7 December 2026. Scope: P1 only. No future finance feature, API or SQL below is implemented by this document.**

This document records the P1 contract baseline for [FEATURE-ROADMAP.md](FEATURE-ROADMAP.md). Actual progress remains exclusively in [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md). [P1-UX.html](../P1-UX.html) contains illustrative responsive screen studies, not a working financial application.

## 1. User decisions — confirmed

| Decision              | Confirmed rule                                                                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation            | Keep **Home / Activity / Insights / Settings** on mobile. Add Budgets and Net worth to the drawer/sidebar and as Home shortcuts when each feature exists. Do not add a fifth tab or replace Insights. |
| Starter subcategories | Begin empty. Existing user categories are not populated or renamed automatically. Templates are deferred.                                                                                             |
| Past budgets          | Permit explicit correction with confirmation, revision conflict checks and updated timestamp. Full budget audit history is deferred.                                                                  |
| Valuations            | Stale when the last valuation is **more than 35 calendar days** old. Reject future valuation dates. Close only with an explicit dated zero balance; retain history.                                   |
| Prior scope           | Two expense levels, optional subcategory; monthly overall/category budgets without rollover; manually valued assets and liabilities, INR only.                                                        |

The remaining refund, reimbursement, annual/rollover budget, subcategory-budget, bank-feed, investment-price, joint-ownership and tax features stay excluded. Product choices are settled; baseline acceptance and subsequent implementation evidence are recorded in the tracker.

## 2. Source review and invariants

Reviewed `lib/data.ts`, `lib/configuration.ts`, `lib/backend/schema.ts`, `lib/backend/http.ts`, the shared transaction editor and canonical `supabase/schema.sql`.

- Existing demo transactions are a raw array in `raas_paisa_demo_transactions_v1`; IDs include seed strings, not only UUIDs. Do not silently regenerate IDs.
- Configuration uses stable string IDs, active flags and retained names. Current validators are strict at every object level; SQL also checks exact object-key counts. Adding child JSON without coordinated validators is not compatible.
- Current finance API mutations are same-origin, bounded, no-store, verified-user requests with explicit revision predicates. Preserve these boundaries.
- Account SQL is version 1.0.0/revision 1, owner-RLS protected and unconnected in this workspace. P1 does not alter the file, apply SQL or regenerate types against a fictitious database.
- Amounts remain integer paise; displayed money uses Indian formatting. Calendar dates and today/month calculations use Asia/Kolkata, not the browser's UTC date.
- Explicit save/cancel, confirmed deletion, input retention on failed writes and demo/account separation remain mandatory.

## 3. Reachable screens and UX contracts

### Navigation and history

Home gets real **Budgets** and **Net worth** shortcuts only after their respective demo phases ship. Drawer/sidebar receives labelled entries. Settings retains infrequent category configuration. Insights remains reachable through its current tab.

Proposed in-session locations on the existing demo `/dashboard` shell:

- `#budgets/2026-12` — selected month overview.
- `#budgets/2026-12/edit` — full-page budget form.
- `#net-worth` — current totals and items.
- `#net-worth/items/new` and `#net-worth/items/<id>/balance` — full-page item/balance forms.
- `#net-worth/history` — P6 history view.

Use hash-based demo navigation so the existing anonymous cached shell can load offline; do not introduce query-bearing/new-path offline dependencies silently. Online account navigation may reuse the same hash conventions on `/account`, which remains network-only. Decode/validate fragment IDs; never treat them as authorization. Reuse the existing transaction editor’s history marker, busy-save guard and focus restoration pattern; coordinate a single route owner so nested screens cannot pop each other’s history. Browser Back, Back and Cancel return without saving. A refreshed unsaved form does not claim draft recovery.

### Screen requirements

| Screen                  | Primary content/actions                                                       | Empty/error behavior                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| P2 budget overview      | Month selector, overall cap/spent/remaining, text warning, Edit/Delete        | No budget set is distinct from zero; show Create. A failed aggregate is an error, not zero spending.                        |
| P2 budget edit          | Month, INR cap, Save/Cancel; no allocations yet                               | Reject duplicate month/invalid amount. A past-month edit or deletion requires explicit confirmation after reviewing values. |
| P3 net worth            | Current assets/debts/net worth, last valuation dates, Add item/Update balance | No items is an empty state, not proof of zero real wealth. Mark stale/incomplete data.                                      |
| P3 balance form         | Item/name/kind/group, INR balance, valuation date, optional note              | Future date rejected. Zero allowed. Name/kind changes and closing must never silently reverse balances.                     |
| P4 category setup/entry | Parent list with empty/manual child lists; optional searchable Subcategory    | No subcategory explicitly available; parent/type change clears an incompatible child.                                       |
| P5 allocation editor    | Overall cap, category amounts, Unallocated, copy-month preview                | Sum cannot exceed cap; category with no allocation reads Not budgeted. Copy requires confirmation before overwriting.       |
| P6 valuation history    | Observations/corrections, month-end trend and as-of details                   | Pre-first valuation is unknown; carried-forward values show age. No fabricated zeros.                                       |

Forms use one H1, real labels, connected validation, visible saving/error states and a reachable safe Cancel action. Full pages, not transaction-style modal overlays. Focus the first invalid field on failure; return focus to the originating action on exit. Warnings use text/icons, not color alone. At phone widths, controls stack as needed and tables have card/list alternatives; no squeezed five-tab bar. Lazy-load each feature screen instead of expanding the nearly-full dashboard bundle.

## 4. Shared value and identity contracts

These are future implementation constants, not newly enabled runtime limits:

| Field             | Design contract                                                                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New record IDs    | UUID generated once per create attempt; preserve it across retries. Preserve all valid existing demo IDs. Account record IDs stay UUID.                                                                    |
| Category IDs      | Existing configuration IDs, nonempty strings up to 100 characters. No rename/reorder regeneration. Invalid legacy IDs require explicit recovery, not truncation.                                           |
| Names             | Trimmed, nonempty, maximum 50 characters, no control characters. Item display names may use up to 80. Keep existing name-normalization behavior and test Unicode edge cases.                               |
| Money write input | Decimal INR string, no grouping separators/sign/exponent, at most two fractional digits; parse exactly into paise, never floating-point multiplication/rounding.                                           |
| Budget cap        | 1–9,999,999,999 paise. Optional category allocation: 0 through that cap.                                                                                                                                   |
| Wealth balance    | 0–9,999,999,999,999 paise per item; maximum 100 retained items per owner, including archived/closed. Combined totals remain inside the JavaScript safe-integer range; check rather than assume aggregates. |
| Dates/months      | Real dates 1900-01-01 through 2100-12-31; `YYYY-MM` identifies a calendar month and SQL stores its first day. Valuations additionally cannot exceed today's Asia/Kolkata date.                             |
| Notes             | At most 240 characters; escaped on render and never interpreted as markup.                                                                                                                                 |
| Revisions         | Positive integer up to 2,147,483,646. Creation expects absence; an update/delete supplies the exact existing revision. Timestamp is informational, not a concurrency token.                                |
| List API          | Page size 1–100, allowlisted sort/direction and bounded filters; aggregates cover all matching records, not only the displayed page.                                                                       |

New APIs serialize read amounts as safe integer paise numbers. SQL/RPC bigint text is range-checked before conversion. The 64 KiB UTF-8 request limit also applies to full-configuration replacement: count limits are ceilings, not a guarantee every maximal combination fits. Validate the serialized payload before enabling Save, retain unsaved input and return a clear size error; never trim aliases/children silently. Increasing body limits or introducing granular taxonomy writes needs a later explicit contract review.

If a full-month transaction sum exceeds the safe display range, return an explicit aggregate error; retain the underlying records and never clamp, round or show zero. Item observation/correction history is paginated, not downloaded unboundedly into the account overview.

## 5. Demo data envelopes and concurrency

### Module formats

Every new envelope has `schemaVersion`, monotonically increasing `revision`, `updatedAt` and its bounded, validated payload. Each record also has its own revision where edited independently. The migration manifest additionally records the target envelope SHA-256 and source byte fingerprints; these detect accidental mismatch, not tamper-proof authenticity. Configuration within workspace v2 has an explicit contractVersion 2. An absent manifest may use only the specified legacy/v1 keys, never guess that an orphan v2 candidate is active.

| Phase             | Canonical demo key and payload                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P2                | `raas_paisa_demo_budgets_v1`: `budgets[]` containing `{ id, month, limitPaise, revision, updatedAt }`; no allocations field written by P2. One record per month.                                                   |
| P3/P6             | `raas_paisa_demo_wealth_v1`: `items[]` plus `observations[]`. History-ready from P3; P6 adds views, not an invented reconstructed past.                                                                            |
| P4                | `raas_paisa_demo_workspace_v2`: `{ configuration, transactions }` in **one envelope**, so taxonomy and transaction compatibility cannot be half-committed across separate keys.                                    |
| P5                | `raas_paisa_demo_budgets_v2`: budget records add `allocations[]` with `{ categoryId, categoryLabel, limitPaise }`. Preserve v1 rather than letting older P2 code erase new allocations.                            |
| Migration control | `raas_paisa_demo_data_manifest_v1`: `{ schemaVersion: 1, revision, activeWorkspaceFormat, activeBudgetFormat, legacyFingerprints, updatedAt }`. The absent manifest means legacy formats until explicit migration. |

Income/category/payment current keys, auth/session and appearance preferences are not renamed by P2/P3. P4 is a deliberate data-format migration; it does not overwrite the old transaction/configuration keys.

### Participating writers

Use one Web Locks name, `raas_paisa_demo_finance_write`, for new demo module writes and migrations. Inside that lock reread current data, validate the expected revision/reference constraints, prepare the next envelope and commit with one `localStorage.setItem`. Storage events trigger rereads, not locks. `localStorage` alone has no compare-and-swap transaction; a revision check outside a lock is insufficient.

If the needed locking/storage capability is unavailable, keep the new modules read-only with a clear compatibility/recovery message. Do not pretend a weaker in-memory lock coordinates tabs. Existing pre-phase transaction behavior is not altered in P1/P2/P3 merely by documenting this policy.

### Local migration protocol

1. Ask users to finish forms/close old tabs; acquire the shared lock. Validate legacy data and capture exact byte fingerprints. Invalid data fails closed—never replace it with sample defaults.
2. Build a new-format candidate entirely in memory, preserving amounts, labels, dates, IDs and transaction count. Backfill category identity only for exactly one matching current/historical alias; unmatched records keep null identity and stay visible.
3. Write the new target envelope, read it back and validate its checksum/shape. Keep legacy keys untouched.
4. Recheck legacy fingerprints, then switch the manifest pointer with one atomic key write. The manifest is the commit point. No claim is made that multiple localStorage keys change atomically.
5. A crash before the manifest commit leaves an unreferenced candidate, not a partially active workspace. On retry, verify/recover that candidate explicitly rather than overwriting it blindly. An active pointer to absent/corrupt data is an error, never a silent fallback.
6. Old deployed tabs cannot be forced to respect a new lock or manifest. They may still write retained v1 keys. New clients detect changed legacy fingerprints and warn of a data fork; preserve/export both versions for reviewed recovery, never auto-merge or silently discard those old-tab writes.
7. After new-format writes, do not roll back by reactivating a stale v1 snapshot. Recovery requires a reviewed conversion/export. Local copies are neither encryption nor a durable backup against browser eviction.

## 6. Monthly budget contract — P2 then P5

A budget record has `{ id, month, limitPaise, revision, updatedAt }`. P5 adds allocations atomically; their IDs reference stable expense parents, with a label snapshot. One owner/month is unique.

- `spentPaise` sums every expense dated in the selected month. Income and manual valuation changes never enter this sum.
- `remainingPaise = limitPaise - spentPaise`, including negative overspend.
- `unallocatedPaise = limitPaise - sum(allocation.limitPaise)`. This is not remaining-to-spend.
- Each category includes its children and No subcategory once. Unmatched legacy categories contribute to overall spending and an explicit Unmapped grouping.
- Status boundaries: below 80% → within budget; 80% through <100% → nearing limit; exactly 100% → fully used; >100% → over budget. For zero category allocation, positive spending means over; zero spending means zero allocated, with no division by zero.
- A missing budget returns `budget: null`; never synthesize a zero limit. A category not in allocations is Not budgeted, not a zero allocation.
- Past month means the month strictly precedes the current Asia/Kolkata month. Any creation or save of a past budget requires a confirmation after editing; any past-budget deletion also confirms. Cancel never writes. Show `updatedAt`; full budget revision audit is not promised.
- Month identity is immutable after creation. Changing the month uses a new budget/copy flow; do not move historical limits silently.
- Deleting a budget deletes allocations only, never transactions. A configuration category referenced by a budget cannot be hard-deleted; archive instead. Copy-month copies caps/allocations only, skips no hidden conflicts and cannot resurrect archived choices for new allocations without explicit review.

### Proposed account routes, enabled only in P7

| Operation                                | Contract                                                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/finance/budgets?month=YYYY-MM` | `{ contractVersion: 2, budget, spending: { spentPaise, categories, unmappedPaise } }`; budget is null or a Budget record. P7 includes the finalized category breakdown. |
| `POST /api/finance/budgets`              | `{ contractVersion: 2, id, month, limit, allocations, confirmPastEdit }`; allocations may be empty. No user_id accepted.                                                |
| `PATCH /api/finance/budgets/:id`         | `{ contractVersion: 2, revision, limit, allocations: [{ categoryId, limit }], confirmPastEdit }`; full replacement, no partial-row success.                             |
| `DELETE /api/finance/budgets/:id`        | `{ contractVersion: 2, revision, confirmPastEdit }`; exact owner/revision only.                                                                                         |

P2 is demo-only: no provisional cloud endpoint is shipped. P7 exposes only the finalized version-2 contract. `confirmPastEdit` defaults false and must be true for creation/change/deletion in a past month, checked against the server’s Asia/Kolkata month at mutation time. It is a UX acknowledgement, not authorization; owner checks always apply. A month rollover that now requires confirmation must retain inputs and request it explicitly.

Create returns 201, read/update 200, delete 200 with confirmation. Unknown/cross-owner records are generic 404; duplicate month, stale revision or archived reference is 409. Validation is 400, oversized body 413, unsupported media type 415, no session 401, wrong origin 403, unsupported contract 409/`UPGRADE_REQUIRED`, unavailable storage 503. Keep existing no-store/private headers and generic provider errors.

All budget/allocations writes are one database transaction through a narrowly scoped **security-invoker** operation with owner RLS; lock the owner configuration and budget in a consistent order before validating membership/sums. A read-then-write sequence of separate HTTP calls is not atomic. Full-scope aggregation is server-side, independent of pagination.

## 7. Expense taxonomy contract — P4/P7

Extend expense category entries to `{ id, name, active, previousNames, subcategories: Child[] }`, where a child is `{ id, name, active, previousNames }`. New canonical v2 entries always contain an array, even empty. Income categories/payment entries never acquire children. Legacy v1 missing children is interpreted as empty only while explicitly reading/migrating v1, not accepted as an overwrite of established v2 data.

- Max 100 parents per existing bucket; max 50 children per parent; max 1,000 children in one owner configuration; max 100 retained aliases per entry. IDs are unique throughout the configuration, including children. Child names/aliases are reserved case-insensitively within that parent; identical names under different parents are allowed.
- No automatic starters and no reparenting in the first version. New children get UUIDs, existing parent IDs remain unchanged.
- Expense transactions gain `categoryId: string | null`, `subcategoryId: string | null`, `subcategoryLabel: string | null`. Existing `category` remains the recorded parent label. Income writes must have all three expense-only fields null.
- New expenses select an active parent identity; optional child must be active under that parent. Parent change clears child. Archived original choices remain valid only for the same saved selection/context on edit.
- Legacy unmapped records keep null IDs if type/category are unchanged and no child is chosen. Editing an amount/note must not force a guessed identity. Selecting a new parent/child is an explicit reclassification.
- Retain label snapshots and aliases. A used parent/child or a parent referenced by a budget cannot be hard-deleted. Archiving a parent disables child choices without destroying child state/history.
- CSV adds Subcategory only under an explicit export contract: keep current default CSV unchanged for existing consumers and provide a labelled extended export initially. A later default/header change requires compatibility review rather than an unnoticed extra column.

### Proposed taxonomy account payloads — P7 only

- Configuration GET adds `contractVersion: 2` to the existing `{ configuration, revision, usage }` response. PATCH is `{ contractVersion: 2, configuration, revision }`, still a full replacement under a 64 KiB UTF-8 limit. Usage includes child and budget references; the database remains the deletion authority even if a displayed usage count is stale.
- Transaction POST extends the existing `{ id, type, title, amount, category, date, method, note }` with `{ contractVersion: 2, categoryId, subcategoryId, subcategoryLabel }`. PATCH uses the same full editable fields plus `revision`, with ID taken from the route. Amount is the existing decimal INR string, not a new paise write field. Preserve the existing 4 KiB transaction mutation bound; DELETE remains bounded to 1 KiB with `{ revision }` because it cannot erase taxonomy structure.
- New reads add nullable identity/snapshot fields while retaining recorded labels and existing amount behavior. `subcategoryLabel` must match the selected child's current or retained saved label; do not accept arbitrary historical labels to bypass membership checks. List filters add optional category/subcategory IDs with validated parent pairing. Existing label filters keep their original meaning; full-month breakdowns use IDs and expose null/unmapped records explicitly.
- Unsupported version writes receive 409/`UPGRADE_REQUIRED` before attempting a mutation. The client must retain input and offer reload/review, not silently strip unknown fields and retry. Payload size errors preserve input too.

### Old-client and SQL compatibility

P7 adds a `contract_version` field to `finance_configuration`, nullable identity/snapshot columns to transactions and updated constraints/guards through appended schema steps. New server mutation payloads use `contractVersion: 2` for taxonomy-capable writes. An old API body is rejected with an upgrade-required response once the account is on v2; a client version marker is compatibility metadata, **not authorization**.

Database validation must also require child-array shape for v2 rows and enforce parent/child/owner/history constraints. This prevents an older direct Data API client from erasing new child data merely by omitting fields while preserving the current revision. RLS/revision checks alone do not protect JSON field compatibility.

Deploy additive SQL/read support first, verify legacy reads, then enable server/client v2 writes. Backfill only unambiguous IDs; validate constraints after data inspection. Never edit the applied schema v1.0.0 payload, expose the private version ledger or silently adopt an unversioned old project. Existing transaction RPCs continue to report the same totals; new breakdowns are additive.

## 8. Manual net-worth contract — P3/P6/P7

### Item and observation shapes

`WealthItem = { id, kind: 'asset' | 'liability', group, name, currency: 'INR', archived, closedOn: Date | null, revision, createdAt, updatedAt }`.

Asset groups: `cash_bank`, `investment`, `property`, `other_asset`. Liability groups: `credit_card`, `home_loan`, `personal_loan`, `vehicle_loan`, `other_liability`. The kind/group cannot change after observations exist; correcting classification requires a reviewed explicit close/new-item action, never changing a sign silently.

`ObservationRevision = { id, observationId, itemId, valuationDate, amountPaise, revision, note, createdAt }`. `observationId` identifies one logical item/date; a correction appends a revision with the expected prior revision, retaining older values rather than deleting correction history. Reads select the newest revision for each item/date. Creation of an item and its initial observation is atomic. P3 stores this structure from the start; P6 exposes history/trends.

Requests are bounded to 64KiB, lists to 100 items per page, maximum 100 retained wealth items and 50,000 observation revisions per owner. Hitting capacity/quota fails explicitly; never trim history or delete old observations automatically. Future higher limits require review/load testing.

### Valuation and lifecycle rules

- All observation dates are real, on or before today in Asia/Kolkata. Reject future dates at both save boundaries; do not implement scheduling accidentally.
- Current value uses the latest observation date ≤ today and its latest revision. As-of D uses latest eligible date ≤ D. **Do not sum observations of one item.**
- Before the first observation, history is unknown/incomplete. After it, carry the latest value forward and expose the observation date. Stale means age **>35** calendar days; exactly 35 is not stale. For historical views, calculate age relative to that as-of date, not today's date.
- Total assets and liabilities are separate positive sums; net worth subtracts liabilities once. Show incomplete/stale labels alongside totals rather than implying an audited balance sheet.
- Archive hides an item from the default list, not from totals/history. A nonzero archived balance still counts and appears in an Archived balances disclosure.
- Close is a separate explicit action that atomically records zero and sets `closedOn`. Closure date is at least the latest valuation date and not future. If a same-day value exists, append its zero correction with the expected revision. Historical pre-close values remain available.
- No observations after closure; no first-version reopen/hard-delete workflow. Corrections before the closure date may append revisions; the closing zero cannot be changed to nonzero without a future explicit reopen design. Items without earlier values are not fabricated retrospectively.
- Editing balances does not create transactions, change the existing recorded-balance figure or affect budget spending. No bank feeds, market pricing, automatic transfers or account reconciliation.

### Proposed account routes, P7 only

| Operation                                         | Request/read contract                                                                                                                                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/finance/wealth?asOf=YYYY-MM-DD`         | Current/as-of item summaries plus totals, valuation dates and stale/incomplete flags; bounded pages and an aggregate query not limited to that page. Default asOf is today; future asOf rejected.      |
| `POST /api/finance/wealth/items`                  | `{ contractVersion: 1, id, initialObservationId, initialRevisionId, kind, group, name, balance, valuationDate, note }`; item and initial observation revision created atomically.                      |
| `PATCH /api/finance/wealth/items/:id`             | `{ contractVersion: 1, revision, name, archived }`; no balance/kind mutation through item metadata.                                                                                                    |
| `POST /api/finance/wealth/items/:id/observations` | `{ contractVersion: 1, id, observationId, itemRevision, expectedObservationRevision, valuationDate, balance, note }`. Expected observation revision is 0 only for a previously absent date.            |
| `GET /api/finance/wealth/items/:id/observations`  | Cursor-paginated date/revision history, newest first; allowlisted bounds.                                                                                                                              |
| `POST /api/finance/wealth/items/:id/close`        | `{ contractVersion: 1, id, observationId, observationRevisionId, revision, closedOn, expectedObservationRevision }`; `id` is a stable close-operation UUID, and zero observation plus close is atomic. |

Writes lock the owned item, enforce expected revisions and immutable identity/date membership, append observation revisions, then increment the item revision. All creates/revisions/closures carry stable IDs. A duplicate retry returns 409/current-state guidance rather than adding another valuation. After an uncertain response, reread and match the submitted IDs before declaring success or inviting a new operation; this is duplicate safety, not a promise of response replay. For an existing item/date reuse its logical observationId; a new date gets a new one. Closure creates the supplied observation/revision IDs only if that date is absent, otherwise reuses the saved logical observationId and appends the supplied new revision ID. Use the same auth/origin/no-store/status policy as budgets. All tables/aggregates are owner scoped under RLS and security-invoker operations, never service-role bypass.

## 9. Canonical schema and deployment design

Future table contracts: `public.finance_budgets`, `public.finance_budget_allocations`, `public.finance_wealth_items`, `public.finance_wealth_observations` (one row per immutable observation revision). SQL uses snake_case for the camelCase fields above. Composite owner/reference foreign keys, unique owner/month and logical-observation/revision constraints prevent cross-owner references and duplicate corrections; owner-first indexes support month/as-of queries.

P7 appends separately testable schema steps for (a) taxonomy expansion/compatibility, (b) budgets/allocations, (c) wealth observations/lifecycle. Exact schema version numbers are assigned when those steps are implemented, not promised in advance. Keep the existing single SQL file, checksums, transaction/ledger guards and administrator-only application workflow.

No destructive reset or automatic downgrade is a recovery strategy. Rehearse backup/restore, preserve original local data and prefer a forward repair after committed new-format writes. A failing SQL step rolls back its transaction; a successful data-bearing upgrade cannot be reversed by pretending the previous schema is still current. Full local/hosted tests, actual type generation, PostgREST/RLS verification and deployment approval are future gates—not replaced by P1 design or current PGlite fixtures.

## 10. Acceptance plan and design review

All test names below are **planned acceptance IDs**, not tests claimed to exist or pass today.

| IDs / phase  | Required scenarios before that phase completes                                                                                                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01–B06 / P2 | Missing vs zero budget; exact paise and 80/100 thresholds; full-month >25-record total; past confirmation/cancel; stale/quota failure retention; offline reload and month/date boundaries.                                                               |
| W01–W06 / P3 | Positive debt subtraction; zero and negative net worth; atomic initial item/balance; append-only same-date correction; future-date/35-day boundaries; offline/quota/race failure with no spending side effects.                                          |
| T01–T06 / P4 | Empty optional children and Income clearing; valid parent/child pairs; aliases/archive/restore; legacy IDs/ambiguous mapping; extended-export compatibility; interrupted migration and old-tab fork detection.                                           |
| A01–A05 / P5 | Allocation sum/unallocated/not-budgeted/zero cases; children/no-child reconciliation; rename/archive/unmapped totals; copy preview/cancel/conflict; cap/allocations atomicity and no transaction deletion.                                               |
| H01–H05 / P6 | Latest-date/latest-revision selection; unknown pre-first history; carried-forward stale as-of values; explicit zero closure and archived totals; corrections/future rejection with trend reconciliation.                                                 |
| C01–C07 / P7 | Fresh/upgrade/replay SQL; rollback and bad old-client payloads; two-owner/anonymous isolation; invalid references and bounded bodies; revision/idempotency conflicts; no-store/PWA/demo separation; actual-stack/types verification or explicit blocker. |
| X01–X05 / P8 | Cross-feature totals; keyboard/screen-reader labels and focus; 320/390/768/1440 light/dark; unchanged performance budgets/lazy screen loading; actual device/hosted/security/restore gates with real evidence.                                           |

### P1 design review outcome

- Product questions resolved directly with the user; no starter template, mobile-tab replacement, future-valued assets or hidden past-budget lock is assumed.
- Contracts distinguish current production code from proposed phase work. Interim demo shapes do not become accidental public APIs.
- Reviewed migration failure modes: strict old validators, seed IDs, no localStorage multi-key atomicity, uncooperative legacy tabs, stale snapshots, old API/direct-client overwrites and ambiguous label matching.
- Reviewed computations: complete-month spending, zero-allocation handling, exact safe aggregates, latest observation revisions, stale boundaries and explicit zero closure. No valuation is treated as income/expense.
- The illustrative UX is checked at 320/390/768/1440 widths in light/dark separately from the live app; see `reports/p1-design-verification.json` for actual results. This is an automated illustrative review, not user approval or implementation acceptance. At the P1 handoff all finance acceptance IDs were pending; see the tracker for later implementation evidence.

**Review disposition:** after the v0.3.2 handoff, the user instructed continuation to the next phase, accepting the baseline and authorizing P2 only. See the tracker for actual implementation evidence. This design never authorizes hosted operations or automatic continuation beyond the requested phase.
