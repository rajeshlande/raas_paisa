# Versioning and releases

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

Current application version: **0.18.0**. The owner explicitly authorized release of features008/009/010 and approved **21 December 2026 as the release-history label**, not a claim about today. The earlier release hold is lifted; historical entries and date-order safeguards are unchanged. One controlled minor bump consumed the pending notes; `release:verify` now checks an empty Unreleased state. This is a local release only, not a Git tag, remote release, deployment or hosted database operation. Version 0.2.0 was the first formally recorded release in this workspace. `0.1.0` is an **undated baseline** of the existing project; it is not a backdated Git tag or a claim that a hosted release occurred.

## Sources of truth

- `package.json`: package version.
- `package-lock.json`: synchronized root package version; dependency versions are not changed by the release tool.
- `lib/release-history.json`: structured release history and pending `unreleased` notes. The About UI imports this local file, so notes work offline without a remote request.
- `CHANGELOG.md`: generated, reviewable changelog from the structured history. Do not edit it directly.
- `tools/release.mjs`: dependency-free release validation, preparation and optional local Git tagging.

`npm run release:check` ensures package/lock/history agreement, stable semantic versions, unique descending releases, valid dates, valid note sections and exact changelog synchronization. It runs automatically before `npm run build` and is included in the local CI workflow definition. `npm run test:release` exercises release operations in temporary fixtures, not the real project.

## Semantic version policy

Use **major.minor.patch**:

- **Patch**: backward-compatible bug fixes, small compatible adjustments, documentation and planning-only changes.
- **Minor**: new backward-compatible features or enhancements.
- **Major**: incompatible public behavior/data/API contract changes, with explicit compatibility/migration review. Do not use a small bump to conceal a breaking change.

Only stable three-part versions are currently supported. Prerelease/build suffixes are intentionally rejected. Neither version bumps nor app updates migrate or delete transaction data. A schema migration, when needed, requires a separate reviewed migration and rollout plan.

## Mandatory completion policy

The user requires a version increase and changelog update for **every completed file-changing request**, including documentation/planning work. Intermediate edits/builds within one request share one release. Use the highest applicable bump when a request mixes changes. Pure discussion with no project changes does not create a release.

Stage notes while working, then **apply the bump before final handoff**, rather than leaving completed work under Unreleased. Run `npm run release:verify` afterwards; CI also runs it. This gate checks synchronization and rejects pending notes. It cannot detect source changes that were never recorded, so maintainers must follow `AGENTS.md` and record every request. Builds still run `release:check`, allowing honest in-progress notes during development without incrementing on every compile.

The 0.3.0 update includes previously pending schema-file/searchable-dropdown improvements and this policy/roadmap. It does not invent separate historic releases for requests completed before this rule was established. A planned feature is recorded as planned, never presented as implemented.

## Record a change

Add concise, single-line, plain-text notes to the appropriate arrays in **`unreleased`** in `lib/release-history.json`. Supported groups: Added, Changed, Fixed, Removed, Security and Deprecated. Keep shipped entries intact. Do not put credentials, customer information or private incident details in public release notes.

Then regenerate and validate:

```sh
npm run release:notes
npm run release:check
```

`release:notes` writes only `CHANGELOG.md` and does not change the app version. This operation rejects extra flags; it is not a dry-run command.

## Prepare the next version

Preview a bump first; this changes no files:

```sh
npm run release -- patch
# Or: minor / major
# Explicit preview is also supported:
npm run release -- minor --dry-run
```

After reviewing the preview, explicitly prepare the release:

```sh
npm run release -- patch --write
```

The tool requires at least one Unreleased note, moves those notes into a new dated release, clears the Unreleased arrays, and synchronizes package, lockfile, history and changelog together. It stages all replacements first and restores original contents on ordinary write failures. A `.release.lock` prevents simultaneous writing commands. This is not a crash-proof database transaction: if the process/machine is killed mid-write, inspect the files and recover from source control before removing a stale lock or retrying.

The default date comes from the system clock in **Asia/Kolkata**. To use a deliberately reviewed calendar date:

```sh
npm run release -- patch --date=2026-12-08
npm run release -- patch --date=2026-12-08 --write
```

The tool rejects impossible dates, a date older than the newest release, empty notes, metadata drift and unknown flags. It does not infer release significance from commits or automatically bump on every build. Review whether the notes justify patch, minor or major.

After preparation, validate the actual release candidate:

```sh
npm run release:verify
npm run release:check
npm run test:release
npm run typecheck
npm run build
# Start this build on 3000 in a separate terminal:
npm start -- --port 3000
# Then run against that server:
npm run test:e2e
npm run test:backend:http
npm run test:performance
```

Review the release diff, including the four updated version files. If making further fixes before shipment, edit the not-yet-shipped current release notes deliberately and regenerate the changelog; do not rewrite an already-shipped release to hide a later fix. Commit and tag only after review and checks.

## Optional Git release tags

**No repository, commit, remote, tag or hosted release has been created by this implementation.** The existing workspace has no Git history. Initialize a local repository and configure your own author identity when ready, review what will be tracked, and commit the reviewed source/release files. Ensure local secrets, generated output and dependencies remain ignored. Do not invent tags for earlier work.

From this project's own Git repository root, with a clean committed tree:

```sh
npm run release:tag
# Preview only; then explicitly create the local annotated tag:
npm run release:tag -- --write
```

This verifies release metadata, requires a clean tree and matching committed package version, rejects an existing tag, and creates an annotated `v<version>` tag. Git author identity must already be configured. It never commits, pushes, publishes, deploys or invokes Supabase. Any remote push, hosted release, deployment or database migration remains a separate explicit decision.

## In-app version and updates

**Demo Settings → About raas paisa → Release notes** shows the version loaded on that device, its recorded release date and shipped history. The account workspace also has an About section. Both light and dark modes are supported. Pending Unreleased notes are deliberately not shown as shipped changes.

App version and PWA cache identity are different: `0.2.0` describes a reviewed feature release; the generated worker's existing build hash identifies exact assets. Rebuilding the same app version may generate a different cache hash. Cached/installed clients can show the previous version until the existing **Update app** flow reloads the new build. About does not fetch a remote “latest version,” force reload an active form, clear data, or promise that a build has been deployed.

## Independent database schema version

`supabase/schema.sql` has its own schema version/revision and is the sole maintained database installation/upgrade source. Its administrator-only ledger is separate from application release history. Builds run `db:schema:check` as well as `release:check`. Follow `supabase/README.md` for append-only database changes; archive files are historical, not an alternate migration workflow. Record database work under app Unreleased notes, but never imply a live database migration was applied merely because an application version was prepared.

## Roadmap phase completion

`docs/IMPLEMENTATION-TRACKER.md` owns actual phase status, completed dates/versions and evidence; `docs/FEATURE-ROADMAP.md` owns scope and acceptance. Only completed, verified phase/subtask scope belongs in a release entry. Do not publish planned features as working behavior. Planning-only completion gets a patch entry describing the plan/tracker, not a feature release. Partial task completion must not close an unfinished phase or imply hosted readiness.

## Demo taxonomy v2 compatibility (v0.6.0)

P4 is an opt-in browser-local format upgrade, not an automatic side effect of a version bump. `docs/P4-UPGRADE.md` records the reviewed source fingerprints, verified candidate/manifest commit protocol, exact-candidate resume and post-write rollback limits. Existing default seven-column CSV and account APIs are unchanged; the eight-column subcategory CSV is separately labelled. This permits a minor app release without silently breaking existing consumers.

Keep the v1 source keys and initial candidate intact. Do not remove the manifest to “roll back” after v2 writes; old-tab data forks require preserving/exporting both branches for reviewed recovery. Recovery JSON contains sensitive plain-text data and has no automatic restore promise. Canonical SQL remains schema 1.0.0/revision 1. No remote tag, deployment or hosted operation occurs.

## Category-budget v2 compatibility (v0.7.0)

The optional demo budget upgrade adds allocations/copy under a separate strict v2 key, keeps source v1 bytes/caps and activates via the reviewed manifest revision 2. Older P4 code rejects the newer pointer; newly shipped legacy writers also refuse to overwrite it. Source-byte fingerprints detect uncooperative old-tab writes. An open new-client legacy draft is retained but made non-writable if another tab upgrades. See `docs/P5-BUDGETS.md` for atomicity, interrupted candidate resume, copy confirmations and post-write recovery limits.

This is a compatible minor feature release: no automatic upgrade, default CSV/API change, canonical SQL mutation or hosted operation. Never delete/revert the pointer to “roll back” later allocations; preserve both raw branches for reviewed recovery. Status/evidence stays in `docs/IMPLEMENTATION-TRACKER.md`.

## P6 history verification

For net-worth history changes, run `tests/wealth-history-policy.spec.ts` and `tests/wealth-history.spec.ts` plus the full suite against the production build. Preserve the 100-item/50,000-revision limits, unknown/known/stale labels, exact paise and same-date correction/closure rules. Verify offline first-entry chunks, historical correction draft preservation, unchanged finance storage/API/SQL, fresh three-run lab metrics and the existing payload budgets. Record results in `reports/p6-verification.json` and the sole phase tracker; see [P6-HISTORY.md](P6-HISTORY.md).

## First P7 account taxonomy slice (v0.9.0)

See [P7-ACCOUNTS.md](P7-ACCOUNTS.md). Canonical SQL 1.1.0/revision 2 preserves the original step-1 payload. Run installer/upgrade/rollback and account-taxonomy database/policy tests, then the production HTTP fixture runner and full default regression. Verify bounds, owner isolation, old-format rejection, stored labels, no demo finance reads/writes, offline draft preservation, private cache boundaries, fresh three-run performance and unchanged payload budgets. Account format opt-in is separate from SQL installation. P7 remains In progress while budgets/wealth and full-stack gates are outstanding; never treat this release as hosted activation or the completion of P7/P8.

## Integrated acceptance and recovery handoff (v0.12.1)

See [P8-ACCEPTANCE.md](P8-ACCEPTANCE.md) for the local verification scope, recovery limits and the environment-dependent release gates. The sole status source remains [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md). Local fixture checks do not certify hosted activation, a working backup restore, generated types, concurrent connections or physical-device accessibility. Do not deploy or apply hosted SQL as a side effect of a local version bump.

The sequential Chromium quality job now allows 45 minutes for installation, production build, full regression, HTTP fixtures and performance. This is configuration only, not evidence of a GitHub-hosted CI run. Tests remain sequential to avoid resource-contention failures; original performance thresholds are unchanged.

## Disposable real-stack follow-up (v0.12.2)

[P8-LOCAL-STACK.md](P8-LOCAL-STACK.md) records generated public types, the narrow SQL-nullability overlay, six generator-tool fixtures, 19 real-stack verification stages and cleanup/recovery limits. Default CI also runs `test:db-types-tool`; the actual local-stack runner is explicit and separate, not silently enabled in the fixture job. Remote CI was not run in this workspace. Keep hosted/email/security/intended-environment recovery/device gates open in the tracker, despite passing local checks.

## GitHub/Workers preparation (v0.12.3)

Follow [DEPLOYMENT.md](DEPLOYMENT.md) before creating the repository or enabling deployment. The quality workflow is reusable and credential-free; the deployment workflow is manual/default-branch/protected-environment only. `deploy:cloudflare` now requires `--env staging|production --confirm`, owner-set approval and scoped account credentials; production also requires reviewed release-gate approval. That command performs hosted writes when explicitly enabled later; it is never part of a normal build or push. Runtime settings are separately configured on each Worker and preserved with `keep_vars`. No remote repository, tag, provider configuration or deployment was created by preparing these files.

## v0.18.0 local release verification record

This is a retained release-operation record; the [main tracker](IMPLEMENTATION-TRACKER.md) remains the only progress/status authority. The owner lifted the prior hold and explicitly approved21December2026 as a history label, not a statement of today. One controlled minor bump combined features008/009/010; earlier release entries are preserved and Unreleased notes are empty.

- Final production/PWA/OpenNext staging-target Worker build and local Wrangler dry-run pass. No upload/deployment was performed. Local Worker smoke6 and synthetic-account Worker8 pass; these are not hosted Supabase/Auth acceptance.
- Default suite attempt: **623 passed,1 worker exited viaSIGKILL** out of624. Entire affected account-wealth-database suite rerun: **30 passed**. Do not turn these into a claim of one all-green624-case run, change timeouts or suppress the failure.
- Full mobile WebKit **104**, local account HTTP/UI **74**, all tool fixtures **48**, final-build UI/version/offline smoke **16** pass. Type/schema/release/deployment-config/docs/scoped-format checks pass; schema1.3.0/rev4 is unchanged.
- Final three-run lab and payload budgets pass unchanged: medianLCP954.93ms, CLS0, TBT44.5ms, performance1.00; gzip login236715≤245760, dashboard283016≤286720, CSS24129≤24576bytes.
- The earlier missing-metric checker weakness remains a tooling follow-up. For this release, all three reports were explicitly checked for finite numerical performance/LCP/CLS/TBT values **before** running the maintained budget checker. Never accept null/undefined/absent metrics as a valid three-run pass. Earlier242ms TBT evidence remains recorded; a later valid pass does not establish its cause or a code fix.
- Existing dependencies were used; no new clean npm ci or remote CI result is claimed. P8 hosted/runtime/recovery/device gates and the existing editor opener-focus follow-up remain open. No new repository/tag, push, hosted SQL or archive. The historical0.17.3 bundle is not silently updated by a local source release.

Ignored local evidence: reports/release-0180/verification.json, retained Lighthouse/Worker reports, .cache/release-0180 logs and screenshots. Preview serves the final0.18.0 build; installed clients may still need the existing explicit Update app flow after finishing/cancelling an open form. No forced reload/data reset was added.
