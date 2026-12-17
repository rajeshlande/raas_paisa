# raas paisa — expense taxonomy, budgets and net worth

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

**Status: planning only; none of the three features below is implemented by this document.**

## Confirmed decisions

| Area              | Approved direction                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Expense taxonomy  | Exactly two levels: Category → optional Subcategory. Existing expenses remain valid without a subcategory.                         |
| Budget management | Calendar-month overall spending cap plus optional category limits. No rollover in the first version.                               |
| Net worth         | Manually maintained asset and liability balances with dated history. No bank connection or transaction-derived balances initially. |

Keep INR, Indian number formatting, integer paise, Asia/Kolkata calendar dates, explicit saves and confirmed destructive actions. Demo data remains device-local and separate from online account data. Plan both demo and integration-ready account behavior; neither implies a live backend has been configured.

## Delivery strategy — low to high complexity

This sequence **supersedes the earlier feature-by-feature build order**. Deliver small, independently verifiable slices first; defer historical taxonomy migration and cross-feature/account integration until their prerequisites are proven. Complexity is relative implementation and data-risk, not an elapsed-time estimate. Security, accessibility, rollback and data-retention checks are required in every phase, not postponed until the end.

**Progress source of truth:** [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md). Keep statuses, actual dates, completion versions, evidence and blockers there; this roadmap owns scope and acceptance criteria. Ready means dependencies are satisfied, **not permission to start implementing**. This request updates planning/tracking only.

| Phase | Delivery slice                                                 | Complexity                | Prerequisites             | Intended boundary                                                         |
| ----- | -------------------------------------------------------------- | ------------------------- | ------------------------- | ------------------------------------------------------------------------- |
| P0    | Rephase roadmap and establish progress tracking                | Low                       | Confirmed scope choices   | Planning only, completed by this request                                  |
| P1    | Finalize contracts, UX and migration/acceptance design         | Low → medium              | P0                        | Reviewed design; no production data changes                               |
| P2    | Monthly overall budget MVP                                     | Medium                    | P1                        | Offline demo; no category allocations yet                                 |
| P3    | Manual current net-worth balances                              | Medium                    | P1; scheduled after P2    | Offline demo; dated observations from the start, no trend UI yet          |
| P4    | Optional expense subcategories and legacy compatibility        | Medium → high             | P1; scheduled after P3    | Offline demo taxonomy, entry and reporting slice                          |
| P5    | Category-level monthly budget allocations                      | High                      | P2 + P4                   | Offline demo integration with stable category identity                    |
| P6    | Net-worth history and month-end trends                         | High                      | P3                        | Offline demo historical valuation correctness                             |
| P7    | Account backend, canonical schema upgrades and owner isolation | Very high                 | P2–P6 contracts and demos | Integration-ready online account support; no implied live project changes |
| P8    | Cross-feature acceptance and release readiness                 | Very high / cross-cutting | P2–P7                     | Integrated local verification; hosted/device gates explicitly tracked     |

The default execution order is P1 → P2 → P3 → P4 → P5 → P6 → P7 → P8. Some technical dependencies permit parallel work, but do not silently reorder or batch the whole roadmap. Do not start the next phase without the user's implementation instruction. A small overall budget and current manual balances can be verified without first risking transaction-history migration. Category allocations wait until stable taxonomy identity is ready; trend charts wait until dated balance observations exist.

### P1 — contracts and UX before writes

- Resolve the open design decisions listed at the end of this document: navigation, starter subcategories, past-budget edits, staleness/future-date and closure rules.
- Finalize field names, IDs, limits, local storage envelopes, API contracts, ownership/revision rules and the exact meaning of legacy/unmapped records.
- Design additive schema steps and local migration/recovery; inspect the current strict configuration validators and incompatible older-client write risks now, not in P7.
- Specify the demo/account boundaries and acceptance tests for every slice. Review reachable screens and forms at phone/desktop sizes; do not ship placeholder finance logic as a working feature.
- **Exit:** reviewed design decisions and test/migration plan recorded, with no outstanding data-contract ambiguity that would force a later rewrite. Unresolved user choices are explicit blockers, not silently assumed approvals.

### P2 — one monthly limit, no allocation complexity

- Add explicit create/edit/delete of a monthly overall cap in the offline demo, with revision-safe storage and a new versioned local key.
- Show full-month expense spending, remaining/over amount, No budget set and 80%/100% textual warnings. Never block a valid transaction because it exceeds budget.
- Support month selection; keep income out of spending. Budget edits/deletion never change transaction records.
- No category/subcategory limits, rollover, copy-month or annual budgets in this slice.
- **Exit:** tests cover full-month totals beyond one page, date boundaries, overspending, storage failures and offline persistence. Label it overall-budget demo support; do not claim completed category budgets or cloud support.

### P3 — manual current balances, history-ready storage

- Add asset/liability items and explicit dated balance entry/update in the offline demo. Show current assets, debts, net worth and last-updated dates.
- Store dated observations from the first write, even though this slice exposes only current totals and basic correction flows. Do not repeatedly overwrite one balance and then claim historical charts can be recovered later.
- Debt inputs remain positive amounts owed; zero balances and negative net worth are valid. Valuations never create transactions or alter budget spending.
- No trend chart, historical date explorer, market feeds or transaction-derived balances yet.
- **Exit:** current-total, exact arithmetic, same-date correction, owner-independent demo storage, failed-save and offline tests pass. History-ready storage is validated, not presented as a shipped historical UI.

### P4 — categories/subcategories with compatibility guarantees

- Complete Workstream A below: configuration child management, optional searchable transaction selection, stable identity/snapshots, recorded-label rules and No subcategory reporting.
- Migrate the demo format only after migration/rollback tests prove existing entries stay unchanged and ambiguous mappings remain visible.
- Add entry details, filtering and report reconciliation; review the proposed extra CSV column as a public export-contract change before release.
- **Exit:** custom/archived/renamed lists, parent/type switching, legacy edits and offline upgrade tests pass with totals preserved. If export/API compatibility is broken, review the major-version and rollout implications instead of treating it as a routine minor update.

### P5 — category budgets and monthly conveniences

- Extend P2 with stable category allocations after P4. Validate allocation sum ≤ overall cap; distinguish Unallocated, Not budgeted and actual Remaining.
- Count all children and No subcategory exactly once; retain renamed/archived budget identities and visible legacy/unmapped spending.
- Add explicit preview/confirmation for copying prior-month limits. Never copy spending or silently overwrite an existing month.
- **Exit:** atomic cap/allocation saves and totals pass for category changes, archive/rename, large lists, zero allocation, overspend and budget deletion. The agreed first-version demo budgeting scope is now complete; rollover/subcategory budgets remain excluded.

### P6 — historical net-worth correctness

- Add observation history, explicit correction, as-of views and month-end trends to P3 using each item's latest eligible observation, not the sum of its observations.
- Distinguish unknown pre-first-valuation history, carried-forward stale values and zero; finalize item closure/archive behavior before enabling it.
- Keep future observations out of today's totals, and label incomplete/stale history honestly. No editable parallel monthly-total source is introduced.
- **Exit:** historical/future dates, first-known valuations, corrections, stale carry-forward, closure and large exact totals reconcile. Budgets and transaction summaries remain unaffected.

### P7 — online account integration and database upgrades

- Implement the contracts designed in P1 using appended versioned steps in the **same** `supabase/schema.sql`. Applied SQL payloads remain immutable; old unversioned databases still need reviewed adoption.
- Add bounded server validation, owner-scoped records/aggregates, grants/RLS and revision-checked atomic writes for taxonomy, budgets and valuations.
- Test each upgrade incrementally, not as a single unreviewed giant migration. Regenerate/review types against an actual full local stack when available; mocked tests do not certify live Auth/PostgREST.
- Reuse proven screens without importing demo data into accounts. Cloud writes remain online-only and outside the public PWA cache.
- **Exit:** canonical install/upgrade/replay/rollback, two-owner isolation, anonymous denial, invalid input, stale writes and fixture API/UI checks pass. If full-stack tools or credentials are absent, record that verification as pending; do not claim connected/deployed support.

### P8 — integrated acceptance, not deferred basic QA

- Re-run cross-feature totals, history preservation, migrations, accessibility, light/dark, keyboard, responsive and offline-demo/online-account boundaries. Required basic tests already accompany P2–P7.
- Keep current performance budgets unchanged; lazy-load new feature screens. Verify amount/date limits and aggregate safety across representative large datasets.
- Reconcile the tracker, phase evidence, shipped scope, version and changelog. Document recovery limitations and any excluded features.
- Track hosted Auth/Data API, advisor/security review, backup/restore and physical-device/browser checks separately. These require the appropriate environment/authorization and are not automatically completed by a local build.
- **Exit:** all required acceptance gates have evidence. If a required external gate is unavailable, leave the phase blocked/in review and state the exact limitation; do not mark the entire roadmap complete.

### Definition of done for each phase

1. All scoped deliverables and acceptance checks are satisfied; no critical unresolved issue or dependency is hidden.
2. Evidence names the commands/tests, result and environment. A mock/fixture result is never described as hosted verification.
3. Update that phase's tracker row and checklist, with actual completion date and app version. Use separate demo/account/hosted scopes where relevant.
4. Add only completed work to the application changelog, with an appropriate semantic-version bump. A planning task may have its own patch entry, but it must say planning—not claim the planned feature shipped.
5. Run `release:verify`, schema checks where applicable, and the relevant build/test gates before final handoff. Multiple edits within a single request share one version; an incomplete phase remains incomplete even if a completed subtask gets its own versioned update.

---

## Workstream A specification — expense categories and optional subcategories

### User experience

- Configuration → Expense categories shows parents with expandable child lists.
- Add, rename, archive and restore a subcategory within its parent. Confirm permanent deletion; allow it only when unused.
- Example: **Food & drinks → Groceries / Restaurants / Delivery**; **Transport → Fuel / Public transport / Cab**. Examples are suggestions, not automatic changes to existing user lists.
- Add/Edit transaction keeps the existing searchable Category field, then offers a searchable **Subcategory (optional)** field for expense entries only.
- Offer **No subcategory** explicitly. A parent with no active children should show a useful empty hint, not a required-field error.
- Selecting a different parent clears an incompatible subcategory. Switching to Income hides and clears expense-only subcategory selection.
- Activity filters and details can show parent and child. Category reports include a drill-down and a visible **No subcategory** bucket so older entries never disappear.

### Proposed data model

Use the existing expense category IDs as the authoritative parent identity, rather than creating a second category system beside configuration.

- Extend each expense category configuration entry with optional child entries: `{ id, name, active, previousNames }`. A missing children array in an older configuration means no children.
- Children have stable IDs; a child belongs to exactly one parent. Names are unique case-insensitively within that parent, including reserved historical aliases. The same child name may exist under different parents.
- Introduce transaction fields for stable expense category ID, optional subcategory ID and the recorded subcategory label. Keep the existing `category` text snapshot. Existing transactions may retain null IDs until safely matched.
- Keep the existing schema limits on names and add bounded child counts. Agree the exact configuration property names during technical design, before code or SQL is changed.

### History and migration rules

- Renames affect future choices, not the labels stored on old transactions.
- Archiving hides an option from new entries but keeps it available when editing the original entry with the same recorded selection.
- A used parent or child cannot be permanently deleted. Restore is reversible. Archiving a parent makes its children unavailable to new entries.
- Do not support reparenting a used child initially; create a new child instead. This avoids silently moving historical spend between budget groups.
- Existing transactions keep category, amount, date and payment method exactly as saved; subcategory defaults to absent.
- Backfill category IDs only where the saved category or a retained alias maps unambiguously. Never guess ambiguous legacy records. Keep unmatched entries visible and counted overall.
- Updating nested configuration means updating the demo/server Zod validators and SQL validation/guard functions together. Current validators are strict; simply adding JSON fields would fail or risk older-client data loss.
- Use an expand-and-validate rollout: tolerate legacy data, migrate deliberately, then enable new writes. Block incompatible old clients from overwriting child data; revision checks alone do not solve old-schema writes.

### Completion checks

- Optional subcategories work for new expenses, edits, custom categories, archived historical options and offline demo use.
- Income cannot accidentally retain expense subcategory data; category changes cannot keep a child of another parent.
- Renaming/archiving preserves prior records, totals and CSV labels. Export Category and Subcategory as separate columns; state the CSV contract change in release notes and review consumer compatibility.
- Reports reconcile: parent spending equals its child spending plus No subcategory, with no double counting.
- Server and database reject owner mismatches, invalid parent-child pairs and unbounded configuration. Add two-owner RLS, revision-conflict, migration and rollback tests.

---

## Workstream B specification — monthly budget management

### First-version scope

- One budget per owner and calendar month, e.g. **December 2026**.
- One positive overall spending limit, with zero or more category allocations. A category allocation may be zero to express “no planned spending.”
- Category allocations must not exceed the overall cap in total. Show the remaining **Unallocated** amount; users need not allocate the entire cap.
- No subcategory limits, annual budgets, envelope balances, automatic rollover or automatic income-based limits in this first version.
- A month without a budget shows **No budget set**, not a zero budget or zero remaining.

### User experience

- A top-level **Budgets** screen with a month selector, total budget/spent/remaining and clear progress indicators. Keep phone navigation bounded; choose its final placement after a mobile navigation review rather than silently adding more tabs.
- A dedicated Create/Edit monthly budget form: total cap, category allocation rows, unallocated amount and explicit Save/Cancel.
- Per-category rows show allocation, actual expense spending and remaining/over amount. Spending with no allocation is labelled **Not budgeted**, not hidden or divided by zero.
- Defaults for in-app warnings: **80% used**, **100% used**, and **Over budget**. Show text/icons as well as color; overspending stays visible, never clamped to zero.
- Warnings do not prevent recording a valid expense. No email, push or background-delivery promises in this phase.
- **Copy previous month** is an explicit action and preview; it never overwrites an existing month without confirmation. Copy limits only, not recorded spending.
- Past months remain reviewable; edits are explicit and revision-checked. Confirm deletion of a budget and explain that transactions will not be deleted.

### Calculation rules

For a selected month:

- **Spent** = sum of all eligible expense transaction amounts with a saved date in that calendar month, across the entire result set.
- **Remaining** = overall limit − spent. A negative value means overspent.
- **Category remaining** = that category's allocation − all expenses assigned to its stable category identity, including every subcategory and No subcategory.
- **Unallocated** = overall limit − sum of category allocations. Do not confuse this with remaining-to-spend.
- Income is not expense spending. Future transfers and net-worth valuation adjustments must also remain outside spending calculations.
- Keep current positive expense/income semantics unchanged. Refund netting is not silently introduced: a later refund-linking design must define how refunded spending affects a budget.
- Count legacy/unmatched expenses in the overall total and identify any unmapped category grouping. Never omit them to make a budget look healthier.
- Renamed categories retain identity. Archived categories and their historical allocations remain visible in the months where they matter.

### Proposed storage and consistency

- Owner-scoped monthly budget records, unique on `(user_id, month_start)`, with overall amount, revision and timestamps.
- Category allocation records linked to the budget and stable configuration category IDs; retain a label snapshot for historical presentation.
- Atomic, revision-checked saves for the overall cap and all allocation rows. Enforce nonnegative allocations, unique categories, the overall limit and owner membership server-side and in database guards.
- Compute account spending aggregates on the server/database over the complete month. Demo calculations use all local records, not the 25 displayed rows/cards.
- Recalculate after transaction add/edit/delete, month/date/category changes, configuration renames and budget edits. Budget setup never mutates transactions.
- Store demo budgets in a new versioned local key. Keep cloud budgets online-only with owner RLS; do not add an offline cloud-write queue.

### Completion checks

Test missing budgets, unallocated categories, zero allocations, overspending, exact 80%/100% thresholds, month boundaries/leap dates, copied months, edits/deletes, stale revisions, ambiguous legacy categories and totals larger than one transaction page. Verify that deleting a budget cannot cascade into transaction deletion. Protect against overflow using exact paise and checked aggregates.

---

## Workstream C specification — manual net-worth tracking

### First-version scope

- **Assets:** bank/cash, investments, property and other assets.
- **Liabilities:** home/personal/vehicle loans, credit-card dues and other debts.
- Users enter names and dated balances manually. The grouping examples are defaults to review, not financial advice or automatic valuations.
- **Net worth = total assets − total liabilities.** Enter debt as a positive amount owed; subtraction happens once.
- Start with INR only. No bank feeds, market prices, automatic loan amortization, multi-currency conversion or transaction-linked account reconciliation.

### User experience

- **Net worth** screen: current assets, liabilities, net worth, a dated trend and asset/liability breakdowns.
- Add an item with kind, group, name, balance, valuation date and optional note. Provide an explicit **Update balance** action for later valuations.
- Show every item's latest valuation date and a clear stale-data indication. Suggested initial stale threshold: 35 days, to review before implementation.
- Balance history is inspectable. Editing a same-day valuation is an explicit revision-checked correction, not a second amount to add to the total.
- Confirm deletions. Prefer archive over removing history; archiving alone must not make an existing balance vanish from net worth. To close an item, record an explicit dated zero/closure state according to the finalized closure rule.
- A month with incomplete or carried-forward information must say so. Do not present an unrecorded historical balance as zero.

### Proposed model and calculations

- Owner-scoped balance items with stable ID, asset/liability kind, group, name, INR currency, lifecycle metadata, revision and timestamps.
- Dated observations linked to an item: valuation date, nonnegative balance in integer paise, optional note and revision. At most one current observation per item/date, with explicit correction behavior.
- A zero balance is valid. Aggregate with exact arithmetic and safe-range checks; property/investment values need a deliberately reviewed limit rather than reusing the smaller transaction-amount limit blindly.
- As of date D, use each item's latest eligible observation on or before D. **Do not sum multiple observations of the same item.** Exclude future-dated observations from today's value.
- Before an item's first known valuation, show history as unknown/incomplete rather than carrying its first value backwards. For later months, carry forward the last known value and disclose its age.
- For the trend, derive month-end as-of values from observations. Avoid maintaining a second editable monthly-total dataset that can drift from the underlying balances.
- Updating an asset or debt valuation must not create income/expense transactions, alter budgets, or change the existing recorded-balance metric. Label these measures distinctly.

### Completion checks

Test multiple assets/debts, zero values, negative net worth, same-date corrections, historical and future observations, first-known balances, carried-forward/stale data, archival/closure and large exact sums. Verify owner isolation and that no valuation operation changes expense totals or budgets. Demo values remain local; account records remain online-only under RLS.

---

## Cross-feature delivery and schema policy

- The future **single database source remains `supabase/schema.sql`**. Append checksummed versioned steps; never rewrite applied payloads, add competing schema files or reset user data. This planning request does not change schema 1.0.0.
- Add the proposed transaction/configuration fields compatibly first. Plan upgrade tests from the current canonical schema before enabling new client writes. A project on the older unversioned archive still needs reviewed adoption SQL, not a bypassed ledger.
- Audit API input bounds, ownership, revision checks, full-scope aggregates, grants/RLS and rollback for each new data model. No privileged browser keys or authorization based on labels/user metadata.
- Preserve current storage keys and records. Version and test any local data migration; retain inputs and report storage failures rather than replacing user data with defaults.
- Keep search controls, keyboard/focus behavior, screen-reader labels, light/dark contrast, responsive layouts, PWA boundaries and explicit-save behavior.
- Test new screens/flows at 320/390/768/1440px and with large datasets. Current JS/CSS budgets stay unchanged; the dashboard bundle is close to its cap, so lazy-load feature screens rather than adding everything to the initial dashboard chunk.
- Each completed change request gets its matching version/changelog update before handoff. A recorded plan is not a shipped feature or a hosted release.

## P1 product decisions and review baseline

The user confirmed: keep Home / Activity / Insights / Settings; use drawer/sidebar and Home shortcuts for the future modules; begin subcategory lists empty; allow past-budget corrections with explicit confirmation and revision/timestamp metadata; mark valuations stale after **more than 35 calendar days**, reject future valuations and close items with an explicit dated zero while preserving history.

[P1-DESIGN.md](P1-DESIGN.md) proposes the field/storage/API, migration/recovery and phase-acceptance baseline. [P1-UX.html](../P1-UX.html) contains self-contained responsive illustrative screen studies, not working finance features. Detailed baseline review remains a tracker gate, not an inferred user approval.

Refunds, reimbursements, joint assets, investment cost basis and tax treatment remain outside the first versions; each requires a separate design if requested.

**Next gate:** review the P1 baseline and studies. No P2–P8 implementation starts automatically. Use the tracker rather than treating a roadmap document or completed planning task as evidence that a finance feature is built.
