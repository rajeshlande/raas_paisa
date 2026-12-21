# Demo taxonomy v2: compatibility and recovery

> **Current UI (v0.16.1):** Configuration contains Payment methods and Categories (including optional-subcategory management/reviewed compatibility upgrade). Appearance, App & data and About are on **Settings**. Browser-local recovery/sample reset are demo-only under **Settings → App & data**; no automatic migration or account backup is implied. See the [current requirements](specs/006-settings-configuration-split/spec.md).

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

This describes the browser-local subcategory implementation. **Account payloads, account validation and `supabase/schema.sql` remain on their existing contracts.** Account taxonomy/schema integration belongs to P7. See `docs/IMPLEMENTATION-TRACKER.md` for phase status and evidence.

## Enable deliberately

1. Export any records you need and close older raas paisa tabs; finish unsaved forms.
2. Open **Configuration → Categories → Preview subcategory upgrade**. The preview shows transaction and unmapped-expense counts. Cancel writes nothing.
3. Read the acknowledgement and choose **Enable subcategories**. There are no automatic starter children.
4. Expand an expense parent's **Subcategories** disclosure. Add, rename, archive and restore children; unused-only permanent deletion confirms separately. Parent archive makes children unavailable without altering their individual archive flags.

Income and payment-method entries cannot contain children. Expense children are optional and searchable; **No subcategory** is explicit. Switching parent clears the previous child; switching to Income clears expense-only fields. A renamed/archived original remains valid only when retaining that saved selection. Detail views and exports use recorded snapshots, not current display names.

New expenses store stable parent identity. The upgrade matches existing category text against current names/retained aliases only when exactly one parent matches. Unmatched expenses keep null identity and their labels/money/dates/IDs. Invalid configuration with ambiguous reserved aliases blocks the upgrade rather than guessing. Later adding a matching category does not silently classify an unmapped transaction: an amount/note edit keeps null identity until the user explicitly chooses a Category.

## Storage and atomicity

- Retained sources: `raas_paisa_demo_transactions_v1`, `raas_paisa_demo_configuration_v1`. Missing keys use the pre-existing seed/defaults; corrupt/unknown/normalization-needing migration sources fail closed.
- Canonical target: `raas_paisa_demo_workspace_v2`, one strict SHA-256-checked envelope containing configuration (`contractVersion: 2`) and transactions. Revisions/updated timestamps are stored on the envelope. A single replacement key write commits each subsequent taxonomy/transaction change atomically.
- Initial recovery candidate: `raas_paisa_demo_workspace_v2_initial`; retained separately from later v2 writes.
- Commit pointer: `raas_paisa_demo_data_manifest_v1`. An absent pointer still means legacy mode; an orphan v2 candidate is **never automatically activated**.
- All participating new writers/migration use `raas_paisa_demo_finance_write`. Inside that Web Lock they reread/validate expected revisions. No weak in-memory cross-tab lock or localStorage compare-and-swap is claimed. Secure Web Locks support is required for writes.
- Migration builds and validates the whole candidate in memory, fingerprints exact source bytes, writes/verifies candidate copies, rechecks fingerprints, then writes the manifest. This pointer is the upgrade commit point. Multiple keys are not claimed to be atomically written together.
- A matching interrupted candidate can be explicitly resumed using the preview's resume acknowledgement. Differing/corrupt candidates are preserved, not blindly overwritten. Active pointers to absent/corrupt/future data never fall back to seeds/v1.
- Counts are ceilings, not storage guarantees: at most 100 parents/options per list, 50 children per parent, 1,000 children overall, 100 retained aliases per entry, 10,000 transactions. Names/aliases are case-insensitively reserved within their list/parent; IDs are globally unique; child IDs are UUIDs. Configuration has a 64 KiB UTF-8 serialized compatibility bound. Form preflight disables invalid/oversize configuration saves; authoritative validation runs again before writing. Nothing is silently trimmed.
- Budget v1 and wealth v1 remain independent keys and work alongside this exact supported manifest. Overall budget spending reads all v2 expenses, not filters/child selections. Unknown manifest/budget formats fail closed.

The SHA-256 checks detect accidental mismatch; they are not authentication, encryption or protection against someone controlling the browser origin. Browser data is shared by demo logins and can be lost by clearing/evicting storage.

## Old tabs and rollback

An already-running old app cannot be forced to obey a new lock or pointer. Old tabs may still change retained v1 keys. New clients compare legacy byte fingerprints on reads/writes and detect a **data fork**. Writes are blocked; no automatic merge or silent loss of old-tab entries occurs. Newly shipped legacy writer entry points also refuse writes once a manifest exists.

After any v2 changes, **do not roll back by deleting the manifest or reactivating retained v1 data**: that snapshot cannot represent later child/configuration/transaction changes. There is intentionally no one-click rollback/import that pretends otherwise. Recovery requires reviewed conversion/reconciliation in a matching application/tool. The test suite proves pre-pointer failures leave v1 active, explicit exact-candidate resume works, and post-upgrade forks/conflicts never overwrite either branch.

Use **Configuration → Export recovery copies**, also available when writes fail. It downloads plain-text JSON with the exact retained manifest, initial/active workspace, legacy configuration/transactions, overall budgets and wealth key values (including null for missing keys). Preserve the file privately outside the browser and keep both branches for review. This is a raw recovery export, not a validated restore/import workflow or a guarantee against browser eviction before export. Normal transaction CSV is not a full financial backup.

## Reporting/export compatibility

- Activity supports recorded-parent and child-ID filtering, an explicit No subcategory filter, and recorded-child text search. Child filter labels include the parent so same-named children are distinguishable.
- Insights adds an identity-based parent drill-down. Each parent total equals its child totals plus **No subcategory**; **Unmapped** expenses remain counted. Current names label report groups; recorded detail/CSV snapshots never change on rename. The existing label-based category chart remains available as a recorded-label view.
- **Export CSV** stays exactly seven columns: `Date,Description,Type,Category,Amount (INR),Method,Note`.
- Under **Activity → Filters**, the explicitly labelled **Export CSV with subcategories** adds `Subcategory` after `Category`, using recorded labels and blank for absent children. Both exports retain filter/sort/all-pages behavior, integer-paise formatting, BOM/CRLF and formula-injection escaping.

The upgrade is opt-in, v1 copies are preserved, the default CSV is unchanged and account APIs stay strict v1; the app uses a compatible minor release rather than silently changing an existing export/API contract. No live project, deployment, hosted migration or remote release is implied.

## Budget format extension

P5 adds a separately acknowledged budget-v2 upgrade and manifest revision 2 while retaining workspace format 2. The current client supports that exact reviewed extension; older P4 clients reject it. Budget v1 bytes remain retained and fork-checked. See [P5-BUDGETS.md](P5-BUDGETS.md) before enabling category allocations/copying. The earlier no-stale-v1-rollback and raw-recovery privacy warnings continue to apply.
