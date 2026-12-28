# GitHub → Cloudflare Workers + Supabase


## Quick setup: single deployment pipeline

**Current owner decision (v0.19.7): keep Workers + quality-gated GitHub Actions. Do not migrate this application to Pages.** Next.js server rendering, HttpOnly session refresh and finance API routes remain on the existing OpenNext Worker. This section is the canonical operator checklist; later historical records are evidence, not extra deployment pipelines.

```text
Push main → Chromium + Worker + mobile-WebKit quality jobs
          → protected production environment / required approvals
          → validate all deployment settings (no values logged)
          → verify tested SHA is still current
          → OpenNext build without provider/GitHub tokens
          → recheck current SHA → explicitly deploy production Worker
```

### 1. Use one publisher, not two

- Production Worker: **raas-paisa**. Staging Worker: **raas-paisa-staging**.
- In each affected Cloudflare Worker's **Settings → Builds / Git integration**, disable/disconnect automatic provider-native Git builds that compete with this GitHub pipeline. Labels may vary. **Keep the Worker, domains, bindings, runtime variables and secrets.** This is an owner dashboard action; no provider settings were changed here.
- There is no Pages framework preset, output directory or separate `npx wrangler deploy` command to enter for this setup. The guarded helper invokes matching OpenNext **build** and **deploy** with an explicit target. Plain `npm run build` is a Next/PWA build, not an OpenNext bundle.
- Existing source revision checks, shared per-target concurrency, all three required quality jobs, production reviewers, release gates and the manual fallback remain intact. No new publication trigger or automatic approval was added.

### 2. Configure GitHub Environments, once per target

In repository **Settings → Environments → production**, configure these exact names. For manual staging, configure the corresponding **staging** environment separately.

| Name | Location | Required value / decision |
| --- | --- | --- |
| DEPLOYMENT_APPROVED | Environment **variable** | Exact `true` only after explicitly authorizing that deployment target. |
| RELEASE_GATES_APPROVED | Environment **variable**, production only | Exact `true` only after actual owner-reviewed production acceptance. Passing CI or a completed upload does not establish P8 acceptance. Leave unset when incomplete. |
| CLOUDFLARE_ACCOUNT_ID | Environment **variable** | Intended account's 32-character hexadecimal **Account ID**; not Zone ID, Worker name, token or URL. |
| CLOUDFLARE_API_TOKEN | Environment **secret** | Only the scoped Workers token's single-line value, for the same account. No JSON, quotes, spaces, line breaks, `Bearer` prefix or copied CLI command. Never paste it into chat/logs. |
| NEXT_PUBLIC_SITE_URL | Optional environment **variable** | Verified HTTPS public origin for build-time metadata; not runtime backend configuration. |

A secret and a variable with the same name are not interchangeable: the workflow reads the first four through their specified `vars`/`secrets` contexts. Preserve existing branch/reviewer protections. The built-in read-only GitHub token handles source checks; do not create another personal token. Approval values are never inferred, defaulted or written by the helper.

The preflight reports **all** invalid/missing deployment settings together, using field names and remediation only. It rejects malformed token text before any source/build/upload subprocess. It does not trim or silently repair credentials. A syntactically accepted token is **not** proof of validity, account access or sufficient scope; only the provider can verify those. Native provider errors may still contain sensitive data: do not share raw logs, and rotate credentials that may have been exposed.

### 3. Keep runtime configuration separate

On **each Worker**, review `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`, never a service-role/secret key) and `APP_ORIGIN` (exact public HTTPS origin without path/query/fragment). These stay server-side. Match the intended domain and Supabase Auth callback/recovery allowlist, and verify actual schema adoption separately. This patch performs no SQL or hosted migration. Do not change a working domain while simplifying CI, and do not cache private account/API responses.

### 4. Publish and verify

Use the project **Node 26.14.0** pin. Push reviewed source to main; inspect the run for that exact commit. All three quality jobs must pass before **Deploy verified main to Cloudflare Workers** is eligible. Required environment reviewers may still pause it. Check the actual production Worker version and app origin afterward; no hosted result is inferred from local tests.

For a settings-only correction, save the appropriate environment variable/secret and **Re-run failed jobs** if that revision is still current. No new code commit is needed. If main advanced, use the newer revision's successful run; never force a stale deployment or change approval values just to make a run green.

For staging/manual recovery, open **Manual Cloudflare Workers deployment**, choose staging or production and type **DEPLOY** after review. Full quality, target-specific approval/credentials and source checks still apply; production also requires release acceptance. Do not use a direct upload to bypass those gates.

If local `npm ci` runs out of memory, preserve the error and use a fresh command-scoped cache/low-concurrency diagnostic rather than deleting the lockfile, globally changing npm, disabling verification or pushing manually. The owner's v0.19.6 Windows logs showed a successful fresh-cache install followed by a cached retry heap failure; this does not prove a universal cache-corruption diagnosis. Installation robustness is not changed by this patch.

---

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

**Repository preparation originated in v0.12.3.** Current local follow-up evidence is in [P8 readiness review](P8-READINESS-REVIEW.md); this does not imply remote CI or deployment. The owner selected **Workers**, not Pages, to preserve Next.js server-side authentication, route handlers and the separate demo/account architecture. The owner subsequently authorized automatic production deployment from successful main-push quality runs in v0.19.5. This is workflow preparation, not a verified hosted deployment or production-readiness certificate. Current phase status and external gates remain in [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md).

## What is prepared

- `wrangler.jsonc`: explicit staging (`raas-paisa-staging`) and production (`raas-paisa`) Workers, matching self-reference bindings, Node compatibility, preserved dashboard runtime variables and platform query-string redaction. No account IDs, domains or Supabase credentials are committed.
- Account/API paths run through the Worker before static assets. Exact-path asset handling prevents HTML normalization bypassing middleware. `public/_headers` gives versioned public scripts immutable caching while the service worker stays no-store. Existing Next.js account/API private/no-store headers and PWA exclusions remain.
- `.github/workflows/quality.yml`: Chromium/default/HTTP/performance, mobile-WebKit and local Worker build/dry-run/smoke jobs on pushes/PRs and as a reusable workflow. Those three test jobs remain credential-free. A separate **deploy-production** job runs only after all three succeed for a push to main while main is the default branch. It checks out the exact tested SHA and uses the protected production environment; PRs, tags, other branches and manual reusable-workflow calls do not auto-deploy.
- `.github/workflows/deploy.yml`: retained manual/default-branch staging or production deployment with typed `DEPLOY` confirmation and full reusable quality jobs. Its deploy job shares per-target concurrency with automatic deployment. No SQL migration or hosted type-generation job exists.
- `deploy:cloudflare`: refuses an implicit/unknown target or missing approval/credentials. Production additionally requires owner-reviewed release-gate approval. It builds without the Cloudflare or GitHub tokens, rechecks the current default-branch SHA before build and immediately before upload in CI, then invokes OpenNext deployment for the selected target. **This command performs hosted writes after a qualifying push or explicit manual run when the required environment is configured and approved.** It was not executed against a provider here.
- Environment/key/dump/build ignores, empty `.env.example`/`.dev.vars.example`, a PR checklist, private security-reporting guidance and an owner-reviewed manual dependency-update policy (no scheduled Dependabot proposals). No license or Git author identity is invented.

## Local dependency/middleware remediation — 0.17.2

The known build-chain Terser advisory is resolved with a narrowly scoped minifier override; only Terser changed from5.46.0 to5.51.4. Full and production-only local audits report zero advisories at verification time. The OpenNext adapter was not downgraded. Run `npm run test:build-safety` **after building** to check both installed/locked resolution and the compiled Edge middleware manifest.

Account refresh uses default-Edge `middleware.ts`, avoiding the adapter's experimental Node Proxy path. The Next filename deprecation warning remains a documented maintenance tradeoff; application pages/APIs stay Node runtime. CI now runs the build-safety tests and both `test:worker` (unconfigured boundary) and `test:worker:account` (loopback synthetic Auth gateway). Neither is hosted Auth certification or deployment. Follow [external acceptance](P8-EXTERNAL-ACCEPTANCE.md) for the owner-approved gates still missing.

## 1. Review the existing repository — owner action

The owner previously reported pushing the project to **`rajeshlande/raas_paisa`**. This sandbox has no root Git metadata. The v0.19.5 investigation read the public workflow files at the owner-supplied d7c4770 revision; it did not authenticate to inspect environment secrets/protection settings, or execute hosted workflows. Work from your existing reviewed checkout; **do not reinitialize it, create a replacement remote or force-push** based on this guide. Confirm the intended repository before any later owner-authorized push. No source ZIP accompanies this handoff; prior external ZIPs were removed at the user's request and must not be recreated automatically.

Before an authorized commit, inspect `git status --short --ignored`, `git diff --stat` and `git diff --check` in that existing checkout. Review staged content for credentials/private data; `.gitignore` alone is not a content audit. Generated `reports/` and `screenshots/` evidence is excluded from Git/source archives and preserved separately as described in [EVIDENCE.md](EVIDENCE.md). Build outputs, caches, environment files and dumps are excluded too. Generated `public/sw.js`/`offline.html` are recreated by the production build; keep the lockfile and use `npm ci` under the pinned Node version.

Review the following controls in the actual repository; local YAML/policy checks cannot prove they are enabled:

1. Enable Actions, dependency alerts and private vulnerability reporting. Protect the default branch with required PR review and quality jobs; restrict bypasses. Review action version pins/dependency updates under your security policy. Dependabot version-update configuration is removed. Disable automatic security-update PRs in GitHub settings separately, while retaining vulnerability alerts for manual review. Do not auto-merge dependency updates.
2. Create or review GitHub **Environments** named exactly `staging` and `production`. Configure allowed deployment branches, required reviewers and prevent-self-review where the repository plan supports them. **The YAML cannot create these protections.** Typed `DEPLOY` confirmation on the manual path does not replace environment protection or security review. Automatic deployment still waits for required environment reviewers; for fully unattended deployment, the owner must separately decide whether that protection is appropriate. This patch does not remove reviewers or attest to release acceptance.
3. Review remote CI results against the intended source commit before approving a deployment. The supplied v0.19.4 Chromium output was648pass/2fail, not a passing release gate. Actual branch protection, environment settings and the other job outcomes remain unverified in this workspace.

No commit, tag, push or repository setting change was performed here.

## 2. Configure each environment — owner action, not performed here

### GitHub environment settings

| Name                     | Kind                          | Value / purpose                                                                                                                                                                                                              |
| ------------------------ | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`   | Environment secret            | A real least-privilege Workers deployment token, scoped to the intended account/resources. Do not use a global API key or put this in code/build vars.                                                                       |
| `CLOUDFLARE_ACCOUNT_ID`  | Environment variable          | Actual intended Cloudflare account ID. The deploy guard validates its shape, not ownership or scope.                                                                                                                         |
| `DEPLOYMENT_APPROVED`    | Environment variable          | Leave unset until the owner deliberately authorizes this target; exact value `true` enables the guarded command.                                                                                                             |
| `RELEASE_GATES_APPROVED` | Environment variable          | **Production only:** leave unset until required hosted/security/recovery/device acceptance is reviewed and evidenced. Exact `true` is an operator attestation, not an automated certificate. Do not set merely to bypass P8. |
| `NEXT_PUBLIC_SITE_URL`   | Optional environment variable | Verified HTTPS public origin for build-time canonical/social metadata. Public by design, never a key/token. Set independently per target if used.                                                                            |

The deployment token is supplied only to the protected deployment step, not PR/test jobs or the application. The helper removes it and the read-only GitHub token from the build subprocess. `GH_TOKEN` is supplied from the built-in `${{ github.token }}` only for read-only source checks; do not create another personal token for that purpose. CI does not need any Supabase key or database password. Secret/service-role keys must never be browser/app runtime credentials.

### Cloudflare runtime settings — separately on BOTH Workers

Create/bootstrap the intended Worker names through your Cloudflare account, review plan/resource limits, then configure runtime variables/secrets for each target. If renaming a Worker, update its matching `WORKER_SELF_REFERENCE` service value too. No R2/KV/database cache or custom domain is provisioned by these files.

| Runtime name               | Required value                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`             | The intended environment’s actual HTTPS Supabase project origin                             |
| `SUPABASE_PUBLISHABLE_KEY` | Its modern **`sb_publishable_…`** key; never `sb_secret_…`, service-role or legacy JWT keys |
| `APP_ORIGIN`               | Exact HTTPS browser origin serving this Worker; no path, query or fragment                  |

Use encrypted Worker secrets for these settings if desired; the publishable key is not a privileged secret, but this app intentionally uses server-only settings. Dashboard runtime settings are kept by `keep_vars: true`. Staging and production need their own settings; do not assume environment variables inherit. Build-only values do not configure a deployed runtime.

For explicit owner-controlled CLI setup, Wrangler can prompt without putting values into command history:

```sh
# HOSTED WRITES — run later only after selecting/authorizing the intended account.
npx --no-install wrangler secret put SUPABASE_URL --env staging
npx --no-install wrangler secret put SUPABASE_PUBLISHABLE_KEY --env staging
npx --no-install wrangler secret put APP_ORIGIN --env staging
# Repeat deliberately with --env production only when appropriate.
```

Do not put real values in `.env.example`, `.dev.vars.example`, Wrangler `vars`, PRs, logs or chat. If all three account settings are absent the app intentionally leaves cloud accounts disabled; the separate browser-local demo still runs. Partial/invalid settings fail closed. Secrets entered in the Cloudflare dashboard are not a substitute for testing the resulting Auth/origin behavior.

### Supabase — separately reviewed setup

Prefer separate disposable development/staging and production projects. In the intended project, review and apply the **entire `supabase/schema.sql`** as the project administrator, after the backup/adoption review in [supabase/README.md](../supabase/README.md). The current source expects **1.4.0 / revision5**, including separate lending; review actual hosted adoption before approving production. This workflow never applies or upgrades the database. Never run archive SQL, `db reset`, `db push`, edit applied payloads or put an administrator key in the app. Nothing in GitHub Actions applies hosted SQL.

Set the actual Auth Site URL and allowed redirect URLs to the exact authorized origin. Include the app’s confirmation callback `/api/auth/callback` and recovery callback `/api/auth/callback?flow=recovery` at that origin; verify the provider’s actual redirect matching rather than allowing broad wildcards. Configure SMTP/provider policy, email confirmation and rate limits. Test real confirmation/recovery/PKCE, refresh/expiry/revocation, cookies/origin checks and two-owner data isolation through the deployed Worker. Do not treat email/password login against the earlier local stack as proof these hosted flows work.

Do not enable a CDN **Cache Everything** rule on `/account`, `/account/*` or `/api/*`. Verify private/no-store/CDN behavior from the intended public hostname, not just localhost. Review logging retention/access and do not log cookies, authorization headers, financial bodies or callback codes. Query redaction reduces one exposure path; it is not a complete logging audit.

## 3. Verify locally before enabling deployment

Prerequisites: **Node 26.14.0**, pinned in `.node-version` and used by all CI/deployment jobs (package accepts Node 26.14+ within 26), npm dependencies and Chromium for browser tests.

```sh
npm ci
npm run release:verify
npm run db:schema:check
npm run check:deployment
npm run test:deployment
npm run typecheck
npm run build:cloudflare -- --env staging
# Local bundling only: exits without upload, deployment or cloud credentials.
npx --no-install wrangler deploy --dry-run --env staging --outdir .cache/worker-dry-run
npm run test:worker
```

`test:worker` starts a short-lived local workerd process on loopback port 8788, without cloud credentials. It deliberately requires absent account settings/local secret files and verifies the **unconfigured** public/account boundary, private finance API/callback failure, PWA worker identity and immutable public assets. It stops its subprocess group afterward. It does not test hosted Auth or configure Supabase. Use the separate documented [P8-LOCAL-STACK.md](P8-LOCAL-STACK.md) for disposable real Supabase verification.

The default Chromium suite expects an unconfigured production Next server on port 3000; HTTP fixtures use separate local ports. Worker smoke is not a replacement for those checks. CI runs both job groups without provider credentials.

Clean-checkout PWA builds require the maintained `pwa/offline.html` source. `tools/build-pwa.mjs` recreates both ignored outputs, `public/offline.html` and `public/sw.js`; never rely on an old local copy. `npm run test:pwa-build` uses clean temporary fixtures and runs in all three quality jobs. A missing precache resource makes worker installation fail, so `navigator.serviceWorker.ready` may never resolve. Check the worker registration/install error and every precache URL rather than increasing test timeouts or allowing incomplete offline caches.

When investigating a supplied CI log, record its commit SHA and workflow commands. A 468-test run with the old taxonomy-upgrade helper does not match the current 589-test workspace. Local passing tests are not proof that the tested remote revision is fixed or that a new remote run succeeded.

**Runtime acceptance still required:** local 0.17.2 replaced the experimental Node Proxy path with compiled default-Edge middleware. Next’s middleware-filename deprecation remains a documented compatibility tradeoff. Local Worker checks do not waive intended-environment Auth/runtime acceptance; do not bypass session verification or convert this app to a static Pages export.

## 4. Automatic production and retained manual deployment

### One-time owner setup before enabling production

Review the outstanding hosted/security/recovery/device gates first. In **GitHub repository Settings → Environments → production**, configure the intended branch/reviewer protections and the existing settings table above:

- Environment secret `CLOUDFLARE_API_TOKEN`: a scoped **Workers** deployment token for the intended account, not a Pages-only token. Never post its value in chat or logs.
- Environment variable `CLOUDFLARE_ACCOUNT_ID`: actual32-hex account ID.
- Environment variable `DEPLOYMENT_APPROVED`: exact `true` after deliberately authorizing production deployment.
- Environment variable `RELEASE_GATES_APPROVED`: exact `true` **only after the owner reviews and accepts the required production gates**. Green local CI alone is not that acceptance; do not set it merely to get past a guard.
- Optional `NEXT_PUBLIC_SITE_URL`: intended HTTPS production origin for build-time public metadata. Worker runtime `APP_ORIGIN`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` remain separately configured and preserved by keep_vars.

These settings were not inspected or changed here. No authenticated GitHub/Cloudflare connector was available. A source fix cannot supply missing credentials or create environment protections. P8 remains Blocked in the sole tracker; this workflow does not certify it.

### What happens after pushing main

1. **UI quality and performance** runs the existing chromium, worker and mobile-webkit jobs for that exact commit.
2. Only if all three succeed does **Deploy verified main to Cloudflare Workers** become eligible. No duplicate full quality run is introduced.
3. The protected production environment releases its scoped credentials/approval variables. If reviewers are configured, the job waits for their approval; this is not a workflow failure.
4. The job checks out github.sha, installs the lockfile, and invokes the same guarded helper with the production target. The helper verifies both local HEAD and current GitHub default-branch HEAD against that SHA before building and immediately before upload. Unreadable API state or a newer main commit refuses upload; wait for the new commit's successful run rather than forcing the old one.
5. Verify the Cloudflare **Workers & Pages → raas-paisa Worker** deployment and the intended production origin. The selected platform is Workers, so it will not appear as a new Pages deployment. Use one deployment writer for this Worker: if provider-native Git builds or another pipeline already targets it, review that separately rather than running competing publishers. No provider build integration was inspected or changed here.

Manual and automatic production jobs share cloudflare-deploy-production concurrency with cancel-in-progress=false. This serializes deployments; source checks catch stale queued/building runs. The remote ref check and provider upload are separate operations, not an atomic cross-provider transaction. A push arriving after the last check must be handled by its own quality/deployment run; do not claim transactional rollback or hosted acceptance from these guards.

### Manual staging or production

1. On the repository default branch, open **Actions → Manual Cloudflare Workers deployment → Run workflow**.
2. Select staging or production and type **DEPLOY**. The reusable quality jobs must pass; automatic production is skipped for this manual event.
3. Approve the selected environment as configured. Its own credentials/approval variables and production release gate, if applicable, are still required. Both paths pin/recheck source revisions and preserve runtime variables.

The workflow rebuilds the selected source separately per target; it does not promote a certified immutable staging artifact automatically, create a Git tag/release or apply database SQL. Manual local deployment still uses explicit credentials/approvals:

```sh
# ACTUAL HOSTED DEPLOYMENT: run only after authorizing the target and gates.
npm run deploy:cloudflare -- --env staging --confirm
# Production also requires owner-reviewed RELEASE_GATES_APPROVED=true.
```

No credentials or approval variables were enabled and no hosted deployment command was executed here.

### If deployment does not start or is blocked

- Failed quality job: fix that failure; deployment is intentionally skipped. Check downloadable traces/screenshots under the existing quality artifacts.
- No deploy-production job on an older commit: the automatic path starts only after the v0.19.5 workflow changes are pushed. The former deploy.yml workflow was manual-only.
- PR/tag/other branch: no automatic production deployment by design. Main must still be the default branch.
- Waiting for approval: review the production Environment protection settings; do not remove them automatically.
- Missing approval/token/account ID: configure the exact production Environment names above after owner review, rather than weakening the helper.
- Default branch advanced: allow the newest main revision's checks/deploy job to complete. Do not force an older run.
- Worker uploaded but account setup remains disabled: check the Worker runtime settings, APP_ORIGIN/Auth redirects and separately reviewed schema adoption. NEXT_PUBLIC_SITE_URL alone does not configure runtime accounts.

## Rollback and recovery

- Record the deployed commit, Worker version and schema ledger before changes. Use the provider’s reviewed previous-Worker-version rollback procedure if appropriate; previous code must remain compatible with the actual current schema and account formats. This workflow does not automate or certify rollback.
- Never delete schema ledger entries, run an unreviewed down-migration or restore stale demo manifests to undo a UI deployment. Schema history is append-only. A Worker rollback is not a database restore.
- The earlier same-cluster logical restore drill is limited evidence. Define encrypted/retained backups, an isolated intended-environment restore, reconciliation and recovery objectives before production approval.
- Installed PWAs can retain an earlier shell until the existing update prompt is accepted. Finish drafts before reload. Do not clear user storage to force an update; verify account/API cache bypass and offline-demo separation after rollback too.

## Sources and handoff evidence

- [Cloudflare Next.js hosting distinction](https://developers.cloudflare.com/pages/framework-guides/nextjs/)
- [Cloudflare GitHub Actions deployment](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
- [OpenNext environment variables and runtime settings](https://opennext.js.org/cloudflare/howtos/env-vars)
- [OpenNext existing-app setup](https://opennext.js.org/cloudflare/get-started)

These references informed the prepared configuration, not permission to change a provider account. Local verification evidence is in `reports/github-readiness/verification.json` and accompanying logs. No remote CI run, repository push, Supabase hosted migration, Cloudflare account setup, deployment or full P8 completion is claimed.


## Toolchain warnings and troubleshooting

v0.19.6 moves the project and every existing `setup-node` job to **Node 26.14.0** through `.node-version`; package/lock engines now accept `>=26.14.0 <27`. Use `node --version` before installing. Earlier Node 22 records elsewhere or in historical reviews remain evidence of those earlier executions, not current setup instructions.

| Message in the owner's v0.19.5 Windows log | Cause and resolution |
| --- | --- |
| `EBADENGINE`, required Node 22/current Node 26 | Fixed by the explicitly approved Node 26 migration. Do not set `engine-strict=false` to hide a mismatch. |
| Install scripts not covered by `allowScripts` | v0.19.6 approves **only** `esbuild@0.28.2` and `workerd@1.20261208.1`. Their locked postinstall scripts select/install and validate platform binaries; if optional binaries are missing they can use npm/registry download fallbacks. These scripts execute code, so this is a deliberate narrow trust decision, not a claim that dependencies are harmless. No `--all`, wildcard approval, disable-security setting or blanket script suppression was added. Future versions need fresh review; the toolchain test detects stale approvals. |
| Next ignored a lockfile above the Git checkout | Explicit Turbopack and output-tracing roots now resolve from `next.config.ts`, not the current working directory or ancestor lockfiles. **Do not delete** an unrelated `C:\Users\Rajesh\package-lock.json`. The retained test-only fixture explicitly shares the parent root for its dependency symlink. |
| `middleware` convention deprecated; use `proxy` | Intentionally remains visible. The locked `@opennextjs/cloudflare@1.21.0` labels Node middleware experimental/not officially maintained, whereas the tested account refresh remains in compiled Edge middleware. Do not run the suggested canary codemod or rename this authentication boundary solely to remove the warning. Revisit after supported adapter migration and account/Worker acceptance. |
| GitHub warns actions target deprecated Node 20 | Official checkout/setup-node/upload-artifact actions now use reviewed v6 commit pins (their own runtime is Node 24). This is separate from the application Node 26 pin. No forced-runtime or insecure-node override was added. |
| `node-domexception@1.0.0` deprecated | Remains a transitive development-tool warning: `wrangler → cloudflare@5.2.0 → formdata-node@4.4.1 → node-domexception@1.0.0`. No application import was added. Do not force an untested major override, edit the lockfile's deprecation metadata or silence all npm warnings. Review upstream-compatible updates separately. |
| npm funding notice / zero vulnerabilities | Informational at that install, not a failing check or a security certification. |

With the bundled npm used for this patch, `npm install-scripts ls` should report no unreviewed install scripts after `npm ci`. Policy keys are exact versions, and the lockfile retains resolved URLs/integrities. This setting is npm-version-dependent; it is not an independent package sandbox or a replacement for lockfile/release review. Normal installation still requires network access to configured registries and may execute the two approved binary installers.

`npm ci`, the production build and the local Worker bundle/smokes must pass before treating this migration as verified. A local Next build alone does not exercise the Workerd runtime. No warning cleanup approves hosted activation, skips quality jobs, changes protected environments or runs hosted SQL. P8 status remains solely in the implementation tracker.

Action revisions reviewed for this patch: [checkout](https://github.com/actions/checkout/commit/d23441a48e516b6c34aea4fa41551a30e30af803), [setup-node](https://github.com/actions/setup-node/commit/249970729cb0ef3589644e2896645e5dc5ba9c38), [upload-artifact](https://github.com/actions/upload-artifact/commit/b7c566a772e6b6bfb58ed0dc250532a479d7789f). Their exact `action.yml` files declare Node 24. Keep future action updates owner-reviewed; pinning does not certify all upstream code. Hosted Ubuntu runners, existing cache inputs, artifact retention and read-only permissions are retained.
