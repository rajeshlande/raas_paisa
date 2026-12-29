# Changelog

All notable application changes are recorded here. Versions follow Semantic Versioning
(major.minor.patch). Every completed file-changing request receives a versioned entry.

Generated from `lib/release-history.json` using `npm run release:notes`.
An undated baseline records existing functionality, not a verified historical release date.
A version entry does not imply a deployment or hosted Supabase release.

## [Unreleased]

No pending changes recorded.

## [0.19.16] — 2026-12-29

### Changed

- Restore Cloudflare Workers/OpenNext deployment configuration for git-connected Workers Builds auto-deployment from main: wrangler.jsonc (production target raas-paisa, keep_vars, Worker-first account/API routes), open-next.config.ts, public/_headers, .dev.vars.example, cloudflare build/deploy npm scripts, @opennextjs/cloudflare 1.21.0 plus wrangler 4.173.1 devDependencies with lockfile restored (zero version drift from the previously verified tree), exact esbuild/workerd install-script approvals and the scoped terser override, restored toolchain/deployment-guide/minifier guard tests, and docs/DEPLOYMENT.md with dashboard connection steps (production branch main, build npm run cloudflare:build, deploy npm run cloudflare:deploy, runtime SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY/APP_ORIGIN on the Worker). GitHub quality workflow remains credential-free with two jobs. Production OpenNext build and Wrangler production dry-run pass locally (56 assets, 1.42 MiB gzip). No dashboard connection, deployment or hosted setting was changed by this source update; the owner connects the repository in the Cloudflare dashboard to enable auto-deploys.

## [0.19.15] — 2026-12-29

### Changed

- Redesign the account sign-in, create-account, forgot-password and reset-password screens (components/cloud/auth.tsx and cloud-gate styles in app/globals.css): gradient backdrop, elevated rounded card with per-mode icon badge and pill eyebrow, icon-adorned taller inputs with focus rings, password show/hide toggle, loading spinner on submit, icon error/success banners, segmented account-access links with aria-current, and a subtle entrance animation (disabled under prefers-reduced-motion). Behaviour is unchanged: identical headings, labels, hints, button texts, validation focus behaviour and Supabase session API flow. Typecheck, production build and rendered-page checks pass; browser E2E runs in CI.

## [0.19.14] — 2026-12-29

### Changed

- Remove intermediate Spec Kit working artifacts from completed feature folders under docs/specs/ (36 research/plan/tasks/checklist files across features 001-013), keeping each feature's spec.md and convergence.md. Drop now-broken links in the documentation index, IMPLEMENTATION-TRACKER, MOBILE-PWA, PERSONAL-LOANS and two convergence headers. All 25 top-level guides, phase records and Spec Kit tooling under docs/tooling/ are unchanged; documentation checks pass (67 documents, 25 indexed guides).

## [0.19.13] — 2026-12-29

### Changed

- Remove all Cloudflare/OpenNext deployment configuration (wrangler.jsonc, open-next.config.ts, public/_headers, .dev.vars.example, deployment checker and Worker smoke tools/tests, the CI worker job and deploy scripts, docs/DEPLOYMENT.md) and prune the lockfile of wrangler/@opennextjs/workerd/esbuild/@node-minify/terser trees, including the now-unused terser override and install-script approvals. Supabase runtime settings (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, APP_ORIGIN in .env.example) and all application code are unchanged; no replacement deployment target is configured yet.
- Rewrite README.md to an industry-standard structure (badges, table of contents, features, tech stack, prerequisites, getting started, environment-variable and script tables, project structure, testing/CI, database, deployment, documentation index, versioning, security, contributing and license), replacing the accumulated version-by-version history prose. Historical detail remains in CHANGELOG.md, lib/release-history.json and docs/.

## [0.19.12] — 2026-12-28

### Changed

- Clarify that the disabled account gate requires valid Worker runtime Supabase settings and APP_ORIGIN, not only build Variables and secrets. Distinguish this configuration issue from the theme bundling error and informational deferred PWA install prompt. No application dependency, auth/finance/schema, hosted runtime setting, push or deployment change.

### Fixed

- Fix Worker-served inline theme initialization failing with __name is not defined by explicitly disabling Wrangler name preservation and rejecting target overrides. Add real Chromium local-Worker regression coverage before hydration across phone/desktop modes, palettes and denied storage, plus hydrated theme interaction; keep existing HTTP/cache/auth smoke checks and install Chromium in the Worker quality job.

## [0.19.11] — 2026-12-28

### Changed

- Update the project npm pin from 11.21.3 to the registry latest stable 12.2.3, compatible with the approved Node 26.14.0 runtime. All three GitHub quality jobs install and verify the manifest npm version before npm ci; update the Cloudflare policy/docs and local setup commands. Retain exact dependency lock records, reviewed install-script approvals and the direct-main deployment architecture; no hosted settings or deployment changed.

## [0.19.10] — 2026-12-28

### Changed

- Replace the custom quality-approved release-branch promotion/native guard lane with Cloudflare-native main builds using explicit production OpenNext build/deploy aliases. Retain all three read-only GitHub quality jobs, but no post-push approval wait or custom build/read-token requirements. Document protected-main/required-PR-check prerequisites, runtime settings and owner-operated dashboard cutover; no hosted operations performed.

### Fixed

- Allow existing nonempty login passwords of 1–128 characters without trimming so the authentication provider decides credential validity. Keep signup/reset at 12–128 characters with clear password validation/help text instead of raw minimum-length errors; add policy, HTTP and phone/desktop browser regressions using synthetic local Auth only.

## [0.19.9] — 2026-12-28

### Changed

- Rewrite the deployment guide from scratch using the inspected myClinic Workers approach, adapted to this application's OpenNext server routes rather than copying its Vite static assets. Document the proposed simple GitHub-main-to-Cloudflare setup, exact build/deploy commands, two Supabase runtime values plus APP_ORIGIN, tooling, verification and troubleshooting.

### Fixed

- Clearly distinguish the documented replacement from the still-implemented v0.19.8 quality-gated release-branch workflow and native guards. Explain the prerequisite policy/source changes and why custom read tokens remain required until that separate implementation is retired. No pipeline, auth, runtime, SQL, dependency-version, hosted-setting or domain change.

## [0.19.8] — 2026-12-28

### Changed

- Move the sole application publisher to Cloudflare Workers Builds after GitHub Chromium, Worker and mobile-WebKit quality plus protected production approval. GitHub only fast-forwards an exact-SHA release ref and observes native outcome; keep test builds/non-upload dry-runs, current-source checks and serialization safeguards. Pin Cloudflare npm selection to the already reviewed npm 11.21.3 without changing dependency versions.

### Removed

- Remove GitHub-side Worker build/upload, manual staging/production deployment workflow, reusable deployment entry and the old local deployment shortcut/helper. Replace current deployment guidance with one safe owner-operated release-branch cutover and no competing publisher. Preserve staging resources/config for local testing.

### Security

- Guard native install/build/deploy with exact current-main/release-ref/checkout, successful same-SHA GitHub quality/production-authorization and started protected handoff-step evidence, single-trigger/build identity and no competing active native builds. Aggregate/redact invalid configuration, scrub credentials from install/build children and bind completed output to native SHA/build UUID. No hosted settings, credentials, push/deployment, SQL or domain changes were performed.

## [0.19.7] — 2026-12-28

### Changed

- Simplify deployment operations around the owner-selected existing Workers and quality-gated GitHub Actions path. Add a single setup checklist distinguishing provider Git builds, target environments and runtime settings; retain all quality, source, approval, concurrency and manual-deployment safeguards. No Pages migration, schema change or hosted operation.

### Fixed

- Report all missing/invalid deployment settings together with exact GitHub environment variable/secret guidance; never echo supplied values. Reject multiline, whitespace-containing, quoted or JSON-shaped provider tokens before build/upload instead of passing them into an HTTP header.

## [0.19.6] — 2026-12-28

### Changed

- Move the project pin, package/lock engines and all existing version-file-based CI/deployment jobs to owner-approved Node 26.14.0; retain quality, source-revision and protected production gates.
- Record exact-version npm install-script approvals for locked esbuild and workerd after reviewing their platform binary installers; add toolchain regression checks and document intentionally retained upstream warnings.
- Replace deprecated Node 20 GitHub action releases with reviewed immutable v6 checkout/setup-node/upload-artifact revisions using Node 24 internally; keep the application runtime pinned separately to Node 26 and retain artifact/permission/deployment safeguards.

### Fixed

- Set explicit config-relative Turbopack and output-tracing roots so unrelated ancestor lockfiles do not select the application workspace; preserve the isolated retained-demo fixture dependency root.

## [0.19.5] — 2026-12-28

### Added

- Deploy the exact current main revision automatically to the existing Cloudflare production Worker only after Chromium, mobile-WebKit and Worker quality jobs pass. Preserve protected-environment approvals, owner credentials, production release gates and manual deployment; serialize both paths and recheck the revision before build and immediately before upload.
- Retain Playwright traces and screenshots on failure, and test deployment policy/source guards plus token-free-build/stale-source refusal with local-only subprocess doubles.

### Fixed

- Keep searchable option popups inside the viewport with an8px scroll margin that absorbs fractional scroll alignment; retain exact viewport assertions and add a deterministic740.15625px overflow regression.
- Prevent deferred net-worth entry autofocus from stealing focus after a user has reached a form control. Add a deterministic delayed-frame regression and verify name/balance values before the retained create helper saves.

## [0.19.4] — 2026-12-27

### Added

- Discover actual Chromium, backend and mobile Playwright suites in a CI regression check to guard account/demo routing and retain dedicated account coverage.

### Fixed

- Preserve backend/account test exclusions in the retained Chromium project: Playwright project-level testIgnore replaces the root list. Keep the eight gateway-backed specs in their dedicated port3002 suite rather than running them against the port3001 demo fixture.
- Update dark-appearance and saved-payment-draft browser checks for the normal payment-method entry screen, including heading, no-dialog, explicit Back, saved-state and update-protection assertions; retain responsive accessibility coverage and original timeouts.

## [0.19.3] — 2026-12-21

### Added

- Guard the manual-update policy with a CI fixture that rejects reintroduced Dependabot YAML configuration.

### Changed

- Remove scheduled Dependabot version-update configuration and adopt owner-reviewed manual dependency updates. Document separately authenticated disabling of automatic security-update PRs and bot-only PR/branch cleanup; preserve vulnerability alerts, human work and merged history.

### Fixed

- Update retained mobile/PWA responsive checks to assert the normal payment-method screen and return through its Back action, instead of waiting for the removed Close dialog button. Keep320/390/768px coverage, overflow checks and original timeouts.
- Wait for mobile-navigation dialog unmount in retained taxonomy setup before focusing editor controls, preventing delayed opener-focus restoration from stealing keyboard activation.

## [0.19.2] — 2026-12-21

### Added

- Regression coverage for normal-screen editor navigation, explicit saves, no-save cancellation, focus restoration, command-palette isolation, light/dark accessibility at 320/1440px and retained confirmation dialogs. Update existing editor assertions to wait for screens rather than absent dialogs.

### Changed

- Replace category, subcategory and payment-method add/rename pop-ups and personal-loan create/edit/repayment pop-ups with normal document-flow screens. Keep short archive/restore/delete/void and setup-review confirmations modal; preserve existing transaction, budget and net-worth screens.
- Provide Back and Cancel, explicit save actions, document titles, heading focus, browser Back handling and workspace focus/scroll restoration. Hide and disable the underlying workspace while editing; retain draft/update protection, validation, online-only account writes, revision checks and uncertain-write recovery.

## [0.19.1] — 2026-12-21

### Added

- Spec Kit feature013 scope and responsive Settings checks covering320/390/768/1440 light/dark, all palettes, native radio keyboard/System behavior, deep links, account-only data boundaries and no financial writes.

### Changed

- Redesign shared Settings for phone and desktop with a clear heading/context badge, desktop preference sidebar, three-section mobile navigation, visual Light/Dark/System radio cards, all four colour palettes and an explicitly illustrative live appearance preview. Preserve providers, preference keys, keyboard controls, hash/Back behavior, existing controls and Settings/Configuration ownership.
- Refresh account identity/reporting-default cards and account-specific installation copy: private account records require a connection, installation is not an account backup and financial writes are never queued offline. Retain demo-only recovery/reset/logout controls and existing install handling.

### Fixed

- Wrap long historical release-note paths and identifiers at narrow widths without hiding or truncating history.

## [0.19.0] — 2026-12-21

### Added

- Account-only interest-free lending and borrowing for friends/family/others: positive INR loans, optional due dates and notes, bounded direction/status/person searches, separate receivable/payable/overdue totals and partial repayment history. No transaction or net-worth effects, contact access, messages, interest or automatic local-data import.
- Guarded personal-loan create/edit/delete and repayment/void actions with exact integer paise, stable per-draft UUIDs, expected revisions, explicit saved-state review after failed/uncertain writes, retained void history and no offline queue. Lazy account UI keeps the existing phone bottom navigation and protects in-memory forms through Back/Cancel, pending-save and update guards.
- Append canonical schema1.4.0/revision5 for owner-isolated lending tables/read RPCs and one narrowly constrained write RPC; steps1–4 remain byte-identical. Direct API table writes are denied; writes enforce owner/config/loan locks, revisions, bounds, repayment totals and history retention. Prepare and test locally only; hosted SQL and deployment are separate owner actions.

### Changed

- Add reviewed additive lending RPC TypeScript signatures without fabricating regenerated Supabase output. Require the new schema objects on future local-stack type generation; generated database.types.ts stays unchanged until a real local stack is available.
- Document the separate lending ledger, reviewed local-only schema activation, save/recovery limits and Spec Kit verification; index the new guide and update its exact-count documentation fixture.

## [0.18.1] — 2026-12-21

### Added

- Regression coverage for real-account entry redirects, unknown-route 404, preserved local records, no-demo entry links and PWA precache privacy. Run retained demo-component suites on an isolated test-only loopback fixture; this fixture is not a production route or live Supabase certification.

### Changed

- Make real Supabase accounts the public default: server redirects from root and legacy login/signup/recovery/dashboard paths; remove demo entry links from account setup/authentication, update installed-app launch/shortcut and offline retry navigation. Keep missing/invalid account configuration explicitly disabled, never simulate authentication.

### Fixed

- Prevent public entry navigation from mounting the browser-local demo or using a saved demo identity. Preserve underlying demo components and browser-local records without deletion/import. Stop precaching navigation redirects to private account HTML; retain static-only PWA caching and private account/API network-only boundaries.

## [0.18.0] — 2026-12-21

### Added

- Selectable Green, Blue, Purple and Amber coordinated colour palettes under shared Settings / Appearance, independent of existing Light, Dark and System mode. Green remains the default; native named radios, swatches and a non-colour check indicator support accessible selection.
- Device-local colour preference with read-only pre-paint bootstrap, storage allowlisting, cross-tab/clear synchronization, OS-mode changes, browser-chrome colour and explicit storage-save failure messaging. Reconcile a tab change made between bootstrap and hydration; preserve the existing mode key and account/demo data boundaries.
- GitHub Spec Kit feature008/009/010 scope, plans, task and verification records; palette/storage/bootstrap, screen-ownership, offline and mobile icon/breakpoint/keyboard regressions. Existing chart tests follow charts to Insights without dropping numerical or data-table assertions.

### Changed

- Coordinate palette backgrounds, surfaces, borders, readable text, actions, focus and chart marks through semantic tokens while retaining warning/danger meanings and distinct categorical hues. No financial data/API/SQL format or transaction-calculation changes.
- Make the mobile floating Add entry control plus-icon-only with the existing Quick add transaction accessible name, native button action and48px square touch target. Preserve theme colours, safe-area offsets, pending-update clearance, desktop labelled controls and account screens.
- Owner lifted the earlier release hold and explicitly approved 21 December 2026 as the v0.18.0 release-history label, not a statement of today. Preserve all earlier release entries. Prepare a compatible local minor release only; no push, tag, remote release, deployment, hosted SQL or archive operation.
- Local release verification: the full624-case default run ended with623 passes and one wealth-database worker terminated by SIGKILL, not a reported assertion failure. The entire isolated wealth-database suite then passed30 tests. Do not claim a single all-green624-case run, successful clean npm ci, remote CI, hosted Supabase or physical-device certification. No test, timeout, cache safeguard or original performance cap was relaxed.

### Fixed

- Separate demo Overview and Insights after explicit owner approval: Overview keeps recorded-balance/monthly summary cards, five matching recent entries and budget/net-worth shortcuts; cash-flow/category charts and detailed breakdowns live only in Insights without repeated summary cards. Show charts immediately on phones and desktops; remove the old Overview disclosure and Insights self-link. Preserve selected-month context, accessible chart tables, Transactions behavior, financial storage and explicit save/delete safeguards.

## [0.17.3] — 2026-12-21

### Added

- Clean-fixture PWA build regression tests for offline-shell creation, stale-output replacement, missing-source failure and absence of unexpanded worker placeholders; run these gates in all quality jobs. The supplied 468-test CI log differs from the current workspace; no remote CI success or resolution of its separate obsolete-UI failures is claimed.

### Fixed

- Generate ignored public/offline.html from maintained pwa/offline.html during every production PWA build. A clean checkout previously generated a worker that required a missing precache page, preventing installation; an existing local file masked the defect. Preserve all-or-nothing precaching, private-route exclusions and financial data boundaries.

## [0.17.2] — 2026-12-21

### Added

- Build-safety regression checks for patched minifier resolution, wrapper interoperability and compiled Edge account middleware; local configured-workerd fixture checks sign-in/SSR, stale and chunked cookie refresh, private caching, cross-origin rejection and logout. Wire these local gates into CI and prepare an explicitly unexecuted hosted/security/recovery/device acceptance worksheet.

### Changed

- Use the default-Edge middleware.ts compatibility convention for account session refresh rather than Next16 Node-only proxy.ts, removing use of the Cloudflare adapter experimental Node middleware path. Preserve refreshed request cookies, all response cookie writes, HttpOnly/SameSite/secure policies, getUser verification and private headers. Next warns that the middleware filename convention is deprecated; document this supported compatibility bridge and future migration requirement, not a warning-free or hosted-runtime certification.

### Fixed

- Resolve the Terser input-sourcemap advisory with a narrowly scoped @node-minify/terser override: only locked terser changes5.46.0 to5.51.4; keep the existing OpenNext adapter and all other dependency versions. Full and production-only npm audits report zero advisories after the change, without npm audit fix --force or an incompatible adapter downgrade. No finance/domain/API/SQL/data-format change, hosted operation, push or ZIP.

## [0.17.1] — 2026-12-21

### Added

- P8 local readiness evidence report distinguishing current safe checks, retained historical real-stack results and unresolved hosted/security/recovery/device gates. Local Worker build/dry-run and six unconfigured-runtime smoke checks pass on the pinned Node22.24.0; this is not a deployment or P8 completion.

### Changed

- Correct obsolete deployment handoff instructions: use the owner-reported existing rajeshlande/raas_paisa checkout, do not reinitialize/replace its remote or recreate removed ZIPs; preserve explicit owner approval and no automatic hosted operations. Update demo recovery navigation to Settings / App & data and link historical P8 records to the new review.
- Review identifies the sandbox runtime mismatch and uses an isolated matching Node22 runtime without changing project dependencies. Production-only npm audit reports zero advisories; full audit reports one moderate Terser advisory propagated through four build-tool packages. Record this unresolved finding and the OpenNext experimental Node-middleware warning; no unsafe forced adapter downgrade or vulnerability-remediation claim.

## [0.17.0] — 2026-12-21

### Added

- GitHub Spec Kit feature007 specification, plan, tasks and finding-by-finding convergence for the authorized fourteen audit improvements. Allowlisted demo/account primary and Configuration/Settings subsection links survive reload and browser history; mobile Overview progressively discloses insights with charts and data tables still accessible.

### Changed

- Introduce small shared typography, spacing, hit-size and input-radius tokens; improve targeted mobile labels, chart context and action targets while preserving the calm green identity. Distinguish active saved choices, reviewed payment setup and reference-only catalogue; show transaction workspace/type/active counts and live-choice refresh status. Label the account manual-wealth destination Net worth; retain internal/API names.
- Lazy-load transaction entry while preserving public offline precaching and unchanged payload/performance caps. Publish account transaction, summary and configuration reads independently with explicit errors, retry and safe configuration readiness; preserve loaded configuration during refresh so open category details do not collapse. Correct the audit report date label to the user-supplied21December2026 without rewriting historical release entries.

### Fixed

- Prevent dropdowns from covering form actions with bounded in-flow lists; preserve committed options when temporary search text is dismissed and actions are clicked. Keep untouched empty transaction fields quiet until submit; focus a linked, full-size validation summary and retain inputs after invalid submissions.
- Defer PWA update activation and controller-change reload while edited financial write forms remain open, using only transient edit markers and no stored private drafts. Preserve the earlier real two-tab live-options fix, captured revisions, financial validation/history, independent Income/Expense choices, explicit saves and demo/account isolation. No SQL/API/dependency contract change, push, deployment, hosted migration or ZIP.

## [0.16.4] — 2026-12-07

### Added

- Audit-only UI/UX improvement report using the user-specified UI UX Pro Max skill, pinned local search guidance, source inspection and36light/dark phone/desktop browser states. Prioritize14improvements with evidence, code locations and acceptance criteria; record automated accessibility/layout results and original performance caps. Recommendations are not implemented UI changes or hosted/device certification.

## [0.16.3] — 2026-12-07

### Fixed

- Remove the frozen Add-transaction configuration copy introduced in0.16.2: an open demo editor now receives current saved categories and payment methods when Configuration is updated in another tab. Keep the pre-open validated storage read, draft fields, independent Income/Expense choices, archived filtering and the original captured save revision/conflict guards. Reproduce with real Configuration UI saves, not synthetic storage fixtures.

## [0.16.2] — 2026-12-07

### Fixed

- Read the latest validated demo storage when Add transaction opens, rather than relying on a potentially stale query snapshot. Load current saved Income/Expense categories and payment methods together with the correct workspace revision; preserve archived-option filtering, unsaved drafts and explicit-save conflict guards. Refuse unreadable storage without falling back to defaults or changing saved data.
- Initialize Add/Edit transaction fields before the form is painted, preventing a delayed opening reset from discarding entered text or newly selected options in WebKit. Keep configuration refreshes from resetting an open draft.

## [0.16.1] — 2026-12-07

### Changed

- Separate Configuration into Payment methods and Categories, and Settings into Appearance, App & data and About, exactly as requested. Shared demo/account Settings keeps existing theme/install/profile/recovery/version controls; add an explicit account Settings destination and remove duplicate account Appearance/About disclosures. Preserve saved data, finance guards and the Configuration shortcut without schema/API/dependency or financial logic changes.

### Fixed

- Make the native theme radio cover its entire labelled choice so all three appearance choices remain pointer/keyboard accessible in the narrower Settings layout.
- Keep all five account navigation destinations in one phone bottom-bar row, including Settings, without reducing44px touch targets.

## [0.16.0] — 2026-12-07

### Added

- Complete app Configuration hub with Payment methods, Categories, Appearance, App & data and About sections. Restore guarded category/optional expense-subcategory management and on-demand Indian category reference; keep the exact21-method reviewed merge and custom methods.

### Changed

- User explicitly supersedes the payment-only screen. Reuse existing demo/account persistence, usage/history/capacity/revision safeguards and reviewed opt-in compatibility upgrades; preserve saved data, independent Income/Expense lists and online/local separation. Expose existing theme/install/version/workspace and guarded demo recovery/reset controls without invented account backups or editable reporting defaults. No new schema/API/dependency, payment processing, archive, push or deployment.

## [0.15.0] — 2026-12-07

### Added

- Payment Methods-only Configuration with the exact 21 requested Indian method labels, reviewed one-save setup of missing names, custom add/edit/delete, archive/restore, search, independent Income/Expense lists and mobile-friendly controls. Setup preserves existing IDs, custom methods, archived states and historical aliases; capacity/quota/revision errors never apply a partial merge.

### Changed

- Remove category/subcategory/catalogue/upgrade controls from Configuration as explicitly requested, while preserving saved taxonomy data and existing transaction/report choices. Reuse demo v1/v2 guarded persistence and online account v1/v2 revision-checked writes without automatic migration or schema/API changes. Update superseded UI tests and preserve financial invariants through real-domain pre-existing-workspace fixtures. Use Spec Kit requirements/plan/tasks; no payment processing/credit service, ZIP export, push, hosted deployment or SQL operation. Retain the existing raw browser-local recovery export under Settings, separate from payment configuration.

## [0.14.1] — 2026-12-07

### Removed

- Remove the optional motivational sidebar card, its decorative icon/message and first-step action from desktop and phone navigation. Keep normal navigation, Settings and transaction-entry actions unchanged.

## [0.14.0] — 2026-12-07

### Added

- Indian financial category master in Configuration: lazy searchable/filterable reference preserving all 288 supplied source rows as 285 exact-name catalogue entries. Explicit one-at-a-time activation/restore of reviewed supported Income/Expense names uses existing guarded writes and retained-category limits; browse-only investments, savings, transfers, loans, assets, taxes, refunds/reversals and accounting-dependent names are not misrepresented as implemented transaction types. Existing custom categories/history and two-level category/subcategory structure remain.

### Changed

- Use actual Spec Kit specification/plan/tasks for catalogue-first delivery and a separately reviewed future accounts/ledger/investment/refund/tax migration roadmap. No automatic import/reclassification/upgrade, new transaction enum, SQL/API contract, ZIP export, push or hosted deployment.

## [0.13.2] — 2026-12-07

### Changed

- Keep categories and optional expense subcategories together in Configuration. Clarify parent/child hierarchy, active and archived child counts, optional-detail guidance and empty states; improve responsive layout and touch targets. Add a local configuration search that matches visible options and their subcategory names without changing or automatically saving financial data. Existing enable-upgrade, rename/archive/delete, history and account-isolation safeguards remain intact. No new screen, SQL, hosted deployment or automatic migration.

## [0.13.1] — 2026-12-07

### Changed

- Complete Stage 1 of the Dribbble-inspired UI refinement: original shared panel/control/spacing tokens, quiet theme-aware dashboard surfaces and explicit selected-month income/expense values above the existing cash-flow history chart. Retain green identity, system type, mobile targets and all existing finance/PWA rules.
- Record the inspected XELA references, licensing boundaries and Spec Kit requirements/plan/tasks under docs/specs/002-ledger-design-system. Later activity/form, budget/wealth and integrated/device review stages are planned, not implemented. No copied template assets, new runtime dependency, finance/API/schema, push or hosted deployment changes.

### Fixed

- Prevent a pending update banner from covering phone quick-entry controls using measured clearance; defer the banner while an individual transaction page is open. Keep updates explicit and preserve unsaved input.

## [0.13.0] — 2026-12-07

### Added

- Mobile-first pocket-ledger hierarchy, larger real touch targets and readable system typography; persistent labelled account bottom navigation and installation access on demo/account entry points. Added cross-engine mobile regression coverage and local Spec Kit constitution/spec/plan/tasks based on an attributed Unslop audit and the supplied guidance.

### Changed

- Retain the green brand, recorded-balance semantics, INR/paise/date/validation rules and demo/account separation. Full-page entry remains explicit-save; phone controls and safe-area/short-viewport actions are polished without new runtime dependencies. Private account pages/APIs remain network-only; offline account writes are not queued.

### Fixed

- Native install-prompt acceptance no longer falsely marks installation complete; standalone/appinstalled confirms it. Offline update attempts now explain reconnection without reloading or opening unrelated install help. Installation guidance distinguishes browser-local offline demo support from online account requirements.

## [0.12.6] — 2026-12-07

### Changed

- Organize all 21 root project guides, roadmap/status documents and phase notes under docs/ with a single navigation index. Keep only the conventional README, AGENTS, SECURITY and generated CHANGELOG at the root; database-local READMEs and GitHub templates stay alongside their governed files.
- Rebase documentation links and update maintenance/deployment references to the new locations; add a documentation layout/link verification command to local and CI quality checks. Preserve historical records and unresolved phase gates. Refresh the source ZIP outside the project; no finance runtime, SQL, hosted settings, repository push or deployment changes.

## [0.12.5] — 2026-12-07

### Changed

- Exclude generated screenshots from Git and source packages; preserve the original historical images outside the project with a separate downloadable archive. Keep all ZIP handoffs outside the main project and retain the separate reports archive.
- Include freshly generated screenshots in the existing 14-day GitHub Actions quality artifact, add a packaging policy regression guard and document historical evidence locations. No finance runtime, SQL, hosted settings, repository push or deployment changes.

## [0.12.4] — 2026-12-07

### Changed

- Exclude generated reports from Git and the clean source package while preserving the local evidence and a separate downloadable reports archive. Document local/CI artifact locations instead of broken repository links; existing phase results and unresolved gates are retained.
- Keep fresh GitHub Actions report uploads with explicit 14-day retention and warnings when outputs are absent; add a deployment-policy regression check for evidence exclusion and CI preservation. No finance runtime, SQL, hosted configuration, repository push or deployment changes.

## [0.12.3] — 2026-12-07

### Added

- GitHub-ready Cloudflare Workers + Supabase preparation: reusable read-only quality CI, local Worker build/dry-run/smoke checks, manually dispatched default-branch deployment with separate protected staging/production targets, explicit owner approval and environment-scoped token guidance. No repository push, hosted setup or deployment.
- Deployment configuration/guard tooling and eight unit cases, local environment examples, pull-request/security/dependency-review guidance and an operator deployment checklist.

### Changed

- Preserve dashboard runtime variables, bind each Worker to its own self-reference, route account/API requests through the Worker before static assets and set immutable versioned-asset versus no-store service-worker headers. Retain existing account isolation and PWA financial-data exclusions.

### Fixed

- Ignore Wrangler secret files, backup/key artifacts and generated shell output before the initial Git commit; redact platform request query strings to reduce exposure of Auth callback parameters. P8 hosted/security/recovery/device gates remain open.

## [0.12.2] — 2026-12-07

### Added

- Opt-in disposable local Supabase startup/verification tooling covering real PostgreSQL install/upgrade/rollback/replay, confirmed/unconfirmed Auth sessions, PostgREST owner isolation, supported-RPC lock contention/concurrent writes and isolated logical backup/restore reconciliation. No hosted connection or deployment.
- Six type-generation tool fixtures cover formatted aliases, check-only mode, drift, generation failure, incomplete schema and remote/unknown-flag rejection.

### Changed

- Replace the handwritten public database contract with reproducible locally generated types. Keep a narrow separately documented nullable-budget-RPC argument overlay; use SQL defaults for absent wealth cursors and non-null validated configuration JSON without weakening runtime validation.
- Record the local-stack acceptance evidence and recovery prerequisites separately from hosted/security/advisor/email/device gates, which remain unresolved and keep P8 incomplete.

### Fixed

- Local type generation now refuses incomplete output, formats deterministically, offers a non-writing drift check and replaces the contract atomically after successful generation.
- Isolate each embedded PostgreSQL suite in its own sequential worker pool after a full-run SIGKILL; keep all assertions, per-case database lifecycle and zero automatic retries.

## [0.12.1] — 2026-12-07

### Added

- Five P8 integrated local database acceptance cases reconcile transaction/taxonomy/budget totals, preserve historical labels through category changes and copy, verify owner isolation and whole-installer rollback/retry, and exercise a 1,001-row ledger alongside independent exact-bound wealth.

### Changed

- Document the integrated acceptance/recovery handoff and external release-gate matrix. P8 remains blocked on actual-stack/generated-types/Auth/PostgREST/concurrency/security/restore/device verification; this is not production certification and authorizes no hosted changes.

### Fixed

- Increase the sequential Chromium quality job timeout from 15 to 45 minutes to accommodate the expanded regression, HTTP fixture, build and performance stages without weakening tests or payload budgets. Synchronize the release guide current-version reference.
- Give the integrated embedded-database suite a dedicated sequential worker to avoid accumulating prior-suite WASM memory; retain fresh per-case databases, all assertions and zero automatic retries.

## [0.12.0] — 2026-12-07

### Added

- Fourth P7 slice: lazy online Account Wealth screens for manual assets/positive debts, exact INR item creation, metadata/archive, dated valuation corrections, explicit zero closure, full-owner as-of totals, cursor history and completed-month trend tables.
- Account-only date-context/revision checks, explicit saved-version reload and saved-state verification for uncertain create/valuation/metadata/close responses, with retained stable IDs and no blind retries or offline queue.

### Changed

- Reuse wealth layout styles without importing demo persistence; account form/history/trend navigation, busy Back guards, error focus, archived/incomplete/stale disclosures and responsive light/dark accessibility coverage are added. No SQL or hosted project changes.
- P7 local integration-ready exit is recorded after fixture verification, with real Supabase/type-generation/concurrency/security/backup/device gates explicitly pending. P8 is ready but not started or authorized; no hosted operations occurred.

### Fixed

- Returning from account wealth forms/history preserves overview as-of/archive/page-size/cursor state so items beyond the default first page remain reachable.
- The shared account request error now retains HTTP status so the wealth UI distinguishes conflicts from uncertain network/server responses without stripping or retrying submitted fields.

## [0.11.0] — 2026-12-07

### Added

- Third P7 integration slice: account wealth ledger and APIs for atomic manual asset/liability creation, append-only dated valuation corrections, metadata/archive changes, explicit zero closure, bounded as-of/history reads and completed-month trends. Account wealth screens are not included and P7 remains in progress.
- Canonical schema 1.3.0 / revision 4 appends owner-isolated wealth tables, lifecycle/identity/capacity guards, security-invoker revision-checked writes and full-owner aggregate reads without changing prior schema payloads.

### Changed

- Wealth API writes use independent contractVersion 1, stable operation/observation/revision IDs, exact non-negative integer-paise balances, server Asia/Kolkata date validation and explicit conflicts; no demo import, offline queue, automatic retry or transaction/budget side effect.

### Fixed

- Correct current application/schema metadata at the top of the delivery tracker after the prior budget handoff.

## [0.10.0] — 2026-12-07

### Added

- Second P7 integration slice: online account monthly overall caps, optional parent allocations, full-month spending and explicit previous-month limit copying with replacement/archive review. Wealth/history account integration remains pending.
- Canonical schema 1.2.0 / revision 3 appends owner-scoped budget/allocation tables, integrity and category-reference guards plus security-invoker read, preview and revision-checked atomic mutation RPCs; prior payloads remain unchanged.

### Changed

- Lazy account Budgets workspace keeps failed/offline/conflicting drafts in memory, supports explicit saved-version reload and browser Back, separates unallocated from remaining and never reads or uploads demo finance storage.

### Fixed

- Configuration displays budget references and prevents deleting referenced parents; archiving and retained allocation labels remain supported.

## [0.9.0] — 2026-12-07

### Added

- First P7 account integration slice: explicitly enabled account expense subcategories, version-aware configuration/transaction APIs, owner-scoped full-month breakdowns and parent/child filters. P7 account budgets and wealth remain unimplemented.
- Canonical schema 1.1.0 / revision 2 appends account taxonomy columns, identity/history/compatibility guards, account-only opt-in backfill and aggregate RPCs; the original schema-step payload remains unchanged.

### Changed

- Reuse storage-free taxonomy helpers and proven configuration/child/transaction components without reading or uploading demo finance data. Legacy accounts remain format 1 until explicit opt-in; upgraded clients require contractVersion 2 and preserve drafts on UPGRADE_REQUIRED conflicts.

### Fixed

- Account initialization can read upgraded configuration without stripping children; configuration and transaction drafts retain their opening base/revision/format instead of silently rebasing on a reload.

## [0.8.0] — 2026-12-07

### Added

- P6 demo net-worth history: explicit-date snapshots, completed month-end trends with exact-value coverage table, and bounded per-item revision history with retained superseded values.
- Correct a selected historical valuation through the full-page editor with exact-date prefill, append-only revision fences and return-focus restoration.

### Changed

- Label unknown pre-first valuations, incomplete known balances, as-of stale carry-forwards, archived balances and immutable closing zeros explicitly; complete-only trend points never plot unknown history as zero. No editable monthly-total store, account API or SQL change.

### Fixed

- Reloading a selected historical correction refreshes that date rather than the latest current balance; current totals with no eligible observations show Unknown instead of a fabricated zero.

## [0.7.0] — 2026-12-07

### Added

- P5 demo category budgets: atomic overall caps and optional parent allocations, zero/Not budgeted/Unallocated states, reconciled full-month spending and preserved renamed/archived identities.
- Confirmed Copy previous month previews active allocations, explicitly acknowledges archived exclusions and existing-target replacement, and never copies transactions or spending.
- Opt-in budget-v2 migration with retained v1 sources, verified interrupted-candidate resume, old-tab fork detection and recovery-copy coverage.

### Changed

- Protect budget-referenced parents from permanent deletion and preserve explicit past-month confirmations, shared-lock revision fences, failed-save inputs and offline operation. Account APIs, default transaction CSV and canonical SQL remain unchanged.

### Fixed

- Retain an open legacy budget draft when another tab upgrades its format; disable the old writer instead of discarding or silently submitting unsaved input.

## [0.6.0] — 2026-12-07

### Added

- P4 optional demo-only expense subcategories: expandable child management, searchable optional transaction selection, stable identity with recorded labels, child filters/details and reconciled parent/No subcategory reporting.
- Explicit verified workspace-v2 upgrade with retained legacy keys, interrupted-candidate resume, recovery-copy export, shared-lock revision checks and old-tab data-fork detection.

### Changed

- Keep the default seven-column transaction CSV unchanged; offer a separately labelled extended CSV with recorded Subcategory after Category.
- Lazy-load demo configuration and migration code to preserve existing initial-route payload limits; overall budgets and manual wealth remain compatible with the supported workspace manifest. Account payloads and canonical SQL are unchanged.

### Fixed

- Retain unsaved transaction input on cross-tab configuration refreshes and reject stale detail/editor/configuration writes rather than overwriting newer workspace data.

## [0.5.0] — 2026-12-07

### Added

- P3 manual net worth in the offline demo: assets, positive debts, dated balances, current totals, stale/unknown labels and retained same-date correction revisions.
- Explicit item rename/archive/restore and confirmed dated-zero closure preserve history without changing transactions or budgets; versioned local storage protects against stale and failed writes.

### Changed

- Added lazy-loaded Net worth access through the drawer/sidebar, Home and command palette while retaining four phone tabs; no history/trend UI, account wealth APIs or SQL changes.

## [0.4.0] — 2026-12-07

### Added

- Monthly overall budgets in the offline demo: explicit monthly caps, full-month spending and remaining, 80/100% warnings, confirmed past-month changes and deletion without changing transactions.
- Versioned browser-local budget storage with Web Locks, revision conflicts, retained failed-save input and read-only compatibility safeguards; no category allocations or account budgets yet.

### Changed

- Accepted the P1 design baseline and implemented only the requested P2 slice; kept four mobile tabs and added drawer/Home budget access with lazy-loaded budget and About screens.

## [0.3.2] — 2026-12-07

### Added

- P1 contract, migration and acceptance design with responsive illustrative screen studies; detailed review pending, no finance features or SQL implemented.

## [0.3.1] — 2026-12-07

### Changed

- Reorganized the unimplemented finance roadmap into low-to-high-complexity phases and added a progress register with dependencies, completion evidence and completed-work-only changelog rules.

## [0.3.0] — 2026-12-07

### Added

- Single canonical supabase/schema.sql, schema v1.0.0, with administrator-only version history, checksum-verified replay and build-time schema checks.
- Searchable Category and Payment method dropdowns in Add/Edit transaction, with keyboard selection and unchanged configured-option validation.
- Documented the approved plans for optional expense subcategories, monthly overall/category budgets and manual net-worth tracking; these features are not implemented yet.

### Changed

- Retired the original CLI SQL migration to a read-only historical archive; schema.sql is the sole maintained database definition.
- Require an appropriate version bump and changelog entry for every completed file-changing request; added a handoff/CI check for pending release notes.

## [0.2.0] — 2026-12-07

### Added

- Light, Dark and System appearance preferences, saved on the device and available offline.
- Version information and release notes in Settings → About.
- Validated semantic-version release tooling and a maintained changelog.

### Changed

- Add and Edit transaction now use individual full-page screens instead of pop-ups; validation and save logic are unchanged.
- Mobile navigation now has Home, Activity, Insights and Settings. Category and payment-method setup remains available through Settings and the drawer.

### Fixed

- Tablet header overflow and dark-mode chart contrast.
- Stable phone login layout while page controls initialize.

## [0.1.0] — Undated baseline

### Added

- Recorded baseline: INR demo transactions, configurable categories and payment methods, charts, CSV export and responsive navigation.
- Installable PWA with offline browser-local demo data.
- Separate integration-ready Supabase account code, migrations and access controls; no hosted project is configured.
