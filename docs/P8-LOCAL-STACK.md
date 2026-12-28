# Disposable local Supabase verification

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

**Application v0.12.2 · reviewed 7 December 2026.** The user explicitly selected the disposable-local-stack path after the v0.12.1 handoff. This follow-up supplies real local evidence previously missing; it does **not** authorize or certify a hosted environment. [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md) owns current phase status. P8’s required external gates remain open.

> Later local readiness follow-up: [P8 readiness review](P8-READINESS-REVIEW.md). The 19-stage result below is retained historical evidence, not a new stack run. The current sandbox lacks Docker/PostgreSQL executables and a Docker socket; types were not freshly regenerated in that review.

## Verified result

- **19/19 real-stack stages pass** against the final production build, including real PostgreSQL/Auth/PostgREST, generated public types, separate-connection lock contention, concurrent supported writes and isolated logical restore.
- Fresh broad checks: **468 default + 64 HTTP/browser fixture + 12 release-tool + 6 type-generation tool tests = 550 individual checks**, all passing. The 19 integration stages are reported separately, not counted again as hundreds of assertions. No automatic retries or skipped checks.
- Build, TypeScript, schema, release metadata, changed-file formatting and original performance budgets pass. Canonical schema **1.3.0/revision 4** is unchanged; full SHA-256 `759936382e56a0784052833cf03cacacc78d841f259ab9fef09b8ccfbbbd9785`.
- Fresh three-run synthetic mobile medians: performance **100**, LCP **944.1566 ms**, TBT **74.5 ms**, CLS **0**. Initial gzip login JS **234583 B**, dashboard JS **284706 B** and CSS **20347 B**; original caps **245760/286720/24576 B**, dashboard headroom **2014 B**. Not field/device measurements.
- Final worker `4726fd7b3f6a48fc`: 54 public assets and 5 anonymous demo shell routes, excluding account/API responses and finance records.

The first broad run passed 467 checks but lost a schema-file worker to SIGKILL. It is retained as failed evidence. Each of the six embedded PostgreSQL suites now has a distinct **sequential** worker pool, retaining fresh per-case database lifecycle and every assertion. A clean full rerun passed **468/468 in 11.9 minutes**; HTTP/browser fixtures passed **64/64 in 2.1 minutes**. No parallel-memory workaround, retry-only pass or raised performance cap is claimed.

Evidence: `reports/p8-local-stack/verification.json`, `reports/p8-local-stack/release-verification.json`, `reports/p8-local-stack/` durable logs and performance samples. [P8-ACCEPTANCE.md](P8-ACCEPTANCE.md) retains the earlier v0.12.1 fixture-only handoff and general demo/account recovery limits.

## Environment and coverage

Docker **26.1.5**, Supabase CLI **3.6.0**, PostgreSQL image **17.12.0.006**, Auth **v2.199.0**, PostgREST **v16.7**, pg-meta **v1.1.1** and Kong **2.8.1** ran in this sandbox. Published API/database ports were restricted to IPv4 loopback before credentials/data tests. Studio, mailpit/SMTP delivery, Realtime, Storage, image processing, Edge Runtime, analytics/vector and pooler were deliberately excluded to fit this environment. This is a real **minimal application-relevant stack**, not verification of every Supabase service.

| Area            | Actual local evidence                                                                                                                                                                                                                                                        | Limit                                                                                                                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema          | Canonical install, matching four-step checksums, replay without ledger timestamp changes; a separate database with real Supabase Auth definitions exercises v1→v4 injected failure/rollback/retry and legacy-row preservation                                                | Upgrade database copies Auth definitions without ACLs to bootstrap the disposable fixture; not a hosted migration/adoption or reset of an existing project                                                                                                        |
| Type generation | Generated `public` schema types match the installed database, reviewed and TypeScript checked                                                                                                                                                                                | Only public-schema output; SQL argument nullability still needs the narrow reviewed overlay below                                                                                                                                                                 |
| Auth/session    | Two confirmed users and one unconfirmed user provisioned through real local admin Auth; password login/getUser, HttpOnly SameSite cookies, denied unconfirmed/anonymous app access and logout                                                                                | Admin key used only in the local Node test process for disposable user provisioning, never browser code. No email delivery, PKCE confirmation/recovery, refresh rotation, expiry or exhaustive revocation test                                                    |
| Account APIs    | Production workspace initialization, explicit format opt-in, expense/owner summaries, budget create/update/delete, wealth creation, history, correction and dated-zero closure                                                                                               | Representative account paths, not exhaustive hosted feature acceptance; browser screenshot suite still uses its separately labelled fixture                                                                                                                       |
| RLS/grants      | Foreign-owner reads empty, foreign mutation rejected, anonymous wealth RPC denied, private ledger absent from exposed public API, owner identity change rejected; seven finance/ledger tables force RLS and anonymous execution on public finance RPCs is absent             | Catalog checks and representative denial tests are not a full advisor/dependency/deployment security audit                                                                                                                                                        |
| Concurrency     | A held owner row lock, signalled before competing requests, causes **two separate PostgreSQL connections** calling supported wealth/budget RPCs to hit `55P03`; competing real PostgREST writes then give one successful update and one stale-revision error for each module | Representative supported-RPC contention/CAS only; no throughput, saturation, deadlock matrix, transaction/configuration race matrix or 100-item concurrent capacity certification. Direct owner DML remains outside the UI consent/CAS protocol                   |
| Logical restore | Full local `pg_dump` restored to a different disposable database; complete row sets for Auth users, six finance tables and schema ledger match. Owner-role summary/as-of results reconcile after restore                                                                     | Same PostgreSQL cluster and existing roles/extensions; privileged `supabase_admin` restore with trigger disabling during data replay. Not a cross-cluster disaster-recovery, provider backup/PITR, Auth-service reconnection, RPO/RTO or production restore drill |

During harness development, strict checks exposed wrong test assumptions about raw PostgREST custom error mappings, allocation-induced budget revision increments, and buffering in a multi-statement lock-holder command. The harness now uses actual SQL error codes, the read budget revision and an open-transaction barrier; it does not change application semantics to satisfy tests. Disposable test stacks were recreated between attempts, never an existing user database.

## Generated-type reconciliation

`lib/supabase/database.types.ts` is now actual local pg-meta/CLI output, with formatting and the existing row aliases. Do not hand-edit generated definitions.

- `lib/supabase/database-contract.ts` overlays only **four nullable scalar arguments** of `finance_write_budget`: month, cap, source ID and source revision. PostgreSQL signatures cannot declare parameter nullability; required non-defaulted parameters are generated non-null, while this operation-dispatched SQL intentionally accepts null for unused fields. JSON allocations already admit null. All other generated table/function fields remain intact.
- Absent wealth cursor arguments are omitted so SQL’s existing null defaults apply; explicit validated cursors are unchanged.
- Validated configuration objects are cast as non-null JSON to match the database column. No runtime schema is weakened, no arbitrary null is accepted and no amount/history/ownership rules change.
- `db:types` validates required application names, formats deterministically and atomically replaces the file only after success. `db:types:check` compares without rewriting. Failed/incomplete generation preserves the previous contract. Six isolated tool tests exercise these behaviors and reject remote/unknown arguments.

The schema file and every applied payload remain immutable. No new SQL revision, data format or application API contract was introduced.

## Repeat the disposable verification

Prerequisites for a new run: project dependencies, the current `.node-version` pin (Node 26.14.0 since v0.19.6; historical results below retain their original runtime), a **local Unix-socket Docker engine**, PostgreSQL client tools (`psql`, `pg_dump`), sufficient disk/memory, and the production build. This environment required installing Docker engine/CLI and PostgreSQL client packages. Those sandbox system packages, cached images, runtime processes and volumes are not persistent project deliverables.

From the project root, with a functioning local Docker daemon and **no existing `raas_paisa` stack**:

```sh
npm ci
npm run build
node tools/start-local-stack.mjs --disposable-local
npm run test:backend:local
npm run db:types:check
# After reviewing/exporting any wanted disposable evidence, remove ONLY this test stack:
npx --no-install supabase stop --no-backup
```

The starter refuses existing named containers and remote Docker contexts; it never replaces an existing stack. The verifier rejects non-loopback ports, a mismatching local API URL or **any existing Auth users**, so reruns require a fresh disposable stack. Neither tool accepts a remote URL/project reference. Do not use `db reset`, `db push`, linked/remote flags, archive SQL or production data.

**Startup limitation:** CLI 3.6.0 initially publishes wildcard host ports, even when dockerd has a loopback default. The starter immediately recreates only the published containers with explicit loopback mappings, preserving Kong’s CLI-injected configuration/certificates in memory and existing database-volume attachment, then restarts dependent pools and waits for health. Run this only in an isolated development sandbox: the brief initial wildcard window is **not suitable on an untrusted/shared network**. User/finance tests run only after loopback verification. This workaround is local test plumbing, not a production gateway configuration.

Type generation against a fresh stack requires installing the canonical SQL first; the verification runner does that without a destructive reset. To deliberately refresh types outside the runner, apply the entire canonical installer to a reviewed local database, run `npm run db:types`, review output/overlay, then typecheck/test. The runner checks existing generated types; it does not silently accept drift.

On failure, stop and inspect the named stage. The verifier drops only the uniquely named upgrade/restore databases it created and stops its own account server; it deliberately leaves the disposable stack for inspection. It does not promise successful cleanup after process/machine death. Auth/admin secrets, passwords, cookies, dumps and CLI status output must not enter durable reports. Raw dumps are sensitive and are kept only in excluded `.cache/local-stack/`; delete them after the drill. Do not mistake them for encrypted managed backups.

At this handoff all local test containers/volumes and raw bootstrap/dump material were removed, and the temporary Docker daemon was stopped. Only redacted verification metadata/logs and generated schema types remain. The public preview is still the unconfigured demo/account-boundary build, not a persistent Supabase service.

## Remaining release gates

Local stack/types, representative Auth/Data API/RLS and supported-RPC concurrency, and a same-cluster logical restore now have evidence. **Do not relabel that as hosted acceptance.** Required work still includes:

1. Authorized hosted/deployment configuration and actual confirmation/recovery email/PKCE, refresh/expiry/revocation, rate-limit and intended-runtime checks.
2. Security/advisor/dependency/exposure review and remediation against the intended environment; local catalog checks are insufficient.
3. Approved backup retention/encryption and intended-environment restore/reconciliation, including recovery objectives and operational ownership. This local drill narrows the gap; it does not certify production disaster recovery.
4. Agreed physical device/browser matrix and manual keyboard/screen-reader/zoom/install/offline/update acceptance. Automated Chromium viewports remain a separate, limited check.

These are not approvals to connect, migrate, reset or deploy a hosted project. P8 has no completion date/version, and roadmap progress remains **7 of 8** at the documented scopes.
