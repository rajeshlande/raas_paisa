# Canonical Supabase schema — one file to paste

**Single maintained database source:** [`schema.sql`](schema.sql)  
**Schema version:** `1.4.0` · **Revision:** `5`  
The schema version is independent of the application version.

## Apply to a fresh Supabase development project

1. Confirm you selected the intended project. Review this SQL and take a backup before an upgrade or any use against an existing database.
2. Open **Supabase Dashboard → SQL Editor → New query**.
3. Copy the **entire contents of `supabase/schema.sql`**, not the archived migration and not only the payload in the middle.
4. Run as the project's **postgres database administrator**. The installer is not an application/API operation and is not granted to signed-in users.
5. The final result should show `schema_version = 1.4.0`, `revision = 5`, and its actual database `applied_at` timestamp.

The file is plain SQL: no `psql` commands, includes, keys, external downloads or separate setup scripts. It expects the standard Supabase `auth.users`, `auth.uid()`, `anon` and `authenticated` objects. PostgreSQL's built-in SHA-256 is used; no extension needs installing. No Auth users or demo financial data are created. The original finance tables, indexes, grants, owner RLS, validation triggers and aggregate RPCs are included unchanged as step 1.

This installs database objects only. It **does not** connect/deploy the application, configure email delivery, change Auth providers/redirect URLs, create accounts or set server environment variables. Continue with [BACKEND.md](../docs/BACKEND.md) for those separate integration steps.

## Rerun and inspect the version

Paste the same complete file again. Applied steps with matching version/checksum are skipped; they do not rewrite configuration, transaction rows, revisions or installation timestamps. Applying as a single transaction plus an advisory lock prevents partial installation on ordinary SQL errors and serializes concurrent copies. A lock or statement timeout fails rather than waiting indefinitely. If your SQL session reports an aborted transaction after an error, issue `ROLLBACK;` before continuing; inspect the original error rather than deleting objects.

Inspect the installed version later in SQL Editor as administrator:

```sql
select version as schema_version, revision, checksum, applied_at
from finance_private.schema_versions
order by revision;
```

The version ledger is in non-exposed `finance_private`, with explicit privilege revocation and forced RLS/no API policies. `anon` and `authenticated` cannot read or forge it. Its checksums detect accidental payload edits and mismatches with recorded history; they are **not a cryptographic signature against a database administrator who can replace both SQL and metadata**. The installer does not introspect/repair every possible out-of-band schema change: do not alter the finance schema manually outside the canonical file.

An older file refuses a database containing newer revisions. Modified applied steps fail instead of guessing an upgrade or downgrading. Do not manually change version-ledger rows to bypass a failure.

## If the earlier migration was already applied

The previous SQL is preserved unchanged under `archive/` **only for historical reference**. It has no schema-version ledger. If those objects are present, the new canonical installer deliberately stops with **“Unversioned raas paisa objects already exist”** and rolls back its attempted installation. It does not erase or silently adopt those tables.

**Do not drop your tables or data, rerun the archive, or invent a ledger record.** Back up that project and request a reviewed adoption migration based on its actual tables, functions, grants, policies and data. No live project was available for inspection here, so automatic adoption is intentionally not implemented.

## Standing maintenance rule: keep updating this same file

All future database work belongs in **`supabase/schema.sql`**. Do not create `schema-v2.sql`, edit the archive, or maintain a second handwritten database definition. Keep every applied step's payload **byte-for-byte unchanged**, including whitespace. Future releases append a new ordered, checksummed step before the final verification/commit, so both a fresh project and a project on an earlier canonical version can run the same latest file.

For every database change:

1. Back up/review the target schema and design a data-preserving upgrade. Breaking migrations need explicit rollout planning; versioning alone does not make them safe.
2. Append step `N+1` with a higher semantic schema version. Use patch for compatible fixes, minor for compatible additions, major for incompatible schema contracts. Keep all earlier steps intact.
3. The new step must use the same checksum/version guard pattern: verify the exact UTF-8 payload SHA-256, validate a matching existing ledger entry before skipping, require the preceding revisions before applying, execute only the new SQL and record its revision/version/checksum after success. Do not put `COMMIT` or `ROLLBACK` in a payload.
4. Update the file's `Schema-Version`/`Schema-Revision` header, maximum installed-revision guard and final expected version/count. Preserve the transaction and administrator-only ledger boundary. Compute only the **new payload's** checksum with Node's `crypto.createHash('sha256')` or an equivalent UTF-8 SHA-256 tool; do not recalculate old checksums to conceal edits.
5. Record the database change in `lib/release-history.json` → `unreleased`; regenerate `CHANGELOG.md` with `npm run release:notes`. The app version does not need to match the schema version.
6. Run the source checks and database tests below. Add upgrade-from-every-supported-version, rerun, rollback, data-retention and privilege tests for the new step. Test on a full local/disposable Supabase project before a hosted release; this workspace's tests alone do not certify that environment.
7. Regenerate/review public database types against the actual local schema with `npm run db:types`, then typecheck and exercise the account endpoints. Never generate types from a different database and assume they match.

```sh
npm run db:schema:check
npm run test:schema
npm run release:check
npm run typecheck
```

`db:schema:check` validates step order/versions, exact payload checksums, ledger references, latest-version guards and the absence of competing active SQL migrations. It runs automatically before production builds and in the supplied CI workflow. It is a consistency guard, not a general-purpose SQL security audit.

## Local stack and CLI boundary

The pinned CLI's `config.jsonc` remains for running a full local stack and generating local types. Its **migration runner is disabled** because `schema.sql` is now the sole installation/upgrade source. `supabase db push` and `supabase db reset` are **not** this application's schema-application workflow. In particular, a local reset will not reinstall these finance objects for you. Do not reset a database to apply an update.

For a fresh local stack on a machine with Docker: start the stack, open its Studio SQL Editor, paste the same full `schema.sql`, verify the returned version, and only then run type generation and integration checks. Never run the archive as an additional installation step.

## Real disposable local-stack follow-up (v0.12.2)

[P8-LOCAL-STACK.md](../docs/P8-LOCAL-STACK.md) records canonical install/replay and real Auth-schema v1→v4 rollback/retry, generated public types, representative actual Auth/PostgREST/RLS and supported-RPC concurrency, plus same-cluster logical restore. The minimal test stack was removed after verification. No canonical payload changed, hosted SQL ran, or production recovery/security/device certification occurred. Use that handoff’s explicit local-only guards and network/recovery limitations; the older PGlite checks below remain separately labelled.

## Verification boundary

`npm run test:schema` passes **14 tests**: the six existing owner/RLS/validation/history/revision checks now execute the canonical file; eight additional file/installer lifecycle checks cover metadata drift, repeated installation with data, payload/ledger mismatch, newer-version rejection, missing prerequisites, legacy-schema refusal, API-role ledger denial, and an illustrative appended upgrade/rollback. That illustrative upgrade is a test fixture, **not an extra shipped schema version**.

Tests execute PostgreSQL through PGlite 0.6.3 with mocked Supabase Auth prerequisites. They are not a hosted SQL Editor run, a full Docker stack, real Auth/PostgREST verification, concurrent-load testing or deployment. No live Supabase project was connected or changed.

## Revision 2 — account taxonomy (first P7 slice)

The original step-1 payload is unchanged. Step 2 adds account contract-version metadata, optional expense taxonomy identities and guards plus owner-scoped breakdowns. Existing accounts stay format 1 until the explicit account Configuration opt-in; schema installation alone does not create children, import demo data or rewrite transactions. The opt-in atomically maps only unique aliases, preserves recorded values and advances revisions. No downgrade after new writes is supported. Step 3 now adds account budgets; wealth/history remains pending. See [P7-ACCOUNTS.md](../docs/P7-ACCOUNTS.md) for API compatibility, size limits, verification and recovery boundaries. No SQL has been applied to a hosted project here.

## Revision 3 — account budgets (second P7 slice)

Step 3 adds owner monthly caps/allocations, deferred allocation integrity, category-reference guards, full-month reads and security-invoker atomic revision-checked write/copy RPCs. Earlier payloads remain unchanged. No demo data is imported. Supported clients must use the RPC/API protocol for expected revisions and confirmations; owner table DML grants still exist for security-invoker operation. See [P7-BUDGETS.md](../docs/P7-BUDGETS.md) for the privilege boundary, evidence, recovery and remaining real-stack gates. P7 is not complete and nothing was applied to a hosted project.

## Revision 4 — account wealth ledger/API (third P7 slice)

Step 4 adds owner-isolated wealth items and immutable observation revisions, deferred initial/closing-zero integrity, capacity/date/classification/identity guards and security-invoker write/as-of/history/trend RPCs. Steps 1–3 remain unchanged. Wealth contract 1 is independent of taxonomy format; no starter balances or demo import. See [P7-WEALTH-API.md](../docs/P7-WEALTH-API.md) for API/privilege/recovery limits and evidence. Account wealth screens and actual-stack gates remain pending; no hosted operation occurred.

## Application UI handoff after revision 4

App v0.12.0 now supplies the account wealth UI over the unchanged revision-4 contract. **The full SQL file is byte-identical to the v0.11.0 API handoff**; do not invent another schema step for UI-only work. See [P7-WEALTH-UI.md](../docs/P7-WEALTH-UI.md) and the tracker for the local P7 exit and pending actual-stack/types/hosted gates. Nothing has been applied to a hosted project.

## Revision 5 — separate personal lending ledger

Step 5 adds account-only interest-free loans and retained partial-repayment/void history. Earlier payloads 1–4 stay unchanged. Owner-scoped API reads and one constrained security-definer write RPC enforce exact amounts, revisions, limits and no-history deletion; direct client table writes are denied. It does not create transactions or change budgets/net worth. See [PERSONAL-LOANS.md](../docs/PERSONAL-LOANS.md) for privilege review, full-file upgrade verification, manual RPC type-overlay limits and locally observed tests. No hosted SQL, deployment or actual-stack certification was performed for this step.
