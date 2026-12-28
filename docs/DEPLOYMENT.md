# GitHub quality gate → Cloudflare Workers Builds

## Quick setup: single deployment pipeline

**Current owner decision, v0.19.8:** Cloudflare is the **only publisher**. A push to `main` runs the existing three GitHub quality jobs. After those jobs and the protected production approval, GitHub advances `cloudflare-production` to that exact commit. Cloudflare watches **that branch, not main**, installs/builds the application and deploys the existing **raas-paisa** Worker.

```text
Push main → Chromium + Worker + mobile-WebKit quality checks
          → GitHub protected production environment / required approvals
          → recheck exact tested/current main SHA + native configuration
          → fast-forward cloudflare-production (no app build/upload in this job)
          → Cloudflare guarded install + OpenNext production build
          → recheck SHA, GitHub quality/approval evidence and native invocation
          → Cloudflare guarded OpenNext production deployment
          → GitHub waits for native success/failure, not just branch acceptance
```

There is **no Pages migration**, static export, application rewrite, SQL change or domain cutover. GitHub quality jobs still build/test the application, including local Worker dry-runs; these are **not publishers** and receive no provider credential. Only the production handoff job has repository write permission. Local preview/build/smoke commands remain non-publishing.

**Removed:** the GitHub-side application build/upload job, manual staging/production deployment workflow, reusable deployment workflow entry and `deploy:cloudflare` local shortcut/helper. There is no alternate supported staging publisher, Deploy Hook, branch-to-main direct publisher or manual workflow. Existing staging Worker/config remain for local test isolation; deleting remote resources is not part of this change. Historical deployment instructions in older release records are superseded by this guide.

## 1. One-time safe cutover (owner dashboard/Git actions)

These settings are **not** applied by changing repository files. Do not claim this cutover complete until a real gated run succeeds. Keep the current live Worker, domains, runtime secrets/bindings and Supabase project intact throughout.

1. **Pause competing publishers first.** Disconnect old Cloudflare-native Git integrations for main and staging; remove any Pages/direct-upload automation/Deploy Hooks you previously configured for this application. Do not delete the Worker or domains. Stop/review old queued deployments. Disable the old manual deployment workflow in GitHub until the source update removes it. Remove the old `CLOUDFLARE_API_TOKEN` upload secret from **all GitHub environment/repository/organization scopes that supplied it**. Do not blindly revoke a token still used by another service: create/select a separate native build credential first. Old workflow reruns must no longer have a Worker-upload credential.
2. **Bootstrap the release branch at the known pushed v0.19.6 base**, while native Git integration is disconnected. From the existing clean checkout, first confirm origin/main is still the reviewed base. Do not overwrite an existing release branch or force-push it:

   ```bash
   git ls-remote --heads origin refs/heads/main refs/heads/cloudflare-production
   # Only if main is still 2b79aa7... and cloudflare-production does not exist:
   git push origin 2b79aa79e1d2c0d4d34f7a2a97d242f28d1e2cac:refs/heads/cloudflare-production
   ```

   This creates a pointer, not a new source commit. If the remote differs, stop and review a fresh bootstrap plan. Do not point the release branch at a new unapproved revision manually. The initial base lacks the new `cloudflare:build` script, so a connection-time build using the required new commands is expected to **fail without upload**. That is a temporary bootstrap failure, not a reason to substitute a direct Wrangler command.
3. Configure the **existing production Worker** as below: repository, release branch, exact commands, preview builds off, pinned tooling and required read-only credentials. Review/remove competing triggers and Deploy Hooks on the account. Configure GitHub environment settings and branch protections before approving anything.
4. Import/review/push the v0.19.8 source handoff. Main's three quality jobs must pass. Production reviewers can then approve the handoff job **only if the actual release gates are met**. It advances the older bootstrap branch normally, causing the first valid Cloudflare build. No force push is used.
5. Observe both the GitHub handoff job and native build history. Confirm that the exact approved commit deployed to **raas-paisa**, the existing domain still works and private/account responses are not cached. Upload success is not P8 acceptance.

If an installation emits an out-of-memory error, preserve its output and stop rather than deleting the lockfile, globally changing npm or bypassing checks. The prior Windows fresh-cache diagnostic remains command-scoped, not a universal cache-corruption fix.

## 2. Cloudflare production Worker settings

On **raas-paisa → Settings → Builds** (labels may vary):

| Setting | Required value |
| --- | --- |
| Repository | `rajeshlande/raas_paisa` through the Cloudflare GitHub App, limited to this repository |
| Production branch | **cloudflare-production**, never main |
| Root directory | Repository root (`/`) |
| Build command | **npm run cloudflare:build** |
| Deploy command | **npm run cloudflare:deploy** |
| Preview / non-production branch builds | **Disabled** |
| Production triggers | Exactly one, for cloudflare-production; no competing manual/API/Deploy Hook publisher |
| Watch paths | All files included, none excluded; do not suppress a release containing only metadata/docs |
| Build cache | May remain enabled; invocation-bound stamp prevents reuse of another build's completed output |
| API token selection | Cloudflare-side scoped Workers deployment credential for the intended account/Worker; never copied to GitHub |

Do not enter ordinary `npm run build`, raw `wrangler deploy`, version upload or a Pages output directory. The build wrapper performs `npm ci` followed by a token-free OpenNext build with explicit **production**. The deploy wrapper checks the same completed invocation and invokes OpenNext deploy with explicit **production**.

### Build variables / secrets (not runtime bindings)

| Name | Type | Value / purpose |
| --- | --- | --- |
| NODE_VERSION | Build variable | `26.14.0`, also pinned by `.node-version`; no silent fallback |
| SKIP_DEPENDENCY_INSTALL | Build variable | Exact **1**. Required: default automatic dependency installation must be off so the guard runs first and installation scripts do not inherit credentials. |
| CLOUDFLARE_ACCOUNT_ID | Build variable | Intended account's 32-hex Account ID; not Zone ID |
| CLOUDFLARE_WORKER_TAG | Build variable | Existing production Worker's immutable **32-hex tag**, not the name or build/trigger UUID |
| CLOUDFLARE_BUILDS_READ_TOKEN | Build secret | User-scoped, account-limited **Workers CI Read** / Builds read access; used only to inspect triggers/builds. The API also lists Workers Metadata Read-Only as an accepted read permission. Do not replace it with an upload/edit credential. |
| GITHUB_READ_TOKEN | Build secret | Repository-limited fine-grained token with **Contents: read** and **Actions: read** only (Metadata read implicit). Used to inspect current main/release refs and exact-SHA quality/successful authorization/started handoff evidence. No GitHub write access. |
| NEXT_PUBLIC_SITE_URL | Optional build variable | Verified existing HTTPS public origin for metadata; not backend runtime configuration |
| WRANGLER_SEND_METRICS | Optional build variable | `false` |

`packageManager: npm@11.21.3` selects the reviewed npm version in the Cloudflare image; Node's version alone does not select npm. The wrapper verifies the Node version and npm-run user agent before installation. Retain the existing exact `allowScripts` approvals and lockfile. A different provider tool image fails closed; do not weaken install policy to work around it.

Cloudflare injects `WORKERS_CI`, branch, SHA and build UUID; **do not override those system variables**. Select the native build API token using Cloudflare's build credential setting; its normal `CLOUDFLARE_API_TOKEN` value must be available to the deploy phase. Never put JSON, quotes, whitespace, `Bearer` or a CLI command in any token secret. Preflight reports invalid field names together without logging values or silently trimming them. Correct syntax does not certify provider permission.

### Worker tag and least-privilege read access

The Builds API identifies the existing Worker by its immutable **tag**, not `raas-paisa`. Obtain it through the account's Worker metadata/API using owner access; see the official references below. Do not invent a tag or use a trigger/build UUID. The same account/tag/read-token values are required by the GitHub production handoff and Cloudflare build guards.

Builds read access is separate from the **Cloudflare-side upload token**. Keep them separate and rotate at expiry. If the account UI/API does not offer the documented read permissions, stop and investigate rather than granting broad edit credentials automatically. The scripts only **GET** Cloudflare metadata; GitHub never calls a provider build-start, upload or deployment endpoint.

## 3. GitHub environment and branch protections

Repository **Settings → Environments → production**:

| Name | Location | Required value |
| --- | --- | --- |
| DEPLOYMENT_APPROVED | Environment variable | Exact `true` only after owner authorization of this target |
| RELEASE_GATES_APPROVED | Environment variable | Exact `true` only after actual reviewed production acceptance; CI or a previous upload does not satisfy P8 |
| CLOUDFLARE_ACCOUNT_ID | Environment variable | Same intended 32-hex account ID |
| CLOUDFLARE_WORKER_TAG | Environment variable | Same production Worker tag |
| CLOUDFLARE_BUILDS_READ_TOKEN | Environment secret | Same account-limited read-only Builds credential; **no Worker upload credential in GitHub** |

Retain required production reviewers and the main-only environment restriction. A protected environment without configured required reviewers does not create a human approval by itself. The handoff job receives the built-in short-lived `GITHUB_TOKEN` with `contents: write`; other jobs remain read-only. It changes only the reviewed release ref using a non-force GitHub API update. There is no custom GitHub write/PAT secret in the workflow and no persisted checkout credential.

Protect `main` with required reviews/quality checks. Protect `cloudflare-production` against direct human/other automation updates, deletion and force pushes; allow only the trusted GitHub Actions integration/reviewed administrators needed for the handoff. Account rule availability varies: review the effective ruleset, do not assume that a file in this repository enforces hosted permissions. Do **not** require the still-running promotion job itself to complete before permitting its release-ref update: that would create a circular gate. Never commit directly to the release branch; it is a pointer to an already reviewed main commit.

The Cloudflare guard independently checks all three successful exact-SHA jobs in the main-push quality workflow a **successfully completed production authorization/configuration step**, and a **started protected handoff step**, not merely a green aggregate badge. It also checks current main/release ref, local checkout, native build UUID/repository/commands, single trigger and other active Worker builds. Main is checked before/after the build and immediately before upload. These are fail-closed source checks, not an atomic provider-wide transaction or a security sandbox against account administrators who can replace scripts/settings.

## 4. Serialization, retries and failure handling

GitHub serializes the production handoff with `cancel-in-progress: false` and waits up to 30 minutes for the Cloudflare native outcome. A queued ref update is not reported as deployed. Existing active native builds block a different promotion, including after a cancelled/timed-out GitHub job. An overlapping native invocation refuses publication. This keeps the supported lane from intentionally starting overlapping uploads; no claim of a provider-wide atomic lock is made.

- **Missing configuration / permissions / API unavailable:** fail closed, with provider response bodies redacted. Fix the correct setting and rerun failed GitHub jobs for the same still-current main revision. No automatic approval, credential repair or write retry occurs.
- **Cloudflare build/deploy failure:** inspect native build history without posting raw credentials/logs. Once fixed, retry the **same approved revision through the same guarded native build**. This is a retry of the sole publisher, not another manual workflow or direct upload. If the native failure already ended the GitHub handoff, rerun that failed GitHub job while the native retry runs, or after it succeeds, to reconcile the final outcome.
- **Same-SHA GitHub retry:** does not rewrite the ref or start a second build. It resumes observation of native history. It cannot magically retrigger a failed build; retry it in Cloudflare's existing build history.
- **Main advanced:** old build/ref/checkout is refused. Use the newer main revision's quality/approval run. Never force the release ref backwards to revive an old run.
- **Timeout/cancellation:** publication may still be queued/running; inspect native history. No automatic cancellation, ref rewind, second trigger or rollback is attempted. The next handoff checks native activity first.
- **Ref update denied by GitHub rules or token scope:** stop and inspect the effective branch/app permissions. Do not bypass reviews, add a broad write token or force-push just to make it green. The first hosted transfer, especially across workflow-file edits, remains an explicit acceptance check.

Prefer a reviewed forward fix on main for rollback. Emergency account-admin rollback is an external, separately reviewed incident action, not a second maintained deployment path. Raw `npx wrangler` remains installed for no-upload local tests; possession of credentials/account administrator privileges cannot be revoked through package scripts alone.

## 5. Runtime / Supabase settings remain unchanged

On **each retained Worker**, keep server-side `SUPABASE_URL`, modern `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`, never service-role/secret/admin credentials) and exact public HTTPS `APP_ORIGIN` without path/query/fragment. Runtime variables are different from build secrets and are preserved by `keep_vars`. Check existing domains, Supabase Auth callback/recovery allowlists and actual schema adoption separately. No schema, Auth, API, financial logic or private-cache setting changes accompany this deployment cutover.

See [BACKEND.md](BACKEND.md), [RELEASING.md](RELEASING.md), [P8-EXTERNAL-ACCEPTANCE.md](P8-EXTERNAL-ACCEPTANCE.md) and the sole [implementation tracker](IMPLEMENTATION-TRACKER.md). Local/synthetic checks, a native success response and owner-reported earlier deployment do not certify hosted P8 acceptance.

## 6. Verify without publishing

Use Node **26.14.0** and npm **11.21.3**:

```bash
npm run release:verify
npm run db:schema:check
npm run check:docs
npm run check:deployment
npm run test:deployment
npm run test:toolchain
npm run typecheck
npm run build:cloudflare -- --env staging
npx --no-install wrangler deploy --dry-run --env staging --outdir .cache/worker-dry-run
npm run test:worker
npm run test:worker:account
npm run build
```

These commands do not publish or migrate SQL. `cloudflare:build` and `cloudflare:deploy` are **provider-invocation guarded** commands; they are not local deployment shortcuts. Never synthesize provider context variables to bypass them. Mock-based orchestration tests certify local control flow only; actual webhook delivery, branch permissions, tooling image, token scope, native metadata shape and live runtime require the first owner-operated hosted acceptance run.

## Official reference (checked for this design)

- [Workers Builds Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Production branch / preview controls](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)
- [Build configuration and injected variables](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Build image: Node/npm selection and skipping automatic install](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
- [Builds API setup and Worker tag](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/)
- [Read-only build listing API / pagination](https://developers.cloudflare.com/api/builds/methods/list/)

The design uses the supported **single production branch**, not an invented API-only `branch_excludes=["*"]` configuration. The provider [troubleshooting reference](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/) restricts production-trigger filters to one literal branch and empty excludes. Build watch-path exclusions are not used as an authorization control.
