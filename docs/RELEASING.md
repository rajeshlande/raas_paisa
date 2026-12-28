# Versioning and releases

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

Current application version: **0.19.8**. The owner selected Cloudflare-only build/deployment **after** GitHub quality and protected production approval. A non-force release-ref handoff replaces GitHub uploads, manual target workflows and the local deployment shortcut. The guarded native publisher verifies exact source, approved quality evidence and invocation; see the current [cutover guide](DEPLOYMENT.md). GitHub test builds remain non-publishing. The owner approved **28 December 2026 as the release-history label**, not today's date. Earlier entries below are historical and their old deployment commands are superseded; neither settings changes nor hosted success are implied by this patch.

Previous v0.19.4 corrected suite routing and five obsolete payment-method dialog checks. The owner pushed d7c4770 and supplied a Chromium result of648pass/2fail: fractional dropdown overflow at768px and a missing wealth card after create. The original CI trace/snapshot was not supplied, so the newly reproduced delayed-focus hazard is not asserted as conclusively proving that remote wealth failure's exact interleaving.

Previous v0.19.3 corrected mobile/PWA navigation assertions and removed scheduled Dependabot configuration. Owner-supplied terminal output subsequently verified source commit088a60a on main and successful authenticated cleanup: automatic security updates disabled, no open bot PRs or dependabot branches remaining, local backup refs and a receipt retained; vulnerability-alert settings and merged history unchanged. Those GitHub operations were run by the owner, not this workspace.

Previous v0.19.2 converted remaining entry/edit pop-ups into normal screens while preserving financial boundaries and confirmations. Its transfer commit8ae0f67 was subsequently pushed by the owner; the recorded local test evidence is not a claim that its full remote CI passed.

Previous v0.19.1 redesigned Settings for mobile/desktop while retaining existing preferences, safeguards and Configuration ownership. Its approved history label and verification record remain unchanged.

Previous v0.19.0 introduced separate account lending/borrowing and canonical schema1.4.0/rev5. Its approved history label and verification record remain intact. This Settings patch makes no SQL change.

Previous v0.18.1 patch made real account entry the public default and removed demo entry links without deleting/importing local financial data; its owner-approved21December2026 label is preserved.

Previous release context (v0.18.0): The owner explicitly authorized release of features008/009/010 and approved **21 December 2026 as the release-history label**, not a claim about today. The earlier release hold is lifted; historical entries and date-order safeguards are unchanged. One controlled minor bump consumed the pending notes; `release:verify` now checks an empty Unreleased state. This is a local release only, not a Git tag, remote release, deployment or hosted database operation. Version 0.2.0 was the first formally recorded release in this workspace. `0.1.0` is an **undated baseline** of the existing project; it is not a backdated Git tag or a claim that a hosted release occurred.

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

Follow [DEPLOYMENT.md](DEPLOYMENT.md) before creating the repository or enabling deployment. At that historical release, the quality workflow was reusable and credential-free and deployment was manual/default-branch/protected-environment only. The v0.19.5 follow-up below adds an explicitly owner-authorized protected production job after successful main-push quality checks. `deploy:cloudflare` now requires `--env staging|production --confirm`, owner-set approval and scoped account credentials; production also requires reviewed release-gate approval. That command performs hosted writes when explicitly enabled later; it is never part of a normal build; since v0.19.5 it is also used by the authorized successful-main-push production job. Runtime settings are separately configured on each Worker and preserved with `keep_vars`. No remote repository, tag, provider configuration or deployment was created by preparing these files.

## v0.18.0 local release verification record

This is a retained release-operation record; the [main tracker](IMPLEMENTATION-TRACKER.md) remains the only progress/status authority. The owner lifted the prior hold and explicitly approved21December2026 as a history label, not a statement of today. One controlled minor bump combined features008/009/010; earlier release entries are preserved and Unreleased notes are empty.

- Final production/PWA/OpenNext staging-target Worker build and local Wrangler dry-run pass. No upload/deployment was performed. Local Worker smoke6 and synthetic-account Worker8 pass; these are not hosted Supabase/Auth acceptance.
- Default suite attempt: **623 passed,1 worker exited viaSIGKILL** out of624. Entire affected account-wealth-database suite rerun: **30 passed**. Do not turn these into a claim of one all-green624-case run, change timeouts or suppress the failure.
- Full mobile WebKit **104**, local account HTTP/UI **74**, all tool fixtures **48**, final-build UI/version/offline smoke **16** pass. Type/schema/release/deployment-config/docs/scoped-format checks pass; schema1.3.0/rev4 is unchanged.
- Final three-run lab and payload budgets pass unchanged: medianLCP954.93ms, CLS0, TBT44.5ms, performance1.00; gzip login236715≤245760, dashboard283016≤286720, CSS24129≤24576bytes.
- The earlier missing-metric checker weakness remains a tooling follow-up. For this release, all three reports were explicitly checked for finite numerical performance/LCP/CLS/TBT values **before** running the maintained budget checker. Never accept null/undefined/absent metrics as a valid three-run pass. Earlier242ms TBT evidence remains recorded; a later valid pass does not establish its cause or a code fix.
- Existing dependencies were used; no new clean npm ci or remote CI result is claimed. P8 hosted/runtime/recovery/device gates and the existing editor opener-focus follow-up remain open. No new repository/tag, push, hosted SQL or archive. The historical0.17.3 bundle is not silently updated by a local source release.

Ignored local evidence: reports/release-0180/verification.json, retained Lighthouse/Worker reports, .cache/release-0180 logs and screenshots. Preview serves the final0.18.0 build; installed clients may still need the existing explicit Update app flow after finishing/cancelling an open form. No forced reload/data reset was added.

## v0.18.1 local account-entry verification record

- Production account-entry redirects/setup/storage-preservation:11 Chromium +11 WebKit checks pass.
- Retained demo components:74 focused Chromium +8 WebKit PWA checks pass, using an isolated loopback-only fixture generated under ignored `.cache/legacy-demo-test-app`. No production route, runtime toggle or deployed demo harness exists. This preserves old component regression coverage rather than deleting/skipping its suites. Test-only route/PWA snapshots live under `tests/fixtures/legacy-demo`; the fixture host was stopped after testing.
- Configured HTTP/browser gateway76 checks, unconfigured Worker6, configured synthetic Worker8 and tool fixtures53 pass. Gateway doubles are not live Supabase/RLS certification.
- Production/PWA/OpenNext staging-target build, local Wrangler dry-run52 assets (7014.05KiB/gzip1451.94KiB), typecheck, schema1.3.0/rev4, docs, release and deployment configuration checks pass. No dependency versions or Node22 build/CI policy changed. Production PWA6b8ea4385147d032 has43 static assets and zero navigation precache routes.
- Three independently validated finite lab samples pass unchanged numerical caps for **unconfigured account-entry redirects only**: medianLCP1111.64ms,CLS0,TBT32.49ms,performance1.00; gzipJS213874/245760 for login alias and231380/286720 for dashboard alias, CSS24129/24576. These no longer measure the retained demo dashboard and do not certify authenticated account performance or establish an optimization. The historical incomplete-sample checker follow-up is not fixed here.
- An initial parallel build/browser run timed out while memory pressure was observed (root cause not proven); serial production entry rerun passes11. An obsolete install-help copy assertion, a raw streamed-HTML link assertion and a new test's API-context/cookie assumption were corrected; final affected suites above pass. Two existing account palette tests now verify the account entry instead of clicking a removed demo button. No production auth bypass, timeouts or financial validation was relaxed.
- Full default suite, clean dependency installation, remote CI, hosted email/Auth/database, intended-environment recovery and physical devices were not rerun/certified by this patch. P8 remains Blocked7of8. Current local preview intentionally shows setup without runtime credentials. Existing live deployment is not changed by local verification.
- Durable ignored evidence: `reports/real-account-entry/verification.json`, logs, lab samples, budgets and Worker reports. No new bundle/archive was generated by this request.

## v0.19.0 local personal lending release verification record

- **Scope:** [PERSONAL-LOANS.md](PERSONAL-LOANS.md), feature012 requirements/plan/tasks and sole implementation tracker. Interest-free separate ledger, exact partial repayments/settlement, history-preserving void, revision-guarded corrections/no-history deletion and stable-ID uncertain-save recovery. No contact access/messages/demo import/offline queue or automatic transaction/budget/net-worth updates.
- **Release:** one controlled minor0.18.1→0.19.0, empty Unreleased, synchronized package/lock/history/generated changelog. Owner approved21December2026 as a history label after the date conflict, not as today's date; session verification/completion date7December2026. No earlier history/guard was rewritten.
- **Node26.14.0 final verification:**88account HTTP/browser (12lending +76existing),22policy/database/installer,53tool,11Chromium +11WebKit entry,6unconfigured Worker +8synthetic-account Worker pass; OpenNext staging build, TypeScript, schema1.4.0/rev5 checksums, release verifier, deployment configuration, docs/index/local-links and scoped formatting pass. New lending guide required updating the exact-guide-count fixture25→26; all53tools passed after correction. Earlier failed overlap and test-assumption attempts remain in local evidence, not suppressed or presented as the final passing run.
- **Performance:**3finite-metric lab samples on unconfigured entry aliases, medianLCP1073.52ms/CLS0/TBT21.5ms/performance1.00; original gzip caps login213887/245760, dashboard alias231707/286720, CSS24129/24576bytes pass. No numeric budget relaxed; not authenticated workspace/lending, field or real-device certification. Manual finite validation protects this run; the older incomplete-sample checker follow-up remains open.
- **Environment and limits:** existing dependencies, not a fresh successful clean install. Existing app/CI Node22 engine configuration unchanged. PGlite fixtures use synthetic Auth and a serialized session, not actual Supabase/Auth/PostgREST or multi-connection/hosted security certification. Generated database.types.ts unchanged; reviewed RPC overlay is explicitly manual. No new full default-suite, remoteCI/email/security/recovery/manual-device certification. P8 remains Blocked7of8.
- **No remote operations:** no Git initialization/commit/push/tag/remote release, deployment, hosted SQL or archive. Local3000preview runs final0.19.0 with intentionally unconfigured Supabase. Separately authorized hosted schema1.4.0/rev5 activation and runtime configuration remain owner actions; steps1–4 are unchanged.
- **Evidence:** ignored reports/personal-loans/verification.json, current-lighthouse.json, performance-budgets.json and Worker reports; local personal-loans-0190 logs outside tracked source. See the sole tracker for progress rather than treating this evidence record as a second phase tracker.

## v0.19.1 local responsive Settings verification record

- **Scope and release:** feature013 [implementation/verification](specs/013-responsive-settings/convergence.md); sole tracker owns completion. Controlled compatible patch0.19.0→0.19.1, empty Unreleased and synchronized package/lock/history/generated changelog. Owner selected21December2026 as a history label, not today's date; session completion7December2026. No earlier history or release-order safeguard changed.
- **Node26.14.0 evidence:**97account HTTP/browser including9new responsive/no-write checks,47Chromium +47WebKit retained shared Settings/theme/PWA before release preparation, final11Chromium +11WebKit entry,53tools and6+8local Worker smoke pass. Production/PWA/OpenNext build, type/schema/release/docs/deployment/scoped-format and staging dry-run gates pass. The actual loopback fixtures are test-only, stopped afterward; no public demo entry restoration.
- **Original performance caps:**3finite samples on unconfigured entry aliases, medianLCP1063.25ms/CLS0/TBT35.67ms/performance1.00; gzip login215048/245760, dashboard alias232753/286720 and CSS24129/24576bytes pass. Not authenticated Settings/workspace/real-device performance; no claimed optimization or relaxed cap. Historical finite-sample-checker weakness remains a follow-up; manual validation protected this run.
- **Preserved boundaries:** account online-only/no queued financial writes; no automatic demo import/deletion, financial/backend/schema/auth changes. All existing palette/mode controls, storage failure behavior, recovery/reset/install safeguards and About/history remain reachable. New appearance example uses illustration constants, never account financial state.
- **Limits/no remote actions:** no full default-suite, clean dependency install, hosted Auth/security/recovery/email/physical-device/remoteCI certification. Existing app/CI Node22 engine configuration unchanged. P8 remains Blocked7of8. No Git initialization/commit/push/tag/deployment/hosted SQL/archive. Final3000preview is deliberately unconfigured for Supabase. Ignored reports/settings-redesign/verification.json, screenshots and external local settings-redesign logs record evidence.


## v0.19.2 normal entry screens verification record

- **Scope:** category/subcategory/payment-method add and rename, plus account-loan create/edit/repayment, now render as separate normal document-flow screens rather than dialogs. Back/Cancel, explicit existing Add/Save actions, title/heading focus and focus/scroll return are provided. Existing short archive/restore/delete/void and setup-review confirmations remain modal. Existing transaction, budget and wealth screens remain nonmodal and are not rewritten.
- **Preserved behavior:** shared mutation handlers, exact integer-paise lending arithmetic, validation, revision/conflict guards, stable draft IDs and explicit saved-state recovery, offline-account write restrictions and demo separation. Underlying workspace remains mounted but hidden and inert; command palette is suppressed while a screen is open. Forms retain PWA draft-protection markers; pending writes/reviews block Back/Cancel. New configuration screen history contains only an ephemeral screen marker, not financial field values. Loan screens retain their existing navigation owner.
- **Node26.14.0 evidence:** production/PWA build and typecheck; final97 synthetic-account HTTP/browser cases (after34 focused cases); 63 retained-component Chromium cases; 6 focused WebKit cases; final11 Chromium account-entry cases; 53 tool tests; schema/docs/deployment configuration checks pass. The new screen checks cover all three configuration editor types at320/1440 in light/dark, explicit saves, no-write cancellation, focus/Back behavior, hidden workspace landmarks, keyboard palette blocking and scoped Axe checks. Lending coverage includes create/edit/partial repayment/void/delete, offline/conflict retention and pending/lost-response safeguards. Initial test selector and post-save-wait mistakes were corrected rather than loosening assertions. An earlier combined account run was interrupted under workspace memory pressure and is not counted as a full pass.
- **Performance:** original payload/lab caps pass with3 explicitly finite samples on unconfigured entry aliases: medianLCP1089.79ms/CLS0/TBT45.76ms/performance1.00; gzip login215048/245760, dashboard alias232773/286720 and CSS24129/24576bytes. Not authenticated workspace/field/device certification; no limits relaxed.
- **Release:** one controlled compatible patch0.19.1→0.19.2; owner again approved21December2026 as a history label, not the session date7December2026. Prior release records/order guards preserved. Package/lock/history/generated changelog synchronized, Unreleased empty.
- **Limits:** synthetic gateway/PGlite is not hosted Supabase Auth/PostgREST certification. No new actual-stack type generation, physical-device/manual assistive-technology/hosted security/email/recovery or remoteCI certification. Existing app/CI Node22 engines unchanged; verification used26.14.0, with its existing engine-range warning on dependency installation. P8 remains Blocked7of8 in the sole implementation tracker. This patch changes no schema payload; main0.18.0→this handoff still includes the previously prepared lending schema1.4.0/rev5, which requires separate owner review before any live SQL.
- **Transfer:** original source workspace still has no Git repository. The requested bundle is created in a disposable clone descended from remote main a030e15, with a clearly labelled workspace-transfer author, excluding dependencies/build output, credentials and local evidence. It does not delete or merge Dependabot branches. Download/import/push instructions and exact bundle provenance are outside the project. No authenticated remote push/tag/release/deployment/hosted SQL is performed here.

## v0.19.3 mobile CI correction and manual dependency policy

- **Cause/fix:** remote v0.19.2 mobile-WebKit CI passed117/119 and timed out only at320/390px waiting for the retired payment-method Close dialog control. The retained PWA responsive test now asserts the normal screen/title, absence of a dialog, explicit Back, screen unmount and Configuration return. Existing320/390/768px, overflow, touch target and original timeout coverage remain; no application behavior or financial handler changed.
- **Additional test synchronization:** an intermediate v0.19.3 rebuild exposed a separate320px keyboard-setup race (118/119): mobile-navigation teardown could restore opener focus during keyboard editor activation. Retained taxonomy setup now waits for that dialog to unmount, including hidden exit content. The focused check passed10 consecutive repeats; no production navigation code or timeout was changed.
- **Dependency policy:** remove .github/dependabot.yml for scheduled npm/Actions updates and add a CI assertion against either YAML spelling. SECURITY.md and deployment guidance describe owner-reviewed manual updates, retained vulnerability alerts and separately authenticated disabling of automatic security-update PRs. Dependency versions and engine/CI settings remain unchanged. Human branches, merged bot commits and security alerts are not removed by this patch.
- **Verification:** final rebuilt v0.19.3 passes119/119 mobile-WebKit and19/19 Chromium (11account-entry +8PWA) checks on Node26.14.0. An earlier pre-release full119-case pass is retained separately. This includes both previously failing phone widths.54/54 tool fixtures pass, including the new manual-update-policy assertion. Final production/PWA build and type/schema/release/docs checks pass and are recorded in the sole tracker; local test success does not certify the next remote CI run.
- **Release:** one controlled patch0.19.2→0.19.3; owner explicitly approved reusing21December2026 as a release-history label, not today's date. Prior entries and ordering safeguards retained; Unreleased empty and metadata synchronized. No schema payload, storage migration or runtime dependency upgrade.
- **Remote cleanup boundary:** GitHub authenticated operations are unavailable in this session; public API requests also hit a rate limit. Read-only Git inspection found five dependabot/ branches. A separate local helper is prepared for an authenticated owner: plan first, verify remote configuration removal/admin access/bot-only signed commits, disable automatic security-update PRs while leaving alerts unchanged, preserve local backup refs, close verified bot PRs and delete only verified bot-only branches with exact-SHA leases. It refuses human/unverified/protected/moved branches and records partial actions. Seven local-only mocked helper checks pass; no actual setting, PR or branch cleanup is claimed here. The v0.19.3 bundle/import steps and cleanup helper are outside the project.
- **Limits:** existing dependencies, not a new clean install. No new full default Chromium/account/Worker/performance rerun is claimed for a test/config/docs-only fix. No hosted Supabase, manual physical-device/assistive-technology, remoteCI-success or deployment certification. P8 remains Blocked7of8. Repository authentication, actual cleanup, the new source push, remote CI and any later release/deployment remain separate owner actions.


## v0.19.4 Chromium CI suite routing and payment-method checks

- **Attached failure evidence:** the Chromium job checked out088a60a/v0.19.3 and discovered747 tests;102 failed.97 failures came from eight gateway-backed account/API spec files incorrectly collected by the retained-demo project on port3001. The remaining five were four dark-appearance widths and one saved-payment-draft test still expecting a payment-method dialog.
- **Routing fix:** Playwright project-level testIgnore replaces its root value rather than extending it. Reuse the backend exclusion array in the retained-demo project alongside entry exclusions. Default discovery now contains650 tests (11public-account-entry +639retained), and the unchanged dedicated backend config still discovers all97 account/API cases on port3002 with its gateway runner. The workflow continues to run both suites; no account case is dropped from its proper suite.
- **Regression and screen checks:** three tool tests invoke actual --list JSON discovery for Chromium/backend/mobile, verify all eight account files remain covered, protect public-entry/demo separation and verify the existing backend CI invocation. Chromium CI runs this guard before build. Appearance at320/390/768/1440px now asserts the payment-method screen/heading/no-dialog, audits it and returns through Back with opener-focus restoration. Saved-payment-draft coverage asserts the normal screen, explicit save, saved row, screen unmount and subsequent update activation. Existing Axe/layout checks, timeouts and retries are unchanged; no production UI or financial handler changed.
- **Default-suite verification:** all650 unique default cases have passing evidence, but not in one uninterrupted run. The first broad run completed604 passes and was stopped after repeated in-memory database worker interruptions/stalls under the sandbox’s2GB memory limit (610attempted, six marked failed,40not reached). All101 database/schema cases then passed in51 fresh-process batches of at most two tests with a local-only256MB Node heap cap. Identity reconciliation confirms650/650 unique cases covered and none missing; the interrupted run is not relabelled as a full pass. No shipping CI resource setting, retry or timeout changed.
- **Other local verification:**97/97 dedicated account/API checks pass. 119/119 mobile-WebKit cases pass in one uninterrupted run. Production/PWA build, typecheck,57tool checks, release/schema/docs/deployment configuration pass on Node26.14.0; engine and CI Node22 metadata remain unchanged. Schema1.4.0/rev5 and runtime dependency versions are unchanged.
- **Release and limits:** one controlled patch0.19.3→0.19.4 with an owner-approved27December2026 history label, empty Unreleased and preserved earlier history/order guards. Existing installed dependencies, not a new clean npm ci. No new Worker/performance/hosted/manual-device certification unless separately recorded. Source transfer is local only; no authenticated push, bot cleanup, tag, GitHub release, deployment or hosted SQL. P8 remains Blocked7of8 in the sole tracker.


## v0.19.5 CI viewport/focus corrections and authorized production automation

- **Evidence and diagnosis:** the owner supplied v0.19.4 Chromium648pass/2fail at d7c4770. The dropdown failure was reproduced exactly at740.15625px with end-aligned scrolling. Fifteen natural repeats of each original failing test happened to pass locally, demonstrating intermittency rather than disproving the remote result. A deterministic delayed-frame test separately proved that wealth entry autofocus could steal focus from a balance control. The remote wealth snapshot/trace was not supplied, so the exact remote input interleaving remains unproven; no claim of a conclusive forensic cause is made.
- **Corrections:** searchable popup scroll-margin-block8px provides a real inset for fractional scroll rounding while retaining exact viewport assertions. Deferred wealth form focus now leaves an already active form control alone; financial command/validation/amount/revision logic is unchanged. New forced-scroll and delayed-focus tests failed on the old build and pass on the corrected build. The retained create helper also asserts name/balance before Save. Chromium/mobile/backend retain failure traces and screenshots for future diagnosis, with unchanged timeout/retry settings.
- **Workflow:** the owner explicitly selected existing Workers (not Pages), automatic production after successful main-push quality, and28December2026 as the new history label. quality.yml appends a protected production deploy job needing chromium, worker and mobile-webkit; it runs only for a main push with main still the default branch. No duplicate quality run is added. deploy.yml retains manual staging/production with typed DEPLOY, full reusable quality and shared per-target concurrency. Both pin github.sha and use the guarded helper; known stale/unreadable source fails closed before build or upload. No changes to release-acceptance flags, environment reviewers, credentials, schema activation or provider account settings are made here.
- **Deployment safety tests:** updated policy fixtures require the push trigger, all three needs, main-only condition, pinned checkout, production environment, shared non-cancelling concurrency and both approval variables.21deployment tests include6 local-only subprocess-flow cases: successful guarded order, token-free build, stale-before-build/changed-during-build/wrong-checkout/API failure/build failure/missing-gate refusal. Synthetic tokens and local command doubles only; no hosted deployment integration is claimed. Official actionlint1.7.7 archive checksum verified; both workflows lint cleanly.
- **Verification:**124targeted Chromium,97dedicated account/API,119mobile-WebKit,4additional focused WebKit and40consecutive focused Chromium checks (10each of both original failures and both new regressions) pass on Node26.14.0.66tools include the21deployment checks. Production/PWA and OpenNext staging builds, local staging dry-run (no upload),6unconfigured +8synthetic-account Worker smoke, build-safety, typecheck, release/schema/docs/deployment configuration and scoped formatting pass. Both workflows pass actionlint. This is not a new full652-case default pass; earlier v0.19.4 partitioned evidence and the owner's648pass/2fail run remain historical.
- **Performance:** original payload/lab caps pass with3explicitly finite unconfigured-entry Lighthouse samples; medianLCP1104.32ms, CLS0, TBT51.11ms, performance1.00. Gzip login215048/245760bytes, dashboard alias232770/286720 and CSS24138/24576. Not authenticated workspace/field/device performance; no limit relaxed. A final Next/PWA rebuild restored the standalone preview after the local Worker checks; final11account-entry checks and all handoff gates pass after that rebuild.
- **Release and limits:** one compatible patch0.19.4→0.19.5, owner-approved28December2026 history label (not today), empty Unreleased and prior history preserved. Existing dependencies, unchanged Node22 app/CI metadata and canonical schema1.4.0/rev5. No fresh clean dependency install, hosted Auth/security/manual-device/remoteCI-success or deployed-provider certification. P8 remains Blocked7of8. Source transfer preparation uses a separate clone; no authenticated GitHub push, provider deployment, SQL, tag or GitHub release is performed here. A later owner source push enables the explicitly authorized production job only when all checks and configured environment/acceptance gates permit it.


## v0.19.6 — toolchain warning cleanup

- **Owner scope:** move both project and CI to Node 26.14.0; use the approved 2026-12-28 release-history label, not today's date. Preserve prior release entries and canonical schema 1.4.0/revision 5. This is warning cleanup, not a new feature phase or hosted acceptance.
- **Corrections:** synchronize `.node-version` and package/lock engines; retain all five workflow consumers of the runtime pin. Approve only the exact locked esbuild/workerd installer versions with installer-content checks. Resolve both Next workspace roots from the config directory, keeping the retained fixture's dependency-root override. Replace official checkout/setup-node/upload-artifact actions with reviewed immutable v6 revisions declaring their own Node 24 runtime, independently of the application's Node 26 pin. Quality, source, environment and release gates are retained.
- **Retained warnings:** Next's middleware deprecation remains visible because the locked Cloudflare adapter labels Node middleware experimental/not officially maintained; Edge refresh and private headers are preserved. Wrangler's transitive development dependency node-domexception remains deprecated; no forced major override, app import, metadata editing or log suppression. See [warning causes and safe handling](DEPLOYMENT.md#toolchain-warnings-and-troubleshooting).
- **Local verification on Node 26.14.0:** 73 tool checks pass, including seven toolchain checks (five fail as expected against the old source). Actual build with a temporary unrelated parent lockfile passes without root warning; that file was removed. Production/PWA and OpenNext staging builds, no-upload Wrangler dry-run, build-safety, six unconfigured and eight synthetic-account local Worker checks pass. Chromium entry/search/wealth 40/40, dedicated account/API 97/97, mobile-WebKit 119/119 and four focused WebKit regressions pass without retries or weakened assertions/timeouts. Original payload/Lighthouse budgets pass with three explicitly finite unconfigured-entry samples; not field/authenticated/device performance. Typecheck, release/schema/docs/deployment policy, scoped format and actionlint pass. No new full 652-case default Chromium pass is claimed.
- **Install evidence limit:** three unconstrained/effectively unconstrained installation attempts were killed with exit 137 under this 2 GB host limit (one attempted preload had not activated). Successful actual npm-ci verification used offline/no-audit mode and a local-only extraction concurrency limit of two plus a 512 MB JS heap; tarball/integrity, script-approval and lifecycle behavior remained enabled. No unreviewed install scripts remain. The limiter is not a repository, CI or handoff input; subsequent application checks run without it. This is not an ordinary unrestricted npm-ci/Windows rerun or a fresh vulnerability-audit certification. No npm dependency versions changed.
- **Remote evidence and deferred failure:** owner pushed 7c7c6c8. Its public [quality run 52238321357](https://github.com/rajeshlande/raas_paisa/actions/runs/52238321357) records successful chromium, worker and mobile-webkit jobs, followed by failed production deployment. Public annotations reveal only exit code 1 and an action-runtime warning; detailed log access returned 403. Owner explicitly selected warning cleanup only, deferring the actual deployment error until a redacted failed-step log is supplied. This patch does not claim to fix or bypass it. A later owner push triggers the existing guarded production path and may encounter the unresolved failure again. No authenticated push/tag/release, provider deployment, credential/approval change or hosted SQL was performed here. **P8 remains Blocked, 7 of 8**; the tracker remains the only phase-status authority.


## v0.19.7 — single-pipeline deployment operations

- **Owner decision and scope:** although Pages migration was initially requested, the owner selected **simplify deployment; keep Workers** and **quality-gated GitHub Actions**. Retain the existing Next.js/OpenNext server app, auth/API boundaries and guarded manual staging/production fallback. Use the explicitly approved 2026-12-28 history label, not today's date. No Pages project, new publisher, workflow-trigger change, app rewrite, dependency upgrade, runtime/schema change or domain cutover was introduced.
- **Implementation:** the shared deployment helper collects all four required production setting problems in one redacted diagnostic, distinguishes GitHub environment variables from secrets and names the correct target/checklist. Single-line token-format validation rejects whitespace/control/non-token characters, quoted/JSON credentials and Bearer-prefixed strings before any source/build/upload subprocess. No supplied values are interpolated into these configuration diagnostics. The helper does not silently trim/repair credentials or infer/write approval values; formatting acceptance is not provider authentication or scope certification.
- **Operational simplification:** the top of the deployment guide is the canonical single-pipeline checklist. Distinguish owner-managed GitHub deployment credentials/approvals from Worker Supabase/runtime settings; disable competing provider-native Git publishers without deleting live Workers/settings/domains. Keep all three quality jobs, protected environments, source-SHA checks before/after token-free build, shared target concurrency and manual typed confirmation unchanged.
- **Verification:** 78 tool tests pass, including 26 deployment policy/subprocess cases. Four new regression groups fail against the old implementation and pass with the fix; tests cover multi-error diagnostics, malformed/synthetic tokens, no secret echo and zero subprocess calls on invalid settings. Typecheck, release/schema/docs/deployment checks, scoped Prettier and workflow actionlint pass. Actual production/PWA + OpenNext staging builds, no-upload Wrangler staging dry-run, four build-safety checks and local Worker six unconfigured + eight synthetic-account checks pass. Final rebuilt Chromium account-entry smoke passes 11/11. No new full default/mobile/dedicated-account/performance run is claimed for this operational patch; earlier v0.19.6 results remain historical. No fresh dependency installation was attempted or certified.
- **Hosted evidence boundary:** the owner reports a successful v0.19.6 GitHub production deployment after correcting hosted settings. That is owner-supplied operational evidence, not an independently inspected account or completion of P8. Public build/deploy logs alone do not certify Auth recovery, owner isolation, recovery procedures, device/assistive-technology or other external gates. **P8 remains Blocked, 7 of 8**, pending evidence in the sole tracker. This patch performs no authenticated GitHub/provider action, push/tag/release, credential/approval modification, hosted deployment or SQL; a later owner push uses the existing authorized protected pipeline.


## v0.19.8 — Cloudflare-only publishing after GitHub quality

- **Owner scope:** the owner explicitly selected Cloudflare-side build/deploy **after quality checks** and requested removal of other publishing ways. This supersedes v0.19.7's GitHub publisher/manual fallback. The existing three quality job bodies are byte-identical; they still build/test without provider credentials. Only main pushes can promote; PRs cannot. No Pages migration, app/auth/financial API rewrite, SQL, runtime/domain change or dependency-version upgrade. The owner explicitly approved the 2026-12-28 release-history label, not today's date.
- **One lane:** the protected production job validates exact approvals/configuration, then non-force updates `cloudflare-production` to the tested current main SHA. GitHub does not install/build/upload in this job, uses only a provider **read** credential and waits for the native outcome. Cloudflare alone installs/builds/deploys production using its own upload token. Remove the manual target workflow, reusable deployment entry and old local deployment shortcut/helper; keep staging configuration/resources for no-upload test isolation. Native failure recovery retries the same guarded native build, not another publisher.
- **Fail-closed checks:** aggregate redacted configuration errors; reject malformed credentials; inspect current main, approved ref, checkout, native SHA/UUID/repository/commands, single exact trigger and active native builds. Independently inspect all three successful same-SHA GitHub jobs, a successful protected production-authorization step and started handoff step. Strip conventional credentials from install/build children and GitHub/read-only credentials from upload; consume an invocation-bound completed-build stamp before upload. Check current main again after metadata reads immediately before returning to upload. GitHub serializes until provider completion and blocks the next different release if an orphaned native build is still active. These are source/race checks, not an atomic provider-wide lock or sandbox against account administrators.
- **Operator/tooling setup:** the deployment guide replaces conflicting current instructions with the release-branch bootstrap/cutover, all exact variable/secret locations, Node26.14.0/npm11.21.3 selection, guarded `SKIP_DEPENDENCY_INSTALL=1`, least-privilege read access, branch/environment protection and recovery rules. Add `packageManager: npm@11.21.3` for Cloudflare's otherwise older npm default; lockfile dependency records and exact installer approvals are unchanged. Hosted configuration is an owner action, not something applied by source.
- **Verification:** **89 tool tests**, including **37 deployment policy/orchestration/CLI refusal cases**, pass. Deterministic doubles test no-write authorization, non-force exact-SHA promotion, repeat observation without another trigger, native waiting/failure/timeout, missing quality/approval evidence, settings/token redaction, stale source at each boundary, orphaned/overlapping builds, credential-free install/build, failed/cached/invocation-mismatched stamps and one-use upload. Real final OpenNext production and staging builds + both explicit no-upload Wrangler dry-runs, four build-safety checks, six local unconfigured + eight synthetic-account Worker checks, standard production/PWA build and **11 rebuilt Chromium account-entry checks** pass under Node26.14.0. Release/schema/docs/deployment/type/scoped-Prettier/actionlint checks pass. The earlier setup-node expected-count assertion was corrected from five to four after the obsolete manual workflow was removed; no retained job pin/assertion was weakened.
- **Limits and hosted acceptance:** no new fresh npm-ci, full default/mobile/dedicated-account/performance or Windows execution result is claimed. Install orchestration is tested with doubles; real Worker artifacts use already installed dependencies. Native webhook delivery, first release-ref update across workflow edits, effective protected rules, provider Node/npm image, read/upload token scopes and live native API metadata require the first owner-operated hosted run. No authenticated push, provider settings/token/approval modification, tag/release, remote deployment, domain action or hosted SQL was performed. Owner-reported v0.19.6 upload success is historical, not acceptance of this cutover. **P8 remains Blocked, 7 of 8**, with no external criteria newly marked complete.
