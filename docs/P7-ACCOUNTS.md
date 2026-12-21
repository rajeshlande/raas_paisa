# P7 — account integration work and current verified slice

> **Current UI (v0.16.1):** Configuration contains Payment methods and Categories (including optional-subcategory management/reviewed compatibility upgrade). Appearance, App & data and About are on **Settings**. Browser-local recovery/sample reset are demo-only under **Settings → App & data**; no automatic migration or account backup is implied. See the [current requirements](specs/006-settings-configuration-split/spec.md).

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

> Historical slice handoff: the later [account wealth UI/local exit](P7-WEALTH-UI.md) is delivered in v0.12.0. Earlier counts/statuses below describe that earlier slice; consult the [tracker](IMPLEMENTATION-TRACKER.md) for current phase status and pending environment gates.

The sole phase status source is [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md). **P7 is in progress, not complete.** This document records the delivered account-taxonomy slice in application v0.9.0. This is the historical taxonomy handoff; the subsequent [account budget slice](P7-BUDGETS.md) is now delivered in v0.10.0/schema 1.2.0 revision 3. The [wealth ledger/API](P7-WEALTH-API.md) is now delivered in a later slice; account wealth screens remain pending. P8 is not authorized.

## Why the upgrade is sliced

Stable account category identities precede account allocations. The first additive upgrade is schema **1.1.0 / revision 2** in the same `supabase/schema.sql`; the applied **1.0.0 / revision 1 payload is byte-identical**. Do not use a second schema or archived migration. Future P7 budgets/wealth require further reviewed appended steps and tests, not edits to this applied payload.

There is no live project, Docker/full local Supabase stack or hosted Auth/PostgREST verification in this workspace. PostgreSQL/WASM (PGlite) exercises SQL; a separate test-only gateway exercises real production Next.js routes, cookie flows and UI. These are complementary, not evidence of a connected financial service. Active database types remain hand-authored; local generation/review is pending an actual full stack. No credentials, deployment, remote release or hosted SQL operation occurred.

## Install and explicit account opt-in

1. Back up and review the target project. Paste the **entire canonical file**, as administrator; verify the current schema 1.3.0 / revision 4 (taxonomy originated in revision 2). Old unversioned projects still fail closed and need reviewed adoption, not reset or a forged ledger record.
2. Existing configuration/transaction rows remain **contract 1**. Installing revision 2 alone does not backfill transactions or create starter children. Legacy API bodies still work while the account remains contract 1.
3. After applying SQL and configuring the server/Auth environment separately, open **Account → Configuration**, finish drafts/close old tabs, acknowledge the format change and choose **Enable account subcategories**. This is a deliberate full-configuration, revision-checked PATCH, not demo import.
4. Within one database transaction, configuration becomes contract 2 and an AFTER trigger marks that owner's transactions contract 2, backfilling a parent only for a unique current/historical label match. No child is guessed. Original labels, amounts, dates, notes, IDs and created timestamps remain; transaction revisions/update timestamps advance to invalidate stale editors. Unmatched historical expenses retain null identities.
5. Rerunning the canonical file skips identical installed steps and does not repeat account opt-in or rewrite user rows. An error rolls back the enclosing install. An account format cannot be downgraded to 1 after opt-in. Backups/reviewed recovery—not old snapshots or ledger edits—are needed for recovery after later writes.

Revision 2's shape/64 KiB database guard may reject unusually large direct-Data-API configurations that previously bypassed the HTTP request bound. Inspect `octet_length(configuration::text)` before upgrading; preserve/review oversized data rather than trimming it. Both installer lock and statement timeouts fail explicitly.

## Account taxonomy behavior

- Reuses `ConfigurationPanel`, `ChildManager`, the searchable full-page transaction editor and details. Account code imports only storage-free taxonomy helpers, never the demo repository or its financial keys.
- Optional expense child add/rename/archive/restore, used-only deletion guards, empty child arrays, globally unique identities and reserved historical aliases. No income/payment children, third level, child reparenting in a replacement, or starter data.
- Parent/child references and recorded labels are checked in the database under the owner's configuration-row lock. A new selection must be active and use current labels; only an unchanged original selection can retain its recorded historical/archived labels. Income clears expense identities. An unmapped historic expense can retain its null parent while editing amount/note, or be explicitly reclassified.
- Used parents/children cannot be removed; parents retaining children cannot be removed. Current/previous names must be retained. The database is the deletion authority, even when UI usage is stale. The later [budget slice](P7-BUDGETS.md) now adds allocation tables and referenced-parent guards.
- Full-month identity-based expense breakdown is computed server-side, independent of the 25-row transaction page. It includes No subcategory and Unmapped exactly once. Parent/child filters allow retained archived options and validate pairing. Recorded labels stay on the transactions; breakdown labels use current names.
- Configuration/child edits capture the opening revision and base configuration. A reload or newer server revision cannot silently rebase a pending replacement. Transaction editors retain their opening configuration/contract; upgrade-required and stale failures preserve inputs. No automatic mutation retry, optimistic success, offline queue or account-to-demo fallback exists.

## Additive API/SQL contract

All existing verified-user, exact-Origin write, bounded JSON, owner-filter and private/no-store policies remain. The contract marker is compatibility metadata, **not authentication**.

| Route                                             | Change                                                                                                                                                                                                                      |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/finance/workspace`                     | Idempotent legacy initialization; reads either format without stripping children or resetting upgraded data.                                                                                                                |
| `GET /api/finance/configuration`                  | Adds `contractVersion`; format-aware parse; usage includes `parent:<id>` and `subcategory:<uuid>`.                                                                                                                          |
| `PATCH /api/finance/configuration`                | Legacy `{ configuration, revision }` on format 1 only; `{ contractVersion: 2, configuration, revision }` for explicit upgrade or format-2 replacement. 64 KiB streamed request bound.                                       |
| `POST /api/finance/transactions`                  | Format 2 adds `contractVersion: 2`, nullable `categoryId`, `subcategoryId`, `subcategoryLabel`; decimal INR amount input unchanged. 4 KiB bound.                                                                            |
| `PATCH /api/finance/transactions/:id`             | Full editable fields plus expected revision, with the same format-2 fields. Owner/ID/revision predicates; 4 KiB bound.                                                                                                      |
| `DELETE /api/finance/transactions/:id`            | Unchanged `{ revision }`, 1 KiB bound; no bulk taxonomy deletion.                                                                                                                                                           |
| `GET /api/finance/transactions`                   | Additive nullable identity/snapshot fields. Optional `categoryId` plus paired `subcategoryId=<uuid>` or `none`; 1–100 rows/page, validated sort/query bounds, duplicate parameters rejected. Legacy label filter unchanged. |
| `GET /api/finance/summary/taxonomy?month=YYYY-MM` | Owner-scoped full-month breakdown and safe exact-paise total; invalid/duplicate query rejected; not limited by list paging.                                                                                                 |

Unsupported/mismatched format writes return **409 with `code: UPGRADE_REQUIRED`**, before mutation. Do not strip fields and retry. A stale row replacement remains 409. Both server schema and SQL reject invalid data; SQL enforces shape/membership/history even for direct Data API clients. Old direct clients cannot strip children or downgrade format; original RLS/grants still isolate owners. Direct clients must supply their own expected-revision predicates, as in the original account contract.

SQL additions: `contract_version` on both existing tables, nullable `category_id`/`subcategory_id`/`subcategory_label`, owner-first identity/date index, updated shape/history/transaction guards, account-opt-in trigger, additive usage keys and security-invoker `finance_taxonomy_breakdown(date)`. No security-definer/service-role bypass, new exposed schema or API access to the version ledger.

## Verification and remaining gates

Local evidence: `tests/account-taxonomy-database.spec.ts`, `tests/account-taxonomy-policy.spec.ts`, `tests/z-account-taxonomy-http.spec.ts`, updated canonical-installer tests, `reports/p7-taxonomy-verification.json` and `reports/p7-taxonomy/`.

Tests cover fresh/replayed/canonical-v1 upgrades, injected-failure rollback, original payload immutability, account opt-in, owner/anonymous isolation, forged membership/labels, bounds, old-client child stripping, history/deletion/parent constraints, stale revisions, totals beyond one page, no-store/origin/body limits, failed/offline draft retention, finance-storage invariance and responsive/light/dark WCAG scans. These do **not** certify full-stack concurrency, hosted Auth/Data API, advisor/security review, backup/restore or physical devices.

**Next authorized P7 work:** account overall/category budgets with reference guards and atomic copy; account wealth items/observations/corrections/closure/as-of/month-end reads; further immutable schema steps and integration fixtures. P7 is not marked complete by this taxonomy release. No P8 work is implied.
