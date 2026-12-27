# GitHub → Cloudflare Workers + Supabase

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

**Repository preparation originated in v0.12.3.** Current local follow-up evidence is in [P8 readiness review](P8-READINESS-REVIEW.md); this does not imply remote CI or deployment. The owner selected **Workers**, not Pages, to preserve Next.js server-side authentication, route handlers and the separate demo/account architecture. This is repository preparation, not a deployment or production-readiness certificate. Current phase status and external gates remain in [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md).

## What is prepared

- `wrangler.jsonc`: explicit staging (`raas-paisa-staging`) and production (`raas-paisa`) Workers, matching self-reference bindings, Node compatibility, preserved dashboard runtime variables and platform query-string redaction. No account IDs, domains or Supabase credentials are committed.
- Account/API paths run through the Worker before static assets. Exact-path asset handling prevents HTML normalization bypassing middleware. `public/_headers` gives versioned public scripts immutable caching while the service worker stays no-store. Existing Next.js account/API private/no-store headers and PWA exclusions remain.
- `.github/workflows/quality.yml`: read-only CI on pushes/PRs and as a reusable workflow. It retains the full sequential Chromium/default/HTTP/performance checks, adds deployment-policy/tool tests, and separately builds/dry-runs/smoke-tests the Worker locally without cloud credentials.
- `.github/workflows/deploy.yml`: **manual dispatch only**, default-branch source, typed `DEPLOY` confirmation, full reusable quality jobs, then an explicit protected GitHub environment. No push/PR/merge automatically deploys. No SQL migration or type-generation-against-hosted job exists.
- `deploy:cloudflare`: refuses an implicit/unknown target or missing approval/credentials. Production additionally requires owner-reviewed release-gate approval. It builds without the deployment API token, then invokes OpenNext deployment for the selected target. **This command performs hosted writes when the owner deliberately enables/runs it later.** It was not run here.
- Environment/key/dump/build ignores, empty `.env.example`/`.dev.vars.example`, a PR checklist, private security-reporting guidance and an owner-reviewed manual dependency-update policy (no scheduled Dependabot proposals). No license or Git author identity is invented.

## Local dependency/middleware remediation — 0.17.2

The known build-chain Terser advisory is resolved with a narrowly scoped minifier override; only Terser changed from5.46.0 to5.51.4. Full and production-only local audits report zero advisories at verification time. The OpenNext adapter was not downgraded. Run `npm run test:build-safety` **after building** to check both installed/locked resolution and the compiled Edge middleware manifest.

Account refresh uses default-Edge `middleware.ts`, avoiding the adapter's experimental Node Proxy path. The Next filename deprecation warning remains a documented maintenance tradeoff; application pages/APIs stay Node runtime. CI now runs the build-safety tests and both `test:worker` (unconfigured boundary) and `test:worker:account` (loopback synthetic Auth gateway). Neither is hosted Auth certification or deployment. Follow [external acceptance](P8-EXTERNAL-ACCEPTANCE.md) for the owner-approved gates still missing.

## 1. Review the existing repository — owner action

The owner previously reported pushing the project to **`rajeshlande/raas_paisa`**. This sandbox has no root Git metadata and did not inspect the remote repository or run its hosted workflows. Work from your existing reviewed checkout; **do not reinitialize it, create a replacement remote or force-push** based on this guide. Confirm the intended repository before any later owner-authorized push. No source ZIP accompanies this handoff; prior external ZIPs were removed at the user's request and must not be recreated automatically.

Before an authorized commit, inspect `git status --short --ignored`, `git diff --stat` and `git diff --check` in that existing checkout. Review staged content for credentials/private data; `.gitignore` alone is not a content audit. Generated `reports/` and `screenshots/` evidence is excluded from Git/source archives and preserved separately as described in [EVIDENCE.md](EVIDENCE.md). Build outputs, caches, environment files and dumps are excluded too. Generated `public/sw.js`/`offline.html` are recreated by the production build; keep the lockfile and use `npm ci` under the pinned Node version.

Review the following controls in the actual repository; local YAML/policy checks cannot prove they are enabled:

1. Enable Actions, dependency alerts and private vulnerability reporting. Protect the default branch with required PR review and quality jobs; restrict bypasses. Review action version pins/dependency updates under your security policy. Dependabot version-update configuration is removed. Disable automatic security-update PRs in GitHub settings separately, while retaining vulnerability alerts for manual review. Do not auto-merge dependency updates.
2. Create or review GitHub **Environments** named exactly `staging` and `production`. Configure allowed deployment branches, required reviewers and prevent-self-review where the repository plan supports them. **The YAML cannot create these protections.** Typed `DEPLOY` confirmation does not replace environment protection or security review.
3. Review remote CI results against the intended source commit before approving a deployment. No hosted workflow execution, branch protection or environment setting was inspected in this follow-up.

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

The deployment token is supplied only to the deployment step, not PR checks or the application. The helper removes it from the build subprocess. CI does not need any Supabase key or database password. Secret/service-role keys must never be browser/app runtime credentials.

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

Prefer separate disposable development/staging and production projects. In the intended project, review and apply the **entire `supabase/schema.sql`** as the project administrator, after the backup/adoption review in [supabase/README.md](../supabase/README.md). Expect **1.3.0 / revision 4**. Never run archive SQL, `db reset`, `db push`, edit applied payloads or put an administrator key in the app. Nothing in GitHub Actions applies hosted SQL.

Set the actual Auth Site URL and allowed redirect URLs to the exact authorized origin. Include the app’s confirmation callback `/api/auth/callback` and recovery callback `/api/auth/callback?flow=recovery` at that origin; verify the provider’s actual redirect matching rather than allowing broad wildcards. Configure SMTP/provider policy, email confirmation and rate limits. Test real confirmation/recovery/PKCE, refresh/expiry/revocation, cookies/origin checks and two-owner data isolation through the deployed Worker. Do not treat email/password login against the earlier local stack as proof these hosted flows work.

Do not enable a CDN **Cache Everything** rule on `/account`, `/account/*` or `/api/*`. Verify private/no-store/CDN behavior from the intended public hostname, not just localhost. Review logging retention/access and do not log cookies, authorization headers, financial bodies or callback codes. Query redaction reduces one exposure path; it is not a complete logging audit.

## 3. Verify locally before enabling deployment

Prerequisites: the Node version in `.node-version` (package accepts Node 22.19+ within 22), npm dependencies and Chromium for browser tests.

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

## 4. Deploy later — explicit owner action

After reviewing gates/settings, start with staging:

1. On the repository’s default branch, open **Actions → Manual Cloudflare Workers deployment → Run workflow**.
2. Select `staging` and type **`DEPLOY`**. Both reusable quality jobs must pass. Review the protected environment approval; the deploy guard also requires its owner-set approval variable and credentials.
3. Verify the actual staging origin against the outstanding checklist. Only after production gates have evidence should the owner enable production approval and deliberately dispatch `production`.

The workflow deploys the selected source commit. It does not promote a previously certified immutable staging artifact automatically; each target builds separately, including its public metadata. Review the exact commit, runtime variables and build configuration again for production. The workflow does not create a Git tag/release, change the application version or migrate a database.

Manual local deployment uses the same guarded helper, only with deliberately configured environment credentials/approvals:

```sh
# ACTUAL HOSTED DEPLOYMENT when prerequisites are deliberately enabled:
npm run deploy:cloudflare -- --env staging --confirm
# Production additionally requires RELEASE_GATES_APPROVED=true after real review.
```

No credentials or approval variables were enabled and neither hosted deployment command was executed in this handoff.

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
