# raas paisa

**Current entry flow:** `/` opens the real account workspace (or its sign-in/setup gate). Legacy `/login`, `/signup`, `/forgot-password` and `/dashboard` URLs redirect to `/account` routes. Demo login/exploration entry points are removed; old browser-local records remain untouched and are not automatically imported. Supabase runtime settings are still required. See [account entry scope](docs/specs/011-real-account-entry/spec.md).

## Deployment

**Implemented source configuration (v0.19.10):** Cloudflare Workers Builds publishes directly from `main` using OpenNext. Custom promotion/native guards and GitHub production approvals/credentials are removed; all three GitHub quality jobs remain. Native deployment does **not** wait for post-push CI: configure required PR checks/protected main before enabling it. See the [deployment guide](docs/DEPLOYMENT.md#quick-setup-single-deployment-pipeline) for the owner-operated dashboard cutover and required runtime values. No hosted setting or deployment was changed here; no Pages migration or domain/runtime change.

**Worker browser compatibility (v0.19.12):** disable Wrangler name-preservation helpers in serialized theme scripts; real Worker Chromium checks now cover initialization before hydration and interactive themes. The account setup gate still requires valid **runtime** values, not only build variables; see [troubleshooting](docs/DEPLOYMENT.md#toolchain-warnings-and-troubleshooting).

## Toolchain

Use **Node 26.14.0** from `.node-version` with **npm 12.2.3** from `packageManager` before `npm ci`; GitHub selects/verifies the npm pin explicitly, and Cloudflare should select it from the manifest (verify its hosted install log). Reviewed install-script approvals are version-specific. See [toolchain warnings and troubleshooting](docs/DEPLOYMENT.md#toolchain-warnings-and-troubleshooting).

## Documentation

All project guides and phase notes are organized in **[docs/](docs/README.md)**. Start with the index for setup, deployment, backend, roadmap, status and verification guidance. Root Markdown is limited to this overview, maintenance rules, security policy and the generated changelog; database-local READMEs remain beside their SQL files.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](docs/EVIDENCE.md) for preservation and regeneration.

A responsive, India-first income and expense tracker with a calm light interface. The public app uses the **Supabase account area**; underlying browser-local demo components remain only as retained implementation/test coverage, without a public demo entry. This workspace preview has no live Supabase configuration.

## Mobile-first PWA

The pocket-ledger UI is designed for iOS/Android phone browsers with larger touch controls, readable system text, home-screen installation help and separate demo/account connectivity rules. See [mobile PWA guide and manual-device checklist](docs/MOBILE-PWA.md) and the [audit/specification](docs/specs/001-mobile-first-pwa/research.md). Browser emulation is not physical-device certification.

## Integrated verification

Local v0.12.2 disposable real-Supabase verification and generated types: [P8-LOCAL-STACK.md](docs/P8-LOCAL-STACK.md). Earlier cross-feature/recovery handoff: [P8-ACCEPTANCE.md](docs/P8-ACCEPTANCE.md). See [IMPLEMENTATION-TRACKER.md](docs/IMPLEMENTATION-TRACKER.md) for current status and unresolved hosted/email, security, intended-environment recovery and device gates. No production certification.

## Preview

Open the running website. It enters `/account`, which verifies the account session or redirects to real sign-in. Until all required runtime settings are configured, an explicit disabled setup screen is shown; no demo authentication is substituted.

### Retained browser-local components (no public demo entry)

- Former `/signup`, `/login`, `/forgot-password` and `/dashboard` demo entry routes now redirect to real account routes. The component inventory below documents retained code exercised only in the isolated legacy test app.
- Clearly labeled simulated signup/login, password visibility, validation, reset-email preview and logout. A client-side demo session controls navigation; this is **not secure access control**.
- Dashboard with recorded balance, monthly income, expenses, savings rate, monthly cash-flow bars and category donut.
- **Monthly budgets** in the offline demo: overall caps plus opt-in category allocations, full-month spending/remaining, Unallocated/Not budgeted/zero-allocation states and confirmed Copy previous month. See [P5-BUDGETS.md](docs/P5-BUDGETS.md) for the explicit upgrade, storage and scope limits.
- **Optional expense subcategories** in the offline demo, enabled through an explicit compatibility upgrade in Configuration. Stable identities, recorded labels, child filtering/drill-down and a separately labelled extended CSV; the default seven-column CSV stays unchanged. See [P4-UPGRADE.md](docs/P4-UPGRADE.md).
- **Manual net worth** in the offline demo: asset/liability items, dated balances, current/as-of totals, completed month-end trends, browsable valuation/correction revisions and explicit zero-balance closure. See [P6-HISTORY.md](docs/P6-HISTORY.md).
- Add/edit/delete transactions with income/expense categories, validated calendar dates, payment methods and notes. Money is stored as integer paise; decimal input is converted without floating-point multiplication.
- Search, month/type/category filters, transaction list, insights, CSV export, confirmations, toasts, settings, sample-data reset and mobile navigation.
- **Configuration:** payment methods and categories/optional subcategories; **Settings:** appearance, app/data and About. All financial changes retain explicit saves and history safeguards.
- **Overview / Insights separation (v0.18.0):** Overview/Home keeps summary cards, five recent matching entries and budget/net-worth shortcuts. Insights owns cash-flow/category charts and detailed breakdowns, with no repeated Overview summary cards. Charts are visible immediately on phones and desktops; complete chart data tables remain expandable. Existing Transactions and online account screens are unchanged.
- **Mobile-first refinements:** four-tab bottom navigation (Home / Activity / Insights / Settings), quick-add button, transaction cards, safe-area spacing, larger touch targets and full-page transaction forms.
- **Progressive Web App:** standalone manifest, app/maskable/Apple icons, install instructions, explicit update prompt and offline public shell.
- Buttons and accessible Radix Dialog primitives in a local shadcn-style component structure. `components.json` is supplied for future shadcn CLI additions.
- TanStack Query for the demo repository/cache and mutations; React Hook Form + Zod for form validation.
- **Transaction review:** TanStack Table 8.21.3 sorts description, category, date, payment method and numeric amounts before pagination. A shared sort selector works with phone cards; table headers expose sort direction. CSV exports every match in the selected order.
- **Collapsible desktop sidebar:** remembers the display preference in this browser; mobile retains the full labelled drawer and bottom tabs.
- **Entry details:** select a description to review the saved amount, category, date, payment method and note. Edit remains explicit-save; delete still requires confirmation. Cash-flow and category charts have expandable data tables.

## Supabase backend — runtime configuration required

See **[BACKEND.md](docs/BACKEND.md)** for the architecture, migration, API contract, setup and pending live-project checks. Open `/account/login` for real sign-in; it explains that account actions are disabled until runtime settings are configured.

Implemented: server-only Supabase SSR cookie sessions, PKCE confirmation/recovery callback, verified-user finance APIs, per-user RLS and explicit grants, database validation/history guards, revision-checked writes, server pagination/aggregates and a separate online account workspace. No admin/service-role client or automatic demo import exists.

Configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `APP_ORIGIN` **on the server only**, after reviewing/applying the migration to a development project. Missing/invalid settings fail closed. No hosted Supabase project, human account or external email was created/sent here; disposable local Auth test users were created and removed in the documented v0.12.2 verification. The removed public demo login is not used for real authentication.

## Retained legacy demo boundaries (implementation/test reference)

**In the isolated legacy test app only, use made-up credentials and transactions.** Its simulated passwords are not saved or verified and it creates no real accounts or emails. These limitations do not describe the real `/account` authentication flow. There are no banking connections.

The session name/email are in this tab's session storage. Transaction overrides and configuration are in this browser origin's local storage and are shared across all demo logins on that browser. They are **not private per-user cloud data**, encrypted storage, cross-device sync, or a durable backup. Sign-out does not delete transactions. Clearing browser storage removes overrides; sample entries reappear when no overrides exist. Reset sample data replaces saved entries, after confirmation. Export CSV first if you want to keep demo entries.

Seed data is illustrative, principally November/December 2026. Select another reporting month when adding entries on another date. Recorded balance uses the illustrative ₹24,500 opening balance plus all recorded income less expenses, independent of the reporting-month filter. Missing chart months mean no recorded entries, not verified zero real activity. Savings is `(income - expenses) / income`; no-income months show a dash. The app does not give financial advice.

## Stack

| Layer                       | Version / implementation                                     |
| --------------------------- | ------------------------------------------------------------ |
| Next.js App Router          | 16.5.1                                                       |
| React / React DOM           | 19.3.1                                                       |
| TypeScript                  | 5.9.x                                                        |
| Tailwind CSS                | 4.3.5                                                        |
| TanStack Table              | 8.21.3                                                       |
| TanStack Query              | 5.108.7                                                      |
| React Hook Form             | 7.92.0                                                       |
| Zod                         | 4.6.7                                                        |
| Supabase JS / SSR           | 2.120.0 / 0.12.7 installed; **not connected**                |
| OpenNext Cloudflare adapter | 1.21.0, configuration provided                               |
| UI                          | Radix Dialog/Slot, local Button/Dialog, Lucide icons, Sonner |

Dependency lockfile records exact installed versions. Earlier advisory counts are historical, not a current security certification; review current audit results before production. Use Node **26.14.0** (`.node-version`), now shared by local setup and CI. See the deployment guide for exact-version install-script approvals and intentionally retained upstream deprecations.

## Local commands

```sh
npm ci
npm run dev -- --port 3000
# Production preview
npm run build
npm start -- --port 3000
# Checks (production app on3000; Playwright starts isolated legacy fixture on3001)
npm run typecheck
npx playwright install --with-deps chromium
npm run test:e2e
npm run test:backend:http
# With a full LOCAL Supabase Docker stack only:
# npm run db:types
```

The server binds to `0.0.0.0`. Browser code uses relative navigation and no localhost API calls. No external fonts, analytics or remote imagery are required.

## Generated evidence

`reports/` and `screenshots/` are not needed to run/deploy the app and are excluded from Git/source ZIPs. Historical evidence remains local with a separate archive; CI uploads fresh reports as expiring artifacts. See [EVIDENCE.md](docs/EVIDENCE.md).

## GitHub and deployment preparation

**Start with [DEPLOYMENT.md](docs/DEPLOYMENT.md)** for separate staging/production Workers, runtime settings, approval gates and rollback limits. Since v0.19.5, successful main-push quality runs can automatically deploy the exact verified current revision to the protected production Worker; manual staging/production deployment remains available. Owner-configured credentials, production acceptance and environment protections still apply. No hosted provider setup or deployment is verified by this source handoff. Cloudflare Pages/static export is not the selected architecture.

## Deployment and live-project gates

`open-next.config.ts` and `wrangler.jsonc` are prepared for Cloudflare Workers. No deployment, Cloudflare account, domain, free-plan capacity or production compatibility is established merely by these files. `npm run build:cloudflare` builds the adapter output; deployment commands require the owner's explicit account configuration and approval.

Supabase integration code and `.env.example` are now provided, with a separate `/account` route family. Connecting a project still requires the reviewed migration, hosted Auth/SMTP settings, exact callback origins, actual-stack verification, type regeneration and advisors. See [BACKEND.md](docs/BACKEND.md); environment variables do not convert the **demo** routes to real auth.

**OpenNext warns that Node.js middleware support on Cloudflare is experimental.** Next16's session-refresh proxy uses that path. Worker runtime/session/cache acceptance remains a release gate, even though bundle compilation passes. No deployment is claimed.

## Verification

Production Next.js build, TypeScript and OpenNext Cloudflare Worker bundle compilation pass, with the middleware caveat above. The UI-only follow-up is documented in [UI-REVIEW.md](docs/UI-REVIEW.md). The generated service worker is verified identical in `public/sw.js` and the Cloudflare asset bundle. No hosted deployment or Cloudflare runtime/plan acceptance is claimed.

The v0.12.3 deployment-preparation checks passed locally: **23 focused PWA/version/account-boundary checks, 64 HTTP/browser fixtures, 12 release-tool tests, 6 type-generation-tool tests, 8 deployment-policy tests and 6 unconfigured local Worker smoke checks**. Production/adapter build, staging and production local dry-run bundling, TypeScript, release/schema checks and unchanged performance budgets pass. The full default 468-case and 19 real local-Supabase stages were last rerun in v0.12.2, not relabelled as fresh in this preparation-only request. See `reports/github-readiness/verification.json`. Remote GitHub Actions and hosted Auth/runtime remain unverified.

Existing coverage includes offline reload/create/edit/configuration, cache policy, keyboard/focus, all-matches demo CSV and responsive layouts. This is not security certification, a hosted Supabase test, an exhaustive accessibility audit or physical-device installation verification. A later disposable local-stack run supplies representative real Auth/PostgREST/RLS/concurrency/logical-restore evidence; see [P8-LOCAL-STACK.md](docs/P8-LOCAL-STACK.md). No hosted advisor run or physical-device acceptance occurred.

## Mobile and PWA

- On phones, **Home / Activity / Insights / Settings** remain reachable from the bottom navigation. App setup lives under **Settings → Open app configuration**, with Configuration also retained in the navigation drawer/sidebar. The mobile floating **+** is icon-only from v0.18.0, with a48px touch target and accessible Quick add transaction name; it opens the dedicated transaction entry screen; cards expose edit and delete actions without a horizontally scrolling table. Desktop uses a sortable table and a collapsible, labelled sidebar.
- Open the production preview in a **separate browser tab** on HTTPS (localhost also works). Use the download/install icon or **Settings → Install raas paisa**. Chrome/Edge can show a native install prompt when eligible. On iPhone, Safari → Share → **Add to Home Screen**. Installation availability depends on browser/platform; embedded previews may not offer it.
- Visit online first and wait for **Settings → Offline setup ready**. The initial worker downloads all current public app scripts/styles/icons and five anonymous demo shell routes atomically. You can then reload the dashboard and manage local entries and configuration offline. A new tab still uses the simulated demo login; real authentication is not provided.
- An offline status notice makes the device-only behavior explicit. Network status uses the browser's online/offline signal, not a server connectivity guarantee. Unknown routes and query-bearing navigations use a minimal offline fallback instead of caching arbitrary pages. No offline CSV file is stored by the worker.
- An available worker update shows **Update app**; finish or cancel an open form first because applying the update reloads the page. Installation/update never clears transaction or configuration storage. Earlier public shell caches are deliberately retained for old tabs/chunks and can consume storage over repeated releases; bounded version cleanup remains future work.
- Offline data lives in the **same browser-local storage as before**. This is not synchronization, encryption, secure authentication or backup. Browser/OS storage eviction, clearing site data or changing the preview origin can remove access to it. Installed and browser contexts may have different storage on some platforms. Export CSV to retain a copy of demo entries.

### Build and cache policy

`npm run build` runs Next.js and then `tools/build-pwa.mjs`, which generates `public/sw.js` from `pwa/service-worker.js` using the current build ID and exact static asset list. The OpenNext build invokes that package build and copies the freshly generated worker into `.open-next/assets`. Do not edit the generated worker directly. Worker registration is production-only; use `npm run build && npm start` to exercise offline behavior, not `npm run dev`.

The service worker precaches **anonymous public demo HTML with credentials omitted**, immutable build assets, manifest/icons and the offline fallback. It never saves live navigation responses, financial records, API responses, POST requests, authorization-bearing requests or third-party content to Cache Storage. Browser-local records remain in localStorage, outside that cache. The backend follow-up adds an explicit network-only early return for `/account`, `/account/*` and `/api/*`, covered by a cache-boundary test. Account HTML and financial API responses are never cached or replaced by the demo shell. Re-review this boundary before changing routing, adding personalized demo HTML or enabling offline cloud data.

## Configuration and Settings

**Current navigation (v0.16.1): separate Configuration and Settings screens.** This explicit user correction supersedes the v0.16.0 five-section hub. Sidebar/drawer/account workspace navigation opens each screen; Settings also retains an **Open app configuration** shortcut.

### Configuration

Only two sections:

- **Payment methods — How you pay and receive.** Initial section; exact21-name reviewed one-save setup, independent Income/Expense lists, search and custom add/edit/delete/archive/restore. Preview/cancel never writes. Existing/custom/archived IDs and historical aliases are preserved;100retained cap, stale-review/usage/last-active safeguards remain.
- **Categories — Categories & optional subcategories.** Independent Income/Expense lists, custom CRUD/archive visibility/search, existing history/children/budget guards. Optional expense children require the existing reviewed compatibility upgrade; no automatic migration, starter children or third level. Category library stays on demand with explicit supported per-item activation, not bulk import/accounting implementation.

### Settings

Only three sections, defaulting to Appearance:

- **Appearance — Light, dark or system.** Independent device-local appearance mode. The working tree also includes **Green / Blue / Purple / Amber coordinated palettes (v0.18.0)** (Green default); each labelled choice is an accessible native radio hit target. Palettes tint surfaces, borders, actions and charts without changing financial data.
- **App & data — Workspace, install & data safety.** Existing identity, fixed INR/Asia-Kolkata defaults and install/offline information. Demo includes sensitive plain-text recovery export and the confirmed sample-transaction reset, not a new all-data wipe. Accounts show online-only boundaries without demo recovery/reset pretending to be account backups. Reporting defaults remain read-only.
- **About — Version & release notes.** Loaded version/history, including offline demo access.

Account workspaces have an explicit Settings destination; duplicate full Appearance/About header disclosures are removed. The compact theme/install shortcuts remain. Five account destinations fit a single phone bottom-bar row with existing44pxminimum targets. Financial-data load failure does not hide account Settings.

Existing transaction records/labels/totals, category/child identities and method history remain. Switching sections never writes finance data. Invalid/quota/revision/conflict/offline-account errors preserve drafts and never report false success. Demo v1/v2 reuse locks/revisions; account v1/v2 reuse online full-configuration revision PATCH, never demo storage or an offline queue. Any compatibility upgrade requires explicit review/acknowledgement. No schema/API/dependency changes, bank/payment processing, credit/EMI/BNPL posting, mandate/Aadhaar service or automatic restore are enabled by these controls or labels.

[Spec Kit requirements](docs/specs/006-settings-configuration-split/spec.md) · [implementation plan](docs/specs/006-settings-configuration-split/plan.md).

## Quality / standards pass

Guided by the two attached website/UI standards, measurement-first performance optimization, Modern Web Guidance and an Impeccable-style audit/polish pass:

- Dashboard code is split from auth; login content renders in initial HTML. Bounded 25-record transaction pages avoid giant mobile/desktop DOMs. CSV still exports every filtered match.
- Higher-contrast labels, one auth H1/main landmark, skip link, named/active navigation, connected validation messages and focus return. Phone navigation is now a focus-trapped modal drawer.
- **Cmd/Ctrl+K** or the header search icon opens a fuzzy local command launcher. Arrow keys/Enter choose; Escape closes. It also offers add-entry and help actions. No additional single-letter shortcuts or remote queries.
- Active filter chips and result count; filtered-empty “Clear filters” action, delayed shared skeletons, browser-data reload retry and branded 404/error recovery.
- Failed saves preserve inputs and explain retry; error notifications stay until dismissed. Phone toasts sit below the top bar, not over the bottom tabs.
- Root ICO/SVG favicons, unique route metadata, noindex demo pages and baseline security headers. Set `NEXT_PUBLIC_SITE_URL` to a verified HTTPS production origin at build time to enable absolute social/canonical metadata; a 1200×630 local OG image is supplied. No invented domain, production sitemap or organization schema.
- `npm run audit:ui` writes local axe/screenshots. `npm run test:performance` runs three Lighthouse samples and enforces route payload and lab budgets against the production server. The GitHub Actions workflow is provided locally, not pushed or executed remotely.

Measured login mobile-lab median LCP improved from about 2.63s to 1.00s; the 1,000-record list test dropped from 53,343 to 1,689 DOM elements and about 881ms to 124ms interaction timing. These are synthetic localhost measurements, not real-device/field Core Web Vitals. See **[PERF.md](docs/PERF.md)** for raw evidence, methods and budgets, **[STANDARDS-REVIEW.md](docs/STANDARDS-REVIEW.md)** for all applicability decisions/deferred launch gates, and **[PRODUCT.md](docs/PRODUCT.md)** / **[DESIGN.md](docs/DESIGN.md)** for durable product/design context. No strict CSP, real authentication, analytics consent/legal compliance, physical-device certification or deployment is claimed.

## Appearance

Light, Dark and System modes are available in **Settings → Appearance**, and a compact Color theme selector is available on demo/account auth screens and wide desktop headers. System is the default; it follows device changes live. The device preference is saved separately as `raas_paisa_theme_v1`, is shared across demo/account views and browser tabs, and survives offline demo reload without changing financial data. next-themes 0.4.6 initializes the HTML theme before paint; semantic tokens cover surfaces, text, native form controls, dialogs and charts. The browser theme-color and demo notifications follow the resolved appearance. If browser storage is blocked, a choice may last only for the current page.

The appearance tests audit login/signup/recovery/account setup, dashboard, Settings, Configuration, Insights, Activity and category/transaction dialogs in dark mode at 320/390/768/1440px. They check the four-tab mobile navigation, saved preference, device changes, account consistency and offline reload. The isolated account gateway adds dark-mode account-layout/accessibility coverage at 390/1440px; it is not a live Supabase test or accessibility certification.

## Transaction entry screens

Add and Edit now replace the workspace view with a full individual screen on phones and desktop, rather than opening a modal/sheet. The shared form, validation schema, categories/payment options, paise conversion and demo/account save functions are unchanged. The background workspace remains mounted but hidden/inert, retaining the current filters, pagination and sidebar preference. Details and delete confirmations remain dialogs.

The entry screen has a labelled main landmark, one H1, device-theme support and normal document scrolling. Back, Cancel, Escape and browser Back return to the existing workspace without saving; only the existing submit handler writes an entry. The temporary `#add-transaction` / `#edit-transaction` location distinguishes screen navigation without introducing new online-only routes or changing PWA/account cache boundaries. These are in-session screens, not bookmarkable transaction routes; reloading does not restore an unsaved draft. Existing errors continue to preserve form values for retry, and close controls remain disabled while saving.

`tests/transaction-screen.spec.ts` explicitly verifies no modal overlay, one visible main landmark, light/dark layouts and accessibility at 320/390/768/1440px, browser Back, Cancel and edit cancellation without data changes. All **85** default tests and **9** isolated HTTP gateway checks pass; the account checks still use a test double, not hosted Supabase.

## Versioning and changelog

Current version: **0.18.0**. The owner lifted the prior hold and approved **21 December 2026 as the release-history label**, not a statement of today. This compatible local release combines colour palettes, Overview/Insights separation and the icon-only mobile entry control. No remote release or deployment is implied. Open **Settings → About raas paisa → Release notes** to see the loaded version and release history, including offline. The account workspace has the same About section. Earlier `0.1.0` is recorded as an undated baseline, not an invented historical release date.

- `lib/release-history.json` holds shipped releases and pending Unreleased notes; `CHANGELOG.md` is generated with `npm run release:notes`.
- `npm run release:check` validates version/lock/history/changelog agreement and runs before production builds.
- `npm run release -- patch` (or `minor` / `major`) previews a semantic-version bump without writing; add `--write` only after review. Empty pending notes and inconsistent metadata fail closed.
- `npm run test:release` runs 12 isolated tooling tests, including dry runs, metadata drift, concurrent-writer locks and guarded local Git tags.
- `npm run release:tag` previews an annotated version tag; `-- --write` creates it only in a clean committed project repository. No repository, commit, tag, remote push or deployment was created here.

See **[RELEASING.md](docs/RELEASING.md)** for the exact release workflow, version policy, Git prerequisites and PWA update behavior. Transaction validation, save handlers, stored records and backend policies are unchanged.

## Single-file Supabase schema

**Use `supabase/schema.sql` — schema version 1.4.0 / revision 5 — as the sole maintained database definition.** Paste the entire file into Supabase SQL Editor as the project database administrator, initially on a fresh development project. It records installed versions/checksums in an administrator-only ledger and skips matching applied steps on rerun without rewriting user records. Future schema work appends immutable versioned steps to this same file.

`npm run db:schema:check` enforces file/version/checksum consistency before builds. `npm run test:schema` checks the canonical SQL against PostgreSQL/WASM, including the original finance/RLS behavior and installer lifecycle. CLI migration application is disabled to prevent two competing sources. The original SQL is retained under `supabase/archive/` only for historical reference.

If earlier unversioned finance tables already exist, the installer stops rather than adopting or erasing them. Back up and request reviewed adoption SQL; **never drop data or manually seed the ledger to bypass this guard**. See [supabase/README.md](supabase/README.md) for full steps, upgrade policy and verification limits. This file does not configure Auth/email, connect the app or deploy anything.

## Searchable transaction options

Category and Payment method in the shared Add/Edit transaction screen are searchable dropdowns. Focus a field (or use its arrow) to browse existing options; type a case-insensitive partial name to filter, then click/tap an option or use arrow keys and Enter. Home/End move through an open list. Escape first dismisses the list without leaving the transaction screen; Tab/outside click dismisses it and retains the chosen value. Empty searches show the available list; no-match queries show a recovery message. The current saved selection is identified separately while searching.

Search text is temporary UI state, not a new category/payment method and not a form value until a configured option is chosen. Existing type-specific configuration, historical-label eligibility, validation, integer-paise conversion, demo persistence and account save handlers are unchanged. Use Configuration to create new options. The same local filtering works offline; there is no remote search dependency or database schema change.

`tests/searchable-select.spec.ts` covers 320/390/768/1440px layouts, open-list accessibility, keyboard and dismissal behavior, configured-value-only saves and offline income selection. Configuration regressions retain custom lists and recorded labels. The isolated account fixture also selects both searchable fields before saving.

## Required change policy and next feature plans

Every completed file-changing request now receives an appropriate semantic-version bump and a changelog update before handoff; `npm run release:verify` checks for pending notes and is included in CI. See `AGENTS.md` and `docs/RELEASING.md`. This is a completion policy, not an automatic version bump on every intermediate build.

**[FEATURE-ROADMAP.md](docs/FEATURE-ROADMAP.md)** records the user-selected plan: two-level expense categories with optional subcategories, monthly overall/category budgets without rollover, then manually valued asset/liability net worth. The original planning request did not implement them. The P2 slice below adds overall budgets in the demo only; P6 adds demo wealth history/trends. P3 adds current manual net worth; P4 adds optional demo-only subcategories; P5 extends overall budgets with category allocations and copying through explicit upgrades. P2–P6 did not change account payloads/schema; the separately authorized P7 taxonomy slice below adds account format 2 and canonical schema 1.1.0/revision 2.

## Phased roadmap and progress tracking

[FEATURE-ROADMAP.md](docs/FEATURE-ROADMAP.md) now orders delivery from lower to higher complexity: contracts/design → overall monthly budget demo → current manual net worth demo → optional expense subcategories → category budget integration → net-worth history → account/schema integration → final cross-feature readiness. High-risk compatibility/security design happens up front and tests accompany every slice.

[IMPLEMENTATION-TRACKER.md](docs/IMPLEMENTATION-TRACKER.md) is the single progress register, with dependencies, statuses, phase checklists, blockers and completed-work journal. P0 is planning setup only; see the register for each later phase’s verified scope. Changelog entries describe verified completed scope, never future feature promises. See `AGENTS.md` for the standing maintenance rule.

### P1 design review

[P1-DESIGN.md](docs/P1-DESIGN.md) records the proposed contracts, migration/recovery and acceptance baseline, using the confirmed product choices. [P1-UX.html](P1-UX.html) provides standalone illustrative light/dark screen studies. The user accepted this baseline by instructing continuation to P2. These artifacts remain design references, not runtime implementations or database changes.

## Monthly overall budgets — offline demo

Open **Budgets** from the sidebar/mobile drawer, the Home **Plan your monthly budget** shortcut, or the command palette. The phone bottom bar stays at four tabs. Budget links use the cached `/dashboard#budgets/YYYY-MM` shell, including offline reloads.

- Choose any calendar month from 1900 through 2100. Explicitly create/edit/delete one overall limit for that month. The cap is ₹0.01–₹9,99,99,999.99 with exact integer-paise storage.
- Spending includes **every expense in the month**, not the Activity filter, search or current page. Income is excluded. Show remaining (including negative overspend), 80% warning, fully used and over-budget text. A missing budget is Not set, never a fabricated zero. Budgets never block a transaction.
- Past-month creation/changes/deletion require explicit confirmation using the Asia/Kolkata month. Changing the amount clears the acknowledgement. Deletion always has a separate confirmation and never deletes transactions.
- The versioned `raas_paisa_demo_budgets_v1` envelope uses Web Locks and expected envelope/record revisions. Cross-tab or missed-notification conflicts preserve input; Reload saved version explicitly replaces it with the current saved amount. Invalid/newer data fails closed instead of being replaced. Unsupported secure-browser locking makes budgets read-only.
- Storage-full/unavailable errors retain form input. Browser Back/Cancel leave without saving; navigation is guarded while a save waits for the shared lock. No draft recovery across refresh is promised.
- Data is shared across demo logins on this browser origin, not private per-user data, encrypted backup or cloud sync. Clearing site storage loses budgets. Transaction CSV does **not** export budgets, and resetting sample transactions leaves budget caps unchanged.
- The retained budget-v1 format has no allocations/copy-month. The optional P5 upgrade adds them without changing retained caps; see the category-budget section below. No rollover or account budget API/table is included. Manual net worth is a separate module below. This P2/P5 budget slice added no SQL; see the current canonical schema version above. No hosted changes occurred.

Budget implementation: `lib/budgets.ts`, lazy-loaded `components/budget-workspace.tsx`; acceptance checks: `tests/budget-policy.spec.ts` and `tests/budgets.spec.ts` (B01–B06). The About panel is also lazy-loaded in the demo to preserve the original initial-page JS budgets.

## Manual current net worth — offline demo

Open **Net worth** in the sidebar/mobile drawer, use Home’s **View your net worth** shortcut or the command palette. The four phone tabs are unchanged. The lazy screen uses `/dashboard#net-worth`, so the anonymous cached shell supports offline entry/reload without a new online route.

- Explicitly create an asset or liability and its initial dated balance atomically. Asset groups: Cash & bank, Investments, Property, Other asset. Debt groups: Credit card, Home loan, Personal loan, Vehicle loan, Other liability. Name is editable; kind/group stay fixed after the first observation.
- Balances are non-negative INR values (zero allowed), up to ₹99,99,99,99,999.99, parsed exactly into integer paise. Liabilities are positive amounts owed. Net worth subtracts liabilities once; a negative total is valid. No bank feeds, automatic prices or transaction-derived values.
- Current values use each item's latest eligible valuation date and newest correction, **not the sum of its observations**. Dates after today in Asia/Kolkata are rejected. Values become stale after **more than 35 calendar days**. Missing earlier/eligible values are unknown, not invented zeros; partial totals are labelled known balances.
- Every explicit dated update is retained. Same-date saves append a correction revision and display the existing observation before saving. Entering an older date does not replace a newer current balance. The history-ready format is stored from the first write; **P6 exposes valuation history, explicit-date correction, as-of totals and completed month-end trends** without a new storage format.
- Editing an item can archive/restore it. Archived balances remain in totals and an explicit disclosure. Closing is a separate confirmed action: record zero on or after the latest valuation date, retain earlier history and prohibit later observations. Earlier-date corrections remain possible; no reopening or hard deletion is offered.
- A strict `raas_paisa_demo_wealth_v1` envelope stores items and observation revisions in one write. Shared Web Locks plus expected store/item/observation revisions protect participating clients. Stale, quota and storage failures retain form input. Invalid/newer formats and unsupported migration metadata fail closed; the supported P4 workspace v2 manifest remains compatible; absent locking makes new wealth writes read-only. Back/Cancel never save; pending saves guard navigation.
- Limits: 100 retained items, including archived/closed, and 50,000 observation revisions. Browser quota may be reached sooner; no history is trimmed automatically. No encrypted/durable backup or dedicated wealth CSV is included; transaction CSV does not export wealth. P4’s raw recovery-copy export can include the wealth key but is not a restore/import workflow. Clearing site storage loses these values, and all demo logins on the same origin share them. Resetting sample transactions does not clear wealth.
- Wealth edits never change transactions, Recorded balance, configuration or budget caps/spending. No account wealth API/table or SQL change is included. This P3/P6 wealth slice did not change SQL; see the current canonical schema version above. No hosted project or deployment was changed.

Implementation: `lib/wealth.ts`, `components/wealth-workspace.tsx` and lazy screen CSS. Acceptance: `tests/wealth-policy.spec.ts` / `tests/wealth.spec.ts` (W01–W06). Actual phase evidence and the next authorization gate remain in `docs/IMPLEMENTATION-TRACKER.md`.

## Optional expense subcategories — offline demo

Open **Configuration → Preview subcategory upgrade**, review the unmapped count and compatibility acknowledgement, then explicitly enable subcategories. Expense parents begin with empty children. Expand a parent to manage its children; the full-page transaction editor adds a searchable **Subcategory (optional)** field with **No subcategory**. Income/payment methods stay unchanged.

Recorded parent/child labels, IDs, paise amounts and dates survive the upgrade. Renames/archive keep historical choices valid only in their saved context. Activity can filter children/No subcategory, details show snapshots, and Insights reconciles stable parent totals with children plus unassigned spending. Normal CSV stays seven columns; **Activity → Filters → Export CSV with subcategories** is the explicit eight-column alternative.

The single v2 workspace envelope and shared Web Lock protect participating writers. Exact legacy keys remain retained; an atomic manifest pointer activates the verified candidate. Old-tab v1 changes produce a visible fork and block new writes. **Do not reactivate stale v1 data after v2 writes.** Export recovery copies privately; no automatic merge/rollback/restore or encrypted cloud backup is offered. See [P4-UPGRADE.md](docs/P4-UPGRADE.md) for storage limits, interrupted upgrades and recovery. Manual wealth remains an independent v1 store. Overall budgets retain v1 until the separate P5 category-budget upgrade; then the independent budget-v2 store is used.

Implementation: `lib/demo-workspace.ts`, `lib/demo-manifest.ts`, lazy configuration/child/recovery/report screens. Acceptance: `tests/taxonomy-policy.spec.ts`, `tests/taxonomy.spec.ts` (T01–T06), plus unchanged-account schema/HTTP fixtures. Account subcategories/APIs/SQL and category budget allocations are not enabled by this demo update.

## Category allocations and Copy previous month — offline demo

After enabling stable taxonomy identities in Configuration, open **Budgets → Preview category budget upgrade**. Existing overall caps move to a verified budget-v2 envelope with empty allocations; legacy keys remain retained. The new full-page form saves cap/allocation rows atomically, accepts zero category amounts, shows Unallocated separately from actual Remaining and labels unplanned category spending Not budgeted. Every child/No subcategory expense counts once, with Unmapped visible overall. Renames/archive preserve historical identities and allocation snapshots; referenced parents cannot be permanently deleted.

**Copy previous month** previews limits only, explicitly lists archived exclusions and requires acknowledgement before replacing an existing target. Past-month corrections still require confirmation; source/target/workspace revisions are checked under the shared Web Lock. Cancel never writes; conflicts/quota failures keep input. Deletion removes the cap/allocations together, never transactions. There is no rollover or automatic allocation.

Read [P5-BUDGETS.md](docs/P5-BUDGETS.md) before upgrading, especially the old-tab fork and no-stale-v1-rollback rules. Configuration's raw recovery-copy export includes retained/initial/active budget keys; it is sensitive plain text, not an automated restore or durable encrypted backup. Normal transaction CSV and account APIs/SQL remain unchanged. Implementation: `lib/category-budgets.ts`, `lib/category-budget-data.ts`, lazy category-budget screens. Acceptance: `tests/category-budget-policy.spec.ts` and `tests/category-budgets.spec.ts` (A01–A05).

### Net-worth history (P6 demo)

See [P6-HISTORY.md](docs/P6-HISTORY.md) for as-of snapshots, completed month-end trends, valuation revisions and explicit historical corrections. No account API or SQL changes are included. Phase status lives in [IMPLEMENTATION-TRACKER.md](docs/IMPLEMENTATION-TRACKER.md).

## Account expense taxonomy — first P7 slice

After reviewed application of the canonical schema and separate account/Auth setup, **Account → Configuration → Enable account subcategories** explicitly upgrades only that account. The shared category/child managers and searchable editor use owner-isolated APIs; recorded parent/child labels, paired filters and full-month breakdowns are preserved without importing demo data. Upgraded accounts require versioned writes; failed/offline edits keep drafts and are never queued. See [P7-ACCOUNTS.md](docs/P7-ACCOUNTS.md). At this taxonomy handoff P7 remained in progress. Later budget, wealth API and wealth UI/local-exit slices below supersede that status; the later P8 local-stack evidence is recorded separately; hosted verification remains pending. Nothing is connected or deployed by this local release.

## Account monthly budgets — second P7 slice

After account format-2 opt-in, **Account → Budgets** offers overall INR limits, optional parent allocations (including zero), full-month spending/remaining and separate Unallocated/Not budgeted states. Save/delete and previous-month copy are explicit, revision-checked and online-only; past edits, replacement and archived exclusions require confirmation. Failed/conflicting drafts stay in memory until explicit saved-version reload, Cancel/Back or page exit. Referenced parents must be archived rather than deleted. No demo finance data is read/imported, no transactions are copied, and no offline write is queued. See [P7-BUDGETS.md](docs/P7-BUDGETS.md) for APIs, direct-client privilege limits, tests and recovery. At this budget handoff P7 remained In progress; later wealth API/UI and local-exit sections below supersede its feature status. Later P8 local-stack results are recorded separately; hosted gates remain pending. Local releases are not hosted deployments.

## Account wealth ledger/API — third P7 slice

Version 0.11.0 adds owner-isolated manual asset/liability ledger APIs: atomic initial values, append-only dated corrections, metadata/archive, explicit zero closure, as-of totals/history and completed-month trends. Canonical schema 1.3.0/revision 4 retains all earlier payloads. These routes never import demo data or change spending/budgets. At the v0.11.0 backend-only handoff account wealth screens were not yet delivered; the v0.12.0 UI slice below now supplies them. Demo wealth remains separate. See [P7-WEALTH-API.md](docs/P7-WEALTH-API.md) for contracts, privilege limits and verification. See the later UI/local-exit handoff below for current status; actual-stack verification and hosted operations are not implied.

## Account wealth screens — P7 local integration-ready handoff

Version **0.12.0** adds **Account → Wealth**: exact manual assets/positive debts, as-of/unknown/stale totals, archived balance disclosure, item metadata, dated valuation corrections, explicit zero closure, cursor history and completed-month trend tables. Failed/offline/conflicting drafts remain in memory; uncertain responses lock retry until an explicit stable-ID/current-state check. No demo data import, browser finance persistence, offline write queue or transaction/budget side effect. See [P7-WEALTH-UI.md](docs/P7-WEALTH-UI.md).

This v0.12.0 handoff is historical. [P8-LOCAL-STACK.md](docs/P8-LOCAL-STACK.md) records subsequent real local Supabase/generated-type/concurrency/logical-restore verification at v0.12.2. Consult the [tracker](docs/IMPLEMENTATION-TRACKER.md) for current phase status and unresolved hosted/security/recovery/device gates. No hosted SQL or deployment occurred; canonical schema remains 1.3.0/revision 4.

## Personal lending and borrowing — v0.19.0, account-only

The account workspace now has a separate **Lending & borrowing** ledger for interest-free INR loans, partial repayments and retained repayment history. It shows **People owe you** and **You owe people** totals; explicit correction/void/delete guards protect saved balances. It never automatically changes transactions, budgets or net worth, reads contacts, sends messages or imports local-demo data. Schema revision5 is prepared locally only; actual hosted activation is a separate authorized action. See [usage, schema activation and verification limits](docs/PERSONAL-LOANS.md) and the [implementation tracker](docs/IMPLEMENTATION-TRACKER.md) for release status.
