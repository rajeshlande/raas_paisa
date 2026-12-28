# P8 local readiness review

## Current CI follow-up — 0.17.3

The owner supplied a remote test log with **447 passed / 21 failed**, not a build-stage error. Thirteen failures wait for service-worker readiness; eight involve older taxonomy/wealth UI assertions. The log's 468-case total and taxonomy helper differ from this workspace's 589-case suite. Its exact remote commit and workflow commands remain unknown; no remote rerun or success is claimed.

Local diagnosis found a concrete clean-checkout defect: `/offline.html` was a required precache entry and an ignored generated file, but the PWA build generated only `sw.js`. A clean fixture reproduced a successful build with the required offline page absent. The existing local page masked this defect. Failed all-or-nothing precaching can leave `navigator.serviceWorker.ready` pending; this explains a failure mechanism, not proof of the exact remote run's root cause.

The build now copies maintained `pwa/offline.html` into `public/offline.html` every time. Four clean-fixture regression tests cover generation, stale-file replacement, missing-source failure and resolved/public-only precache paths. All three quality jobs run `test:pwa-build`. Cache privacy, atomic installation, financial storage and application behavior are unchanged; no test timeout, assertion or safeguard is weakened.

Final **0.17.3** verification under Node **22.24.0**:

- Fresh production/Worker build passed after **both** generated public files were moved out of the way; offline output exactly matches maintained source, including in the Worker asset bundle. This is an output-clean rebuild using recovered local dependencies, not a new successful clean `npm ci`.
- **4 PWA clean-fixture tests**, **4 build-safety**, **11 deployment**, **12 release-tool** and **5 documentation** tests pass. Type/schema/release/deployment/docs and scoped formatting checks pass.
- **21 focused current-code Chromium cases** pass across the supplied failure areas, including offline persistence/privacy, current retained-taxonomy responsive cases and independent wealth. These are current equivalents, not proof of running the exact older failed revision.
- **8 WebKit PWA cases**, **6 unconfigured Worker checks** and **8 synthetic-account Worker checks** pass. Browser automation and synthetic accounts do not certify real devices or hosted Auth.
- Final precache HTTP check: **66 resources return 200**, worker content matches the generated file, correct JavaScript MIME and root scope. No timeouts/assertions were weakened and no precache failures were ignored.
- No fresh full 589-case run, remote CI rerun, clean dependency installation, hosted connection, deployment, SQL application or physical-device acceptance is claimed. The remote commit/workflow mismatch and the eight original UI failures at that remote revision remain unverified.

Evidence: ignored `reports/ci-failure-review/verification.json`, `reports/ci-failure-review/precache-final.json` and `.cache/ci-failure-review/` logs. The release retains the previously owner-supplied **21 December 2026 release-date label**; this is not an independently established remote execution date. Existing external gates remain not run; the main tracker still owns phase status.

## Prior local remediation — 0.17.2

User selected **local fixes first**, not hosted actions. Local changes resolve the known dependency and experimental Node-middleware-path findings; the final 0.17.2 Worker build, both dependency audits and local runtime checks pass. The historical 0.17.1 report below remains unchanged evidence of what was open then, not current unresolved dependency status.

- **Patched dependency:** scoped `@node-minify/terser` → `terser` override pins 5.51.4. Lockfile comparison changes only `node_modules/terser`, previously 5.46.0; adapter and other dependency versions remain unchanged. Both full and production-only audits now report zero advisories. No forced downgrade. The resolved package must match the override and lockfile in regression tests.
- **Middleware compatibility:** account refresh moved from Node-only `proxy.ts` to default-Edge `middleware.ts`. Node pages/APIs are not moved to Edge. Compiled middleware manifest and configured workerd checks confirm the Edge path, SSR, refreshed request/response cookies (including obsolete chunk clearing), private headers, cross-origin rejection and logout.
- **Remaining maintenance tradeoff:** Next16 deprecates the middleware filename. The standard convention is retained deliberately to avoid the adapter's experimental Node Proxy path; no warnings are silenced. Do not automatically rename it back before adapter support changes. An initial explicit `runtime: "edge"` attempt was rejected by Next16's page-runtime parser; the supported default middleware runtime is used and verified in compiled output instead.
- **CI/regressions:** `test:build-safety` runs after builds; Worker jobs run the unconfigured and new synthetic-account smoke tools. These do not connect to hosted services or establish real Supabase correctness.
- **External work prepared, not performed:** [owner-led acceptance worksheet](P8-EXTERNAL-ACCEPTANCE.md) provides exact authorization prerequisites, hosted Auth/runtime/security checks, backup/restore reconciliation and physical-device/manual-accessibility cases. All external outcomes remain **not run**. P8 status stays in the tracker.

Sources reviewed for this implementation: [OpenNext supported features](https://opennext.js.org/cloudflare), which distinguishes middleware from experimental Node middleware, and [Next Proxy convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy), which documents the middleware filename deprecation. Local installed adapter/Next source and compiled outputs were checked rather than assuming a filename rename alone proved the runtime.

### Final 0.17.2 local verification

All final commands use pinned **Node 22.24.0**. The fresh OpenNext staging-target build succeeds with compiled Edge middleware and without the experimental Node-middleware warning. The Next middleware filename deprecation remains intentionally visible.

| Check                                                            | Final result and boundary                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full and production-only dependency audits                       | **0 advisories** in each; point-in-time public-advisory checks, not complete security certification.                                                                                                                                                                                                                                               |
| Minifier/compiled Edge build-safety                              | **4 passed**, including installed wrapper resolution and functional minification.                                                                                                                                                                                                                                                                  |
| Unconfigured local workerd                                       | **6 passed** against the final build.                                                                                                                                                                                                                                                                                                              |
| Synthetic-account local workerd                                  | **8 passed** against the final build; refresh, obsolete chunk clearing, SSR, cookie attributes, private headers, origin rejection and logout. Not real Supabase or hosted evidence.                                                                                                                                                                |
| Default Chromium/policy/embedded-database suite                  | **588 passed, 1 interrupted** out of 589: the test worker received SIGKILL during the wealth metadata case, with no assertion failure reported for that case. All **30 wealth-database tests passed** in the subsequent isolated rerun. This is not a single all-green 589-case execution; embedded PGlite is not hosted PostgreSQL certification. |
| Account HTTP/UI gateway suite                                    | **72 passed**, synthetic local fixture only.                                                                                                                                                                                                                                                                                                       |
| Mobile WebKit suite                                              | Final full rerun **69 passed**. Initial run **68 passed / 1 failed** waiting for the dashboard heading before the pending-update case began; retained in the original log, not hidden or counted as a pass. No assertions/timeouts were weakened. Not physical Safari/device acceptance.                                                           |
| Original payload and synthetic mobile lab budgets                | Pass unchanged: login JS **234806/245760 B**, dashboard JS **281170/286720 B**, CSS **24064/24576 B**. Fresh three-run medians: **LCP 914.68 ms / TBT 98 ms / CLS 0 / performance 99**. Local simulation, not field/device evidence.                                                                                                               |
| Deployment / docs / type-generation-tool / release-tool fixtures | **11 / 5 / 6 / 12 passed**. Type-generation fixtures do not verify actual database type parity.                                                                                                                                                                                                                                                    |
| Type/schema/release/deployment/docs checks                       | Pass; schema **1.3.0 / revision 4** unchanged; docs index **25 guides**, **81 documents**, **275 local links**.                                                                                                                                                                                                                                    |

**Installation caveat:** clean `npm ci` attempts stalled and left incomplete dependencies in this approximately 2 GB sandbox. A subsequent bounded attempt was killed; no successful clean-install result is claimed. Local dependencies were recovered by serial extraction of **485 applicable lockfile packages**, with registry sources, lockfile integrity and exact package versions checked; bundled children came from their verified parent archives. Lifecycle scripts were not run by that recovery. The unchanged CI `npm ci` gate must still succeed in a clean runner before remote acceptance. The recovery script/logs are ignored sandbox artifacts, not a replacement project installer or a lockfile change. The final build/audits/runtime tests above ran after this recovery.

**Evidence:** ignored `reports/p8-remediation/verification.json`, `reports/p8-remediation/` and `.cache/p8-remediation/` contain the final-version account Worker report, audit JSON, build and regression logs. `reports/cloudflare-smoke.json` contains the final unconfigured Worker report. Historical reports below are not relabelled as current.

## Historical 0.17.1 readiness review

**Review label: 21 December 2026 (user-supplied date correction).** Review-only patch handoff: **0.17.1**, following the UI implementation in 0.17.0. This is evidence and next-gate guidance, **not P8 completion or production approval**. The [implementation tracker](IMPLEMENTATION-TRACKER.md) is the sole roadmap-progress source.

## Authorization and boundaries

The user selected “P8 readiness review”: review remaining blockers and complete safe local checks. No permission was given to connect to hosted services, initialize/push a repository, deploy a Worker, apply hosted SQL, reset data or recreate ZIPs. None of those operations was performed. Application finance/UI logic, SQL payloads and project dependency versions remain unchanged by this review.

## Current versus historical evidence

- **Current follow-up:** repository deployment-policy validation, type-generation-tool fixtures, dependency advisories, supported Node runtime, production/Worker builds, dry-run bundling and local unconfigured workerd smoke.
- **Retained 0.17.0 evidence:** full default suite 589 passed, configured mobile WebKit 69 passed and local account gateway HTTP/UI 72 passed. These were prior executions, not new runs for this review. They were run with the sandbox's then-active Node 24 runtime, discovered during this review to be outside the project's engine range. They remain actual results, not proof of a full rerun on pinned Node 22.
- **Retained 0.12.2 evidence:** [19-stage disposable real local Supabase verification](P8-LOCAL-STACK.md), generated database types, representative real Auth/PostgREST/RLS and concurrency, and same-cluster logical restore. Do not call this a fresh 0.17.1 real-stack run or a production restore test.
- **Unavailable now:** `docker`, `psql`, `pg_dump`, `pg_restore`, and `/var/run/docker.sock`. No stack was provisioned; no SQL/type-generation-against-a-database command was attempted. Tool-fixture tests are not generated-schema freshness checks.
- No local account environment files/settings were present in the checked standard locations. The preview/local Worker therefore tests the unconfigured account boundary, not a connected account service. This is not an exhaustive secret scan or a remote configuration inspection.

## Safe checks and findings

### Runtime baseline

`.node-version` pins **22.24.0**, consistent with package engines `>=22.19.0 <23`. The initially selected sandbox runtime was **24.24.0** (system Node was 20.20.2). An isolated Node **22.24.0** was installed outside the project for this review. Project dependencies and the lockfile dependency graph were not modified. Use the pinned version before `npm ci`, builds and quality jobs; CI already references `.node-version`.

### Deployment boundaries

- Repository deployment-policy fixtures: **10 passed**; type-generation-tool fixtures: **6 passed**. Final supported-runtime rechecks are retained with the release evidence.
- OpenNext staging-target build succeeds under pinned Node. Build warning: **Node.js middleware support on Cloudflare is experimental and not officially maintained by OpenNext maintainers.** Keep intended-runtime Auth/cookie/origin/private-route behavior as an explicit release gate, not waived by local login smoke.
- Wrangler **`deploy --dry-run`** bundles locally and exits without upload. It does not create/configure a Worker or certify account/resource/plan compatibility.
- Local workerd smoke: **6 passed** — public login, private unconfigured account rendering, fail-closed finance API/private cache headers, fail-closed callback/no external redirect, exact built service worker/no-store, and immutable public scripts. No real Auth session, email, hosted adapter or database was certified.
- [DEPLOYMENT.md](DEPLOYMENT.md) now starts from the owner-reported existing `rajeshlande/raas_paisa` checkout. Remote contents/settings/CI were not inspected. Removed automatic assumptions about a new repository/source ZIP and corrected the recovery-control path in historical handoff guidance.

### Dependency review — unresolved moderate build-chain finding

`npm audit --omit=dev --json` reports **0 advisories**. The full `npm audit --json` reports **4 moderate affected package records from one underlying advisory**, not four independent vulnerabilities:

- Advisory [GHSA-6jpm-p5cq-9q44](https://github.com/advisories/GHSA-6jpm-p5cq-9q44), “Terser: Input sourcemap sourcesContent leaks, revealing input source code,” npm-listed affected range `>=5.0.0 <5.51.3`.
- Installed `terser` **5.46.0**, reached through `@node-minify/terser` **10.5.0** → `@opennextjs/aws` **4.3.0** → `@opennextjs/cloudflare` **1.21.0**. The minifier wrapper pins the vulnerable Terser version exactly.
- npm's suggested automatic fix is a **semver-major adapter downgrade to 0.2.1**. It was **not applied**. No `npm audit fix --force`, transitive override, blind lockfile edit or dependency update was performed.
- Development/build-tool classification does **not** prove the deployed artifact is unaffected. Intended source-map generation/publication and build-output exposure require review. A clean production-only audit is not a waiver.
- Next safe remediation task: review a compatible maintained upstream adapter/minifier update, or deliberately review a narrowly scoped patched-transitive override; inspect the dependency diff and repeat production/Worker/runtime tests. Treat that as a separate implementation request rather than silently changing the build toolchain during this readiness review.

The audit is a point-in-time public-advisory check, not complete application/security/advisor certification. Raw JSON is retained under ignored local evidence, not a replacement for reviewing exposure and remediation.

## Final 0.17.1 verification under Node 22.24.0

| Check                                            | Result and limit                                                                                                                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Targeted Chromium/domain/database acceptance     | **26 passed**: audit improvements, PWA, built About/offline release notes and five P8 integrated reconciliation/owner-isolation/upgrade/scale cases. Not a new full 589-case run.         |
| Account HTTP/UI gateway smoke                    | **4 passed**: configuration/child save, hash reload/Back/Forward and independent loading/failure boundaries. Disposable gateway double, not real Supabase.                                |
| Configured WebKit PWA smoke                      | **8 passed**: cache policy, offline create/edit/reload, responsive entry and navigation. Not physical-device evidence.                                                                    |
| Local Worker runtime                             | **6 passed** against the fresh 0.17.1 OpenNext build; unconfigured account scope only.                                                                                                    |
| Deployment/type-generation/release tool fixtures | **10 + 6 + 12 passed**; type-generation fixtures do not inspect a running database.                                                                                                       |
| Documentation fixtures                           | **5 passed**; index now covers 24 guides.                                                                                                                                                 |
| Build/type/schema/release/layout/format          | Pass. Schema remains 1.3.0/revision 4; file checksum unchanged. No pending release notes.                                                                                                 |
| Original route payload caps                      | Login JS **234805/245760 B**, dashboard JS **281169/286720 B**, CSS **24064/24576 B**; unchanged caps.                                                                                    |
| Fresh synthetic mobile lab                       | Three-run median **LCP 970.10ms / TBT 95ms / CLS 0 / performance 99**; localhost simulation, not field/device results.                                                                    |
| Full dependency advisory scan                    | **Nonzero, intentionally unresolved:** one moderate underlying build-chain advisory across four package records. Production-only scan is zero. This is not an all-green security handoff. |

The scoped test counts total **77** across these named suites, with Worker stages shown as six checks, not multiplied by internal assertions. Prior broad-suite and real-stack counts above remain historical. The preview was rebuilt/restarted under pinned Node and its About/release notes show 0.17.1.

## Required owner/environment gates

The following evidence is still needed before the tracker can close P8:

1. **Intended hosted runtime and real Auth/email:** explicitly authorize an isolated staging target and accounts. Verify configured Workers/Supabase, real confirmation/recovery/PKCE, cookie/origin/private-cache behavior, session refresh/expiry/revocation, rate limits and adapter/middleware behavior. Do not paste secrets into chat or commit them.
2. **Security review:** resolve or explicitly review/remediate the build-chain advisory; review real grants/RLS/function exposure/search paths, advisors, dependencies and repository/deployment protections. Record finding ownership, remediation and retest, not merely “npm audit clean.”
3. **Backup/recovery:** agree retention, encryption, RPO/RTO and operators; take an approved backup and reconcile a restore into an authorized isolated intended-environment target. Prior same-cluster logical restore narrows the gap but does not certify this.
4. **Physical-device and manual accessibility:** agree actual Android/iPhone/desktop browsers and assistive technology. Retain installation, offline/update-with-draft, keyboard, zoom/contrast and screen-reader results. WebKit automation is not physical Safari certification.

An alternative next task is to provision a **new disposable local stack** explicitly for fresh real-stack/type checks. Its prerequisites are absent now, and doing so would still not close the hosted/device gates. No unavailable gate is reported as passing.

## Reproducible local commands

Under pinned Node, without hosted credentials:

```sh
node --version                    # must match .node-version
npm run check:deployment
npm run test:deployment
npm run test:db-types-tool
npm audit --omit=dev --json        # production dependency advisories only
npm audit --json                   # currently exits nonzero for the recorded build-chain advisory
npm run typecheck
npm run build:cloudflare -- --env staging
WRANGLER_SEND_METRICS=false npx --no-install wrangler deploy --dry-run --env staging --outdir .cache/worker-dry-run
npm run test:worker                # refuses configured environment/secret files
npm run release:verify
```

Do **not** remove `--dry-run` or substitute a hosted deployment as part of this local review. The old `deploy:cloudflare` shortcut is removed in v0.19.8; see the current [deployment guide](DEPLOYMENT.md). Read the Worker smoke guard before use. Real-stack/type-generation commands require the separately reviewed local-stack prerequisites and are intentionally absent from this runnable checklist.

## Evidence locations

- `reports/p8-readiness/` — current prerequisites, dependency audit JSON, final verification summary and copied execution logs.
- `reports/cloudflare-smoke.json` — latest six-check local Worker result, with application version and explicit unconfigured scope.
- Historical reports remain under `reports/p8-local-stack/` and `reports/audit-improvements/`; they are not relabelled as fresh results.

Reports/screenshots/build artifacts remain excluded from Git/source archives. Current phase status and completion decisions belong only to the main tracker.
