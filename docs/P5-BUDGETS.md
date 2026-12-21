# Category budgets and monthly copying — demo contract

> **Current UI (v0.16.1):** Configuration contains Payment methods and Categories (including optional-subcategory management/reviewed compatibility upgrade). Appearance, App & data and About are on **Settings**. Browser-local recovery/sample reset are demo-only under **Settings → App & data**; no automatic migration or account backup is implied. See the [current requirements](specs/006-settings-configuration-split/spec.md).

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

The browser-local budget extension uses the stable expense-parent identities from P4. Actual phase status/evidence lives only in `docs/IMPLEMENTATION-TRACKER.md`. Account APIs, owner/RLS behavior and the canonical SQL file are unchanged; account integration remains P7.

## Enable explicitly

1. Enable optional expense subcategories in **Configuration** first. Children may stay empty; only stable parent identities are required.
2. Open **Budgets → Preview category budget upgrade**. Finish unsaved forms, close old tabs and export recovery copies privately from Configuration.
3. Review the count/acknowledgement and choose **Enable category budgets**. Cancel does not write. Existing caps, record IDs/revisions/timestamps and month identities are preserved; allocations start empty.

Clients that keep the retained format still have overall caps. Upgrading is not an automatic consequence of installing a new app version. An open legacy draft in another new-client tab remains visible, but its writer becomes disabled; leaving the form switches to the supported v2 view without silently submitting that draft.

## Plan and spending rules

- One positive cap per month, with zero or more **expense-parent** allocations. Cap: ₹0.01–₹9,99,99,999.99. Each allocation allows ₹0–₹9,99,99,999.99, at most 100 unique parents, with total allocation ≤ cap.
- **Unallocated = cap − allocations**. It is not remaining-to-spend. **Remaining = cap/allocation − actual expense spending**, including negative overspending. Removing an allocation means **Not budgeted**, not a zero allocation. A missing month stays **No budget set**.
- Category spending includes all children and No subcategory once, across every transaction in the month, independent of Activity filters/pagination. Income and manual wealth balances do not contribute. Null/unmatched identities remain in a visible **Unmapped** total and in overall expense spending; no retroactive identity is guessed.
- Status text: below 80% Within budget, 80% to <100% Nearing limit, exactly 100% Fully used, above 100% Over budget. Zero allocation/zero spending is Zero allocated; positive spending against zero is Over budget. No percentage is divided by zero. Warnings never block a valid transaction.
- Names in current reports follow stable parent identity; allocations retain their recorded category label. Rename never rewrites the stored snapshot. Archived categories remain visible where allocated/spent; their saved same-month allocation can be retained/edited. New allocations require active parents.
- A parent referenced by **any retained monthly allocation**, even a zero allocation, cannot be hard-deleted. Archive instead. Deleting a budget removes its cap and allocations together, never transactions, and releases references belonging only to that deleted plan.
- Save cap/all rows explicitly and atomically. A past-month save/copy/delete needs acknowledgement against the current Asia/Kolkata month at write time; editing cap/rows clears it. Month identity is immutable. There is no rollover, annual plan, subcategory budget, refund netting or automatic income-based limit.

## Copy previous month

The action is available only if the immediately preceding calendar month has a saved plan. January uses December of the prior year; January 1900 has no earlier supported month.

A dedicated preview shows the source and destination, cap, active category allocations and resulting Unallocated amount. It copies **limits only**, not spending, transactions or the source budget's ID. The source is not changed. Renamed active categories use their current label in the new plan.

Archived source rows are explicitly listed as excluded, with their recorded labels and amounts; the user must acknowledge every exclusion. Their amounts become Unallocated. No archived choice is silently restored. Copying to an existing target requires a separate replacement acknowledgement for its entire cap/allocation plan. Past-target acknowledgement still applies. Cancel writes nothing.

Confirm checks the original source/target record revisions, entire budget-store revision and workspace revision inside the shared Web Lock. Source/target/configuration/spending changes invalidate the preview rather than copying a hidden newer plan or overwriting a competing edit. Form inputs/previews survive failures; reload does not silently replace a draft. The separate **Replace draft with saved version** control is explicit.

## Versioned storage, migration and old clients

- Retained source: `raas_paisa_demo_budgets_v1`, left byte-identical by migration/new-format writes.
- Active target: `raas_paisa_demo_budgets_v2`, a strict checksum-verified envelope with schemaVersion 2, revision, migration ID, timestamp and budgets with allocations.
- Initial recovery candidate: `raas_paisa_demo_budgets_v2_initial`.
- The existing manifest switches to revision 2 / activeBudgetFormat 2 and adds exact source byte fingerprint plus initial-candidate checksum/migration ID. Workspace format stays 2. This manifest is the migration commit point; multiple localStorage keys are **not** claimed to commit atomically.
- Under `raas_paisa_demo_finance_write`, validate the source/configuration snapshot, build/validate a candidate in memory, write/read back both candidate copies, recheck source/manifest/workspace, then commit the pointer. Exact matching interrupted candidates can be explicitly resumed; differing/corrupt candidates are preserved for reviewed recovery, not overwritten automatically.
- Each later cap/allocation/copy/delete replaces the **single v2 budget envelope key** atomically after fresh revision/reference checks under the same lock used by taxonomy/transactions/wealth. Budget edits never write the workspace or wealth key. Category deletion rereads retained budget references under that shared lock.
- Secure Web Locks support is required for editing. Capacity/serialized-command (64 KiB) and browser quota failures never trim plans or partially commit a cap without its rows.
- Older P4 clients reject this newer manifest, rather than treating allocations as absent. The new legacy budget writer also refuses v1 writes after activation. Already-deployed code cannot be forced to obey a new lock/manifest: changed retained v1 budget bytes trigger a visible **data fork**, block new writes across finance modules and preserve both branches. The earlier workspace/transaction/configuration fork checks remain in force.

**Do not delete/revert the manifest or reactivate stale v1 after v2 writes.** Recovery requires reviewed reconciliation/conversion with both raw branches, not a one-click stale-snapshot rollback. Configuration's recovery-copy download includes the manifest, initial/active budget-v2 keys, legacy budgets, workspace/configuration/transactions and wealth. The file is plain-text financial data; store it privately outside this browser. It is not a tested automatic restore/import workflow, encryption or an eviction-proof backup before export. Normal transaction CSV remains unchanged and does not export budget allocations.

No hosted database, account API, deployment, remote tag or cloud sync is implied. `tests/category-budget-policy.spec.ts` and `tests/category-budgets.spec.ts` cover A01–A05 alongside the existing regression suites.
