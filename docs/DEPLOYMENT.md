# Cloudflare deployment

## Quick setup: single deployment pipeline

**Implemented source configuration (v0.19.10):** Cloudflare Workers Builds connects directly to GitHub `main` and is the only production publisher. GitHub retains the three quality jobs, but no promotion job, production environment approval or custom native guard. Dashboard cutover, branch protection and hosted acceptance are **not performed or verified by this source change**.

This pipeline does **not** wait for post-push GitHub checks or protected-environment approval. Before enabling it, protect `main`: require pull requests and all three quality checks (`chromium`, `worker`, `mobile-webkit`), require review and prevent direct pushes/bypass according to your repository policy. These are pre-merge controls, not an exact-SHA post-push deployment gate. A direct or bypassed push can deploy even if its subsequent CI fails.

### 1. Connect the existing Worker

In Cloudflare Workers & Pages, select the production Worker **`raas-paisa`**, then its Git build integration:

| Setting                              | Value                                                        |
| ------------------------------------ | ------------------------------------------------------------ |
| Repository                           | `rajeshlande/raas_paisa`                                     |
| Root directory                       | `/` (repository root)                                        |
| Production branch                    | `main`                                                       |
| Build command                        | `npm run cloudflare:build`                                   |
| Deploy command                       | `npm run cloudflare:deploy`                                  |
| Preview/non-production branch builds | Disabled                                                     |
| Build watch paths                    | All source paths; do not exclude application or policy files |
| Node                                 | `26.14.0`, pinned in `.node-version`                         |
| npm                                  | `12.2.3`, pinned in `packageManager`                         |

Cloudflare performs its normal dependency installation from `package-lock.json`, then OpenNext builds the Next.js server app and publishes the explicit production target. The aliases above are direct equivalents of `npm run build:cloudflare -- --env production` and `npx --no-install opennextjs-cloudflare deploy --env production`. They do not poll provider metadata, promote branches, require approval flags or run a custom installer. Do **not** set `SKIP_DEPENDENCY_INSTALL=1`; remove the old override so the native build installs dependencies normally. If a dashboard override selects another Node/npm version, clear it or align it with these pins. Retain the reviewed exact install-script approvals. npm 12.2.3 supports the approved Node 26.14.0 runtime; GitHub explicitly installs/verifies the manifest npm pin before each `npm ci`. The native Cloudflare build should select npm from `packageManager`; verify 12.2.3 in its install log, since its hosted image has not been checked here.

Use Cloudflare's normal Git installation/Worker deploy authorization. Managed provider authorization is still required: **no custom build secrets** does not mean unauthenticated publishing. Do not delete a provider-managed upload credential that Cloudflare needs for its integration. This source change does not create an account, Worker, Git installation or build trigger.

### 2. Remove the old custom lane

After the updated source is ready and main protection is configured, change the existing build trigger from `cloudflare-production` to `main`; do not leave a second trigger/publisher active. The old release branch need not be deleted. Cancel obsolete in-flight builds before cutover and confirm only the intended trigger remains.

The following are **not required by the new source** and can be removed from their old build/GitHub settings when no other automation uses them:

- `DEPLOYMENT_APPROVED`
- `RELEASE_GATES_APPROVED`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_WORKER_TAG`
- `CLOUDFLARE_BUILDS_READ_TOKEN`
- `GITHUB_READ_TOKEN`, custom `RELEASE_SHA`, and old `SKIP_DEPENDENCY_INSTALL=1`

There is no GitHub production job, production environment or custom GitHub-to-Cloudflare handoff token requirement. Remove obsolete custom credentials/approval variables and revoke unused read-only tokens after reviewing other consumers. Keep normal repository protection and provider-managed Git/deploy authorization. Do not manually supply `WORKERS_CI_*` context values.

Old promotion/native/release helper files have been removed. The GitHub workflow still runs all three quality jobs on pull requests and `main` pushes, with read-only repository permissions and no provider credentials. Production builds no longer wait on those post-push jobs. The staging Worker configuration remains for isolated no-upload checks; it is not another production publisher.

### 3. Configure application runtime values

Set all three in the production Worker's **runtime Variables and Secrets**, not merely its build environment. `wrangler.jsonc` preserves dashboard runtime variables (`keep_vars: true`) and does not commit their values.

| Runtime name               | Value                                                           |
| -------------------------- | --------------------------------------------------------------- |
| `SUPABASE_URL`             | Your Supabase project HTTPS URL                                 |
| `SUPABASE_PUBLISHABLE_KEY` | Project publishable key beginning `sb_publishable_`             |
| `APP_ORIGIN`               | Exact public HTTPS app origin, without a path or trailing slash |

The public URL and publishable key are not admin credentials, but this application reads them server-side; do not rename them to `VITE_*` or `NEXT_PUBLIC_*`. Never use a service-role/secret key. All three must be present and valid, otherwise account actions fail closed. See [backend setup](BACKEND.md) and [Supabase schema instructions](../supabase/README.md) for the separate reviewed database/Auth configuration. No migration or account activation is automatic.

Set Supabase Auth's site/allowed redirect configuration for the chosen origin and callback routes as described in the backend guide. Changes to a custom domain, external email, production SQL or user credentials require separate owner action.

### 4. Verify after the owner's cutover

1. Review the protected PR's three quality checks and merge the intended source.
2. In Cloudflare, confirm the build references `main` and the intended commit, installs the pinned toolchain, runs the two commands above and publishes `raas-paisa` once.
3. Confirm runtime values exist on the actual production Worker. Build environment variables alone are insufficient.
4. Test account entry, sign-in, sign-out, email confirmation/recovery and private no-store APIs against the real origin. Existing short passwords may be submitted unchanged; the provider still decides whether credentials are correct. New signup/reset passwords require 12–128 characters.
5. Review actual Auth/RLS/isolation, email delivery, recovery, browser/device and operations evidence against [the acceptance checklist](P8-ACCEPTANCE.md). Local smoke checks and a successful upload do not establish hosted acceptance. [The tracker](IMPLEMENTATION-TRACKER.md) remains the only phase-status authority: **P8 Blocked, 7 of 8**.

No push, dashboard edit, branch protection change, credential revocation, deployment or hosted acceptance was performed by this local implementation. No bundles or shell handoff helpers are generated or required.

## Why this follows myClinic without copying its static setup

Reference inspected: [`rajeshlande/myClinic`](https://github.com/rajeshlande/myClinic), commit `9785715ac48df963fd6584e04ecda9425ef955bb`, particularly `docs/DEPLOY-CLOUDFLARE-PAGES.md`, `wrangler.jsonc` and its build scripts. Its explicit Worker build-then-deploy pattern inspired this simplified lane. Its guide's CLI Worker path is adapted here to native Git integration; inspecting source does not prove either project's hosted settings.

myClinic is a Vite static SPA using `dist` assets/browser `VITE_*` configuration, with a separate Pages alternative and GitHub Pages workflow. This repository is a Next.js server application with auth/API routes. It needs **Cloudflare Workers + OpenNext**, not a static Pages upload or `output: export`:

- Worker entry: `.open-next/worker.js`; assets: `.open-next/assets`.
- Keep `nodejs_compat`, `keep_names: false`, Worker self-reference bindings and explicit production/staging targets.
- Keep Worker-first `/account`, `/account/*` and `/api/*` paths, no private SPA fallback, callback query redaction, private no-store responses and PWA exclusions.
- Do not copy the reference's Worker name, static `dist`, Vite variables, hash routing or GitHub Pages publisher.

## Local verification without publishing

Use Node 26.14.0, then run from the repository root:

```bash
npm install --global npm@12.2.3 --ignore-scripts
npm --version # must print 12.2.3
npm ci
npm run release:verify
npm run db:schema:check
npm run check:docs
npm run check:deployment
npm run test:deployment
npm run typecheck
npm run build
npm run test:backend:http
npm run build:cloudflare -- --env staging
npx --no-install wrangler deploy --dry-run --env staging --outdir .cache/worker-dry-run
npx playwright install --with-deps chromium
npm run test:worker
npm run test:worker:account
```

The dry-run only bundles locally. The Worker job installs Chromium and executes actual Worker-emitted theme scripts before hydration across phone/desktop light/dark/system modes, palettes and blocked storage, then verifies hydrated theme interaction. Worker/account tests use local runtimes and synthetic fixtures; they do not verify a real Supabase project or publish anything. Source policy validation returns `hostedVerified: false`. GitHub continues the broader browser, mobile WebKit, performance, build-safety and schema/release checks.

Do not run `npm run cloudflare:deploy` as a diagnostic: that is the actual production upload command, intended for Cloudflare's authorized native build integration. For an OpenNext production bundle check without uploading, build and use an explicit Wrangler dry-run, not the deploy alias.

## Toolchain warnings and troubleshooting

- **`__name is not defined` in account HTML:** Wrangler's default name preservation can inject Worker-scoped helpers into the function that next-themes serializes into a browser script. v0.19.12 explicitly sets `keep_names: false` and rejects target overrides that restore it. This is a bundling correction, not an auth/runtime configuration bypass. Rebuild and deploy the corrected source through the normal native lane; the source patch alone does not change the currently deployed Worker.
- **“Cloud accounts aren’t connected yet” despite variables being listed:** if the screen also shows Production branch, Build command, Deploy command and API token, its Variables and secrets section is the **build environment**. Add all three application values to the actual Worker's separate **runtime Variables and Secrets** and save/deploy that runtime configuration. For a workers.dev deployment, `APP_ORIGIN` is the exact HTTPS origin without `/account`. Check the full name `SUPABASE_PUBLISHABLE_KEY`, the `sb_publishable_` prefix and no extra quotes/whitespace. Keep provider-managed build authorization; never substitute a service-role key. The app deliberately uses the same disabled gate for missing or invalid configuration. This happens before database connectivity is established and is independent of the theme-script error.
- **Install-banner warning about `beforeinstallprompt.preventDefault()`:** the PWA intentionally defers the automatic prompt for its custom install control. This informational browser message is not the account gate or the uncaught `__name` exception; do not remove the PWA/private-cache controls to silence it.

- **`Too small: expected string to have >=12 characters`:** the previous shared password schema rejected existing short credentials before reaching Supabase. v0.19.10 allows nonempty login passwords up to 128 characters unchanged and displays clear new-password messages. Signup/reset still require 12–128. Do not trim passwords. A provider `401` is separate: check the exact credentials and confirmed email; this patch does not reset a user's password.
- **Old guard/approval errors:** verify that the build uses the updated source and direct script aliases, not an older commit/custom helper. Remove obsolete dashboard overrides and the old release-branch trigger only as part of the reviewed cutover. Retry builds use current dashboard settings; inspect the selected commit.
- **Missing modules or skipped installation:** clear `SKIP_DEPENDENCY_INSTALL=1`, verify the project root and normal lockfile installation, and inspect install logs. Do not bypass the reviewed installer approvals.
- **Node/npm or install-script warnings:** use `.node-version`, `packageManager` and the lockfile rather than upgrading dependencies indiscriminately. GitHub actions retain their reviewed pinned revisions; Node 26 is the approved project runtime.
- **Windows Turbopack/zstd out-of-memory:** separate from password validation and remote deploy errors. Try the supported Next.js Webpack build (`npx --no-install next build --webpack`) with adequate memory as a local diagnostic; this patch does not claim a Windows compiler fix or change the production build command.
- **Build succeeds, login disabled:** set the three runtime values on the Worker/environment actually serving requests; do not substitute build-only settings or privileged Supabase keys.
- **Build/deploy fails:** preserve the selected commit, failing stage, tool versions and redacted error text. Never include tokens, passwords, cookies, callback query strings or credential contents. Do not add another publisher or disable private-route controls to bypass an error.
- **Bad release:** use the owner's established Cloudflare rollback/recovery process, inspect runtime/schema compatibility and fix/revert through a reviewed PR. Direct-main publishing no longer offers the retired custom exact-SHA gate. Hosted rollback itself is not authorized by these local instructions.
