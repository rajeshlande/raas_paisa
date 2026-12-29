# raas paisa

A mobile-first, India-first income and expense tracker with a personal-finance
workspace for budgets, net worth and personal lending. Built with Next.js and
Supabase, and packaged as an installable Progressive Web App (PWA).

[![CI](https://github.com/rajeshlande/raas_paisa/actions/workflows/quality.yml/badge.svg)](https://github.com/rajeshlande/raas_paisa/actions/workflows/quality.yml)
![Node](https://img.shields.io/badge/Node-26.14.0-339933)
![npm](https://img.shields.io/badge/npm-12.2.3-CB3837)
![Next.js](https://img.shields.io/badge/Next.js-16.5.1-000000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4)

> **Status:** Supabase account features are implemented in code but are **not**
> connected to a hosted project by this repository. Configure the environment
> variables below and apply the database schema to activate them. No hosted
> deployment is included or claimed — see [Deployment](#deployment).

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Project structure](#project-structure)
- [Available scripts](#available-scripts)
- [Testing and quality](#testing-and-quality)
- [Database](#database)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Versioning and releases](#versioning-and-releases)
- [Security](#security)
- [Contributing](#contributing)
- [License](#license)

## Features

**Entry flow**

- `/` opens the real account workspace, or its sign-in / setup gate when
  Supabase runtime settings are missing. Legacy `/login`, `/signup`,
  `/forgot-password` and `/dashboard` URLs redirect to `/account` routes.
  See the [account entry scope](docs/specs/011-real-account-entry/spec.md).
- There is no public demo login. Browser-local demo components are retained
  only for isolated legacy test coverage; old browser-local records are left
  untouched and are never imported automatically.

**Money tracking**

- Add, edit and delete income/expense transactions with categories, optional
  subcategories, payment methods, notes and validated calendar dates.
- Amounts are stored as integer paise; decimal input is converted exactly,
  without floating-point multiplication.
- Search, month/type/category filters, a sortable transaction table (phone
  cards on mobile), entry details, confirmations, toasts and CSV export of
  every filtered match in the selected sort order.
- Overview / Insights split: Overview keeps summary cards and recent entries;
  Insights owns cash-flow and category charts with expandable data tables.

**Budgets, net worth and lending**

- Monthly overall budgets with optional category allocations, full-month
  spending/remaining, Unallocated / Not budgeted states and Copy previous month.
- Manual net worth: asset/liability items with dated valuations, corrections,
  as-of totals, staleness warnings, zero-balance closure and month-end trends.
- Account-only **Lending & borrowing** ledger for interest-free personal loans:
  people-owe-you / you-owe-people totals, partial repayments and retained
  repayment history. See [PERSONAL-LOANS.md](docs/PERSONAL-LOANS.md).

**Configuration and Settings**

- **Configuration:** payment methods and categories (with optional expense
  subcategories via an explicit compatibility upgrade).
- **Settings:** appearance (Light / Dark / System plus Green / Blue / Purple /
  Amber palettes), app and data safety, install/offline status, and About with
  version and release notes.

**Account workspace (Supabase)**

- Server-only Supabase SSR cookie sessions, PKCE email confirmation/recovery
  callback, verified-user finance APIs, per-user Row Level Security and
  explicit grants, revision-checked writes and server pagination/aggregates.
- Account data is fully separate from browser-local demo data: no automatic
  import, no offline write queue, and failed/offline edits keep the user's
  draft instead of reporting false success.

**Mobile-first PWA**

- Installable standalone app (manifest, app/maskable/Apple icons, install
  instructions and an explicit update prompt).
- Offline public shell: after the first online visit, demo browsing and
  entry management keep working offline. Account and API responses are
  network-only and are never cached. See the
  [mobile PWA guide](docs/MOBILE-PWA.md).
- Phone-first navigation: four-tab bottom bar (Home / Activity / Insights /
  Settings), quick-add button, full-page transaction forms, safe-area spacing
  and accessible touch targets.

**Accessibility and polish**

- Accessible Radix Dialog primitives, skip link, labelled navigation, focus
  management, connected validation messages, keyboard-friendly command
  palette (`Ctrl/Cmd + K`), and searchable category/payment selects.
- No external fonts, analytics or remote imagery are required at runtime.

## Tech stack

| Layer            | Technology                                                                 |
| ---------------- | -------------------------------------------------------------------------- |
| Framework        | Next.js 16.5.1 (App Router), React 19.3.1, React DOM 19.3.1                |
| Language         | TypeScript 5.9                                                             |
| Styling / UI     | Tailwind CSS 4.3.5, Radix UI (Dialog, Slot), Lucide icons, Sonner toasts   |
| Data fetching    | TanStack Query 5.108.7, TanStack Table 8.21.3                              |
| Forms            | React Hook Form 7.92.0 with Zod 4.6.7 validation                           |
| Backend          | Supabase (PostgreSQL, Auth, RLS) via `@supabase/supabase-js` 2.120.0 and `@supabase/ssr` 0.12.7 |
| PWA              | Service worker generated at build time (`tools/build-pwa.mjs`)             |
| Testing          | Playwright (Chromium + WebKit), axe-core, Lighthouse                       |
| Tooling          | Node 26.14.0, npm 12.2.3 (pinned), Supabase CLI 3.6.0                      |

Exact installed versions are recorded in `package-lock.json`.

## Prerequisites

- **Node.js 26.14.0** — pinned in [`.node-version`](.node-version) and enforced
  by `engines` in `package.json`.
- **npm 12.2.3** — pinned via the `packageManager` field. CI installs and
  verifies this exact version before `npm ci`; locally, use Corepack
  (`corepack enable`) so the pin is selected automatically.
- **Git** — required for cloning and for the (opt-in) local release-tag tooling.
- **Supabase project (optional)** — only needed to enable account features.
  Demo-mode local development works without any hosted project.

## Getting started

```sh
git clone https://github.com/rajeshlande/raas_paisa.git
cd raas_paisa

# Install dependencies (use the pinned Node/npm versions above)
npm ci

# Configure environment variables (see table below)
cp .env.example .env.local
# Edit .env.local and fill in your Supabase values

# Development server (http://localhost:3000)
npm run dev
```

Notes:

- The app binds to `0.0.0.0`. Browser code uses relative navigation only —
  no `localhost` API calls — so the same build works behind any host/proxy.
- Without Supabase settings, `/` shows an explicit disabled setup screen for
  the account workspace. No demo authentication is substituted.
- Database/generated-type commands require a reviewed local Supabase stack;
  see [BACKEND.md](docs/BACKEND.md) and [supabase/README.md](supabase/README.md).

### Production build

```sh
npm run build   # Next.js production build + PWA worker generation
npm start       # serve the production build (default port 3000)
```

Use the production build (not `npm run dev`) to exercise offline/PWA behavior:
service-worker registration is production-only. Do not edit the generated
`public/sw.js` directly — it is regenerated from `pwa/service-worker.js` on
every build.

## Environment variables

Copy `.env.example` to `.env.local` for local development. **Never commit real
credentials:** `.env*` files are git-ignored (only `.env.example` is tracked),
and secrets must never be pasted into chats, issues or commits.

| Variable | Required for | Description |
| -------- | ------------ | ----------- |
| `SUPABASE_URL` | Account features | Your Supabase project URL. Server-only. |
| `SUPABASE_PUBLISHABLE_KEY` | Account features | Supabase publishable (anon) key. Server-only. **Never** use a `service_role` / `sb_secret` key in the browser or in this app. |
| `APP_ORIGIN` | Account features | Exact browser origin of the deployed app, e.g. `https://your-domain.example` or `http://localhost:3000`. No trailing path. Used for auth callback redirects. |
| `NEXT_PUBLIC_SITE_URL` | Optional | Verified HTTPS origin used at build time for canonical/Open Graph metadata. Not used for auth redirects. |

When all three account variables are absent, cloud accounts are disabled and
the app fails closed with a setup screen. See
[BACKEND.md](docs/BACKEND.md) for the full activation checklist (schema,
Auth/SMTP settings, callback origins and verification).

## Project structure

```text
app/            Next.js App Router routes and API handlers (/account, /api/finance/*)
components/     UI components (workspace screens, dialogs, charts)
lib/            Domain logic: transactions, budgets, wealth, loans, Supabase clients,
                configuration, themes, release history
pwa/            Service-worker source (generated into public/ at build time)
public/         Static assets, manifest and icons (sw.js / offline.html are generated)
supabase/       schema.sql — the single maintained database definition (+ archive/)
tests/          Playwright end-to-end and policy specifications
tools/          Build, check, audit and release tooling (incl. tools/tests/)
docs/           Project guides, specs and phase records (indexed by docs/README.md)
```

Root Markdown is intentionally limited to `README.md`, `AGENTS.md`,
`CHANGELOG.md` and `SECURITY.md`. Everything else lives under `docs/` —
see [Documentation](#documentation).

## Available scripts

| Script | Purpose |
| ------ | ------- |
| `npm run dev` | Start the development server on `0.0.0.0:3000` |
| `npm run build` | Production build (runs `release:check` + `db:schema:check` first, then Next.js and the PWA worker generator) |
| `npm run cloudflare:build` / `cloudflare:deploy` | Cloudflare Workers Builds build/deploy commands (OpenNext, production) |
| `npm start` | Serve the production build |
| `npm run typecheck` | TypeScript type-checking (`tsc --noEmit`) |
| `npm run test:e2e` | Playwright end-to-end tests (Chromium) |
| `npm run test:mobile:webkit` | Mobile WebKit/PWA browser checks |
| `npm run test:backend:http` | Account HTTP/API fixture checks (test doubles, no hosted Supabase) |
| `npm run test:schema` | Canonical SQL checks against PostgreSQL/WASM |
| `npm run db:schema:check` | Verify `supabase/schema.sql` version and checksums |
| `npm run db:types` / `db:types:check` | Regenerate / verify generated database types (local stack required) |
| `npm run check:docs` / `test:docs` | Documentation layout, link and index checks |
| `npm run test:toolchain` | Node/npm pins, lockfile and CI workflow guards |
| `npm run test:build-safety` | Middleware convention and build-artifact checks (run after `build`) |
| `npm run test:pwa-build` / `test:colour-themes` | PWA output and theme regressions |
| `npm run audit:ui` | axe accessibility audit with screenshots (local evidence) |
| `npm run test:performance` | Lighthouse samples with payload/lab budgets (production server) |
| `npm run release:check` / `release:verify` | Validate release metadata, history and changelog agreement |
| `npm run release -- patch\|minor\|major` | Preview a semantic-version bump (add `--write` after review) |
| `npm run release:notes` / `release:tag` | Regenerate `CHANGELOG.md` / preview a local annotated version tag |

## Testing and quality

- **Tool tests:** `node --test tools/tests/*.mjs` — release tooling, docs
  checks, toolchain pins, PWA build output and theme bootstrap.
- **Browser tests:** Playwright specs in `tests/` cover offline behavior,
  cache policy, keyboard/focus, budgets, wealth, taxonomy, loans and
  responsive layouts. Install browsers once with
  `npx playwright install --with-deps chromium`.
- **CI:** the credential-free [quality workflow](https://github.com/rajeshlande/raas_paisa/actions/workflows/quality.yml)
  runs two jobs on pushes to `main` and on pull requests:
  `chromium` (full checks + production build + performance budgets) and
  `mobile-webkit` (mobile WebKit/PWA checks).
- Generated evidence under `reports/` and `screenshots/` is git-ignored local
  evidence (CI uploads fresh copies as expiring artifacts) — see
  [EVIDENCE.md](docs/EVIDENCE.md). It is not needed to run the app.

> Passing local/CI checks is not a security certification, a hosted Supabase
> test, or physical-device verification. Open hosted/device gates are tracked
> in [IMPLEMENTATION-TRACKER.md](docs/IMPLEMENTATION-TRACKER.md).

## Database

`supabase/schema.sql` (schema **1.4.0**, revision 5) is the single maintained
database definition. Apply the whole file in the Supabase SQL Editor on a
fresh development project; it is idempotent via an administrator-only version
ledger and never adopts or erases pre-existing unversioned tables silently.

```sh
npm run db:schema:check   # consistency gate (also runs before production builds)
npm run test:schema       # PostgreSQL/WASM behavior checks
```

Full steps, upgrade policy and limits:
[supabase/README.md](supabase/README.md) and [BACKEND.md](docs/BACKEND.md).
The schema file configures no Auth/email settings and deploys nothing by itself.

## Deployment

Cloudflare Workers Builds (OpenNext) is configured in this repository for
git-connected auto-deployment: connecting the repo in the Cloudflare
dashboard (production branch `main`, build command `npm run cloudflare:build`,
deploy command `npm run cloudflare:deploy`) publishes the production Worker
`raas-paisa` on every push to `main`. Set `SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY` and `APP_ORIGIN` as **runtime** variables on the
Worker in the dashboard — build-time values alone are not sufficient. Full
dashboard steps and troubleshooting: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
Until the owner completes that one-time dashboard connection, no deployment is
claimed here. The app also runs locally as a standard Next.js Node server:

```sh
npm ci --omit=dev   # or your platform's install step, with the pinned npm
npm run build
npm start           # listens on 0.0.0.0:3000 by default
```

On the deployment host, set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and
`APP_ORIGIN` (exact HTTPS origin) as server/runtime environment variables —
build-time values alone are not sufficient for the account setup gate — and
keep the `prebuild` release/schema checks enabled.

## Documentation

All guides and phase records live in [`docs/`](docs/README.md); start with
that index. Key documents:

| Document | Contents |
| -------- | -------- |
| [docs/README.md](docs/README.md) | Documentation index (start here) |
| [BACKEND.md](docs/BACKEND.md) | Account architecture, API boundaries, activation checklist |
| [supabase/README.md](supabase/README.md) | Canonical schema, application and upgrade policy |
| [MOBILE-PWA.md](docs/MOBILE-PWA.md) | Mobile/PWA behavior and physical-device checklist |
| [PRODUCT.md](docs/PRODUCT.md) / [DESIGN.md](docs/DESIGN.md) | Product intent and interface principles |
| [FEATURE-ROADMAP.md](docs/FEATURE-ROADMAP.md) | Approved scope, dependencies and acceptance criteria |
| [IMPLEMENTATION-TRACKER.md](docs/IMPLEMENTATION-TRACKER.md) | Single source of phase status and open gates |
| [RELEASING.md](docs/RELEASING.md) | Version policy and controlled release workflow |
| [SECURITY.md](SECURITY.md) | Security policy |
| [CHANGELOG.md](CHANGELOG.md) | Generated release history |

## Versioning and releases

Current version: **0.19.13**. Versions follow
[Semantic Versioning](https://semver.org/): patch for fixes and
documentation-only updates, minor for compatible features, major for
incompatible contract changes. The human-readable history lives in
[`lib/release-history.json`](lib/release-history.json) (source of truth) and
the generated [`CHANGELOG.md`](CHANGELOG.md); the in-app **Settings → About**
screen shows the loaded version and notes, including offline.

Every completed file-changing request records its change under *Unreleased*
and applies a controlled bump before handoff (`npm run release:verify` must
pass; see [AGENTS.md](AGENTS.md) and [RELEASING.md](docs/RELEASING.md)). A local
version bump creates no Git tag, remote release, deployment or hosted database
change by itself.

## Security

See [SECURITY.md](SECURITY.md) for the security policy and reporting guidance.
In short:

- Supabase keys used by this app are server-only environment variables; the
  browser receives cookie sessions, never a `service_role` key.
- `.env*` files (except the blank `.env.example` template) are git-ignored.
  Never commit credentials, session cookies, raw financial exports or dumps.
- Account APIs are online-only, owner-scoped by Row Level Security, and
  excluded from the PWA cache (`no-store`).

## Contributing

This is a private project; contributions are from repository collaborators.

1. Create a branch from `main`, then a pull request (see the
   [PR template](.github/pull_request_template.md)).
2. Keep demo (browser-local) and account (online) data strictly separate;
   never claim a connected/deployed backend that is not configured.
3. Run the relevant checks before requesting review: `npm run typecheck`,
   `npm run check:docs`, `npm run release:verify`, plus affected tests/builds.
4. Record the change in `lib/release-history.json` and apply the controlled
   version bump described in [Versioning and releases](#versioning-and-releases).
5. Put guides and records under `docs/` and keep
   [IMPLEMENTATION-TRACKER.md](docs/IMPLEMENTATION-TRACKER.md) as the only
   progress/status source. Follow [AGENTS.md](AGENTS.md) for standing rules.

## License

Private project — all rights reserved. No license file is included and no
open-source or commercial rights are granted at this time.
