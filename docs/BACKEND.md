# Supabase backend — integration handoff

### Public entry update

Real account authentication is the public default. `/` and legacy `/dashboard` redirect to `/account`; `/login`, `/signup` and `/forgot-password` redirect to their corresponding `/account/...` routes. No demo login/exploration links remain on account entry screens. Underlying demo code/local records are retained, not deleted or automatically imported. Missing/invalid runtime configuration remains a disabled setup screen. Set all three **runtime** values on the actual Worker target: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (must start `sb_publishable_`) and `APP_ORIGIN`; build-only variables are not sufficient. PWA launch/shortcuts and offline retry point to the account area; private pages and entry redirects are never precached. No schema change is included in this entry update.

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

## Status and boundary

**Implemented and locally tested; not connected to a live project.** The selected scope was an integration-ready backend without live project changes. No hosted project, human account, external email, hosted database migration, webhook, cron job, deployment or plan capacity was created or verified. The later v0.12.2 follow-up created and removed disposable local Auth test users and a local stack only.

Two deliberately separate experiences exist:

| Area                                                                                                   | Behavior                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/login`, `/signup`, `/forgot-password`, `/dashboard`                                                  | Existing browser-local demo. Simulated credentials, sample data and offline local writes. Never use sensitive data here.                                             |
| `/account/login`, `/account/signup`, `/account/forgot-password`, `/account/reset-password`, `/account` | Supabase email/password integration. Server-validated session, owner-scoped database access, online-only writes. Disabled with a setup explanation until configured. |

The account workspace includes server-paginated/sorted transactions, search/type filters, signed INR details, create/edit/confirmed delete, monthly totals, a zero-opening recorded balance, and category/payment configuration. Advanced demo charts and CSV export remain in the demo; this pass does not claim full cloud feature parity. No automatic demo import, offline cloud queue, banking integration, account deletion, OAuth or realtime subscription is provided.

## Integrated acceptance handoff

[P8-LOCAL-STACK.md](P8-LOCAL-STACK.md) records the v0.12.2 real disposable local-stack/types/concurrency/logical-restore evidence and remaining intended-environment gates. The stack has been removed; the public preview remains unconfigured. [P8-ACCEPTANCE.md](P8-ACCEPTANCE.md) is the earlier fixture-only/recovery handoff. Only [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md) owns current status. PGlite and HTTP doubles remain distinct from the new real-stack evidence.

## GitHub and Workers deployment preparation

[DEPLOYMENT.md](DEPLOYMENT.md) provides the v0.12.3 repository/CI and owner-controlled staging/production deployment steps, exact runtime setting/redirect requirements, cache restrictions and unresolved hosted Auth/runtime gates. Local unconfigured workerd smoke now passes; this is not the real hosted Auth/PKCE/refresh acceptance. The Node middleware experimental warning remains. No hosted migration/configuration/deployment occurred.

## Architecture

Browser → same-origin Next.js route handler → request-scoped Supabase SSR client using the **publishable key and the user's cookie session** → PostgREST/RLS. There is no service-role/admin client.

- `lib/supabase/server.ts`: server-only cookie client, `HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS, `cache: no-store`. No tokens are written to browser local/session storage.
- `middleware.ts` (default Edge compatibility convention): refreshes sessions before rendering `/account` pages, forwards updated request cookies, preserves response cookies and applies private cache headers. API handlers own their cookie writes.
- `lib/backend/context.ts`: each finance request calls **`auth.getUser()`**, rejects missing/unconfirmed/anonymous users and uses the verified `user.id`. A demo session or a client-supplied owner ID never authorizes a request.
- `lib/backend/schema.ts`: strict Zod input contracts, exact decimal-to-paise conversion, date/length bounds, sort allowlist, bounded pagination and required mutation revisions.
- `lib/backend/http.ts`: exact trusted-Origin checks on mutations, JSON-only bounded streaming body reads, generic provider errors and private/no-store responses. Cookies are not a substitute for RLS.
- `components/cloud/*`: separate online account UI. Shared transaction/editor/configuration surfaces accept explicit copy and state; no remote data repository is substituted into demo storage functions.

Display names from user metadata are escaped by React and used **only for display**, never authorization. The app's sign-out is current-session/local scope, not a guarantee that every device/access token is immediately revoked.

## Database model and guards

**Canonical source: `supabase/schema.sql`, schema v1.4.0 / revision 5.** Paste the entire file into Supabase SQL Editor as the project database administrator. It includes the finance model below, an administrator-only version ledger, immutable checksummed steps, repeat-safe installation and a newer-version guard. See [supabase/README.md](../supabase/README.md) for application and upgrade rules. The earlier CLI SQL is archived unchanged under `supabase/archive/`; do not apply it as a second source or installation step. Existing unversioned legacy objects require reviewed adoption SQL, never a destructive reset.

| Object                         | Purpose                                                                                                                                                                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public.finance_configuration` | One owner-keyed configuration document with a revision and update timestamp. Preserves the existing income/expense category and payment-list structure; contract 2 adds optional expense children through explicit account opt-in. |
| `public.finance_transactions`  | UUID transaction/owner keys, title, income/expense type, positive integer-paise amount, category/method label snapshots, calendar date, note, revision and UTC audit timestamps.                                                   |
| `public.finance_summary(date)` | Owner-scoped monthly income/expenses and lifetime recorded balance. Exact SQL sums are returned as strings; the route rejects totals outside JavaScript's safe integer precision.                                                  |
| `public.finance_usage()`       | Owner-scoped counts for category and payment labels; the UI does not download all historical transactions to compute configuration usage.                                                                                          |
| `finance_private.*`            | Non-exposed schema containing validation and trigger functions. All are security-invoker, with explicit grants/revocations and an empty search path.                                                                               |

Both tables enable and force RLS. SELECT/INSERT/UPDATE/DELETE policies restrict rows by `(select auth.uid()) = user_id`; UPDATE includes both `USING` and `WITH CHECK`. Anonymous table/RPC privileges are revoked. Authenticated configuration DELETE is **not granted**, avoiding a client-triggered cascade of all entries.

Database checks/triggers independently enforce owner immutability, option structure, uniqueness, at least one active option, historical-name preservation, non-deletion of used options, valid category/payment choices for new transactions and retention of original historic choices while editing. Transaction writes lock the owner's configuration row to serialize against configuration changes. Revision numbers and timestamps are generated by triggers rather than accepted as authoritative client values.

The application PATCH/DELETE queries include the expected revision. A stale or unavailable row returns **409**, never a blind overwrite. Direct Data API clients still require RLS and database validation, but must also include their own revision predicates for optimistic concurrency. Representative supported budget/wealth RPC contention and stale writes now have real multi-connection local evidence; general transaction/configuration races and load testing remain intended-environment gates. WASM tests alone remain sequential emulations.

Indexes begin with `user_id`, including `(user_id, date desc, id desc)` for reporting/list access and `(user_id, type, date desc)` for common filters. No privileged view or security-definer function is introduced. There are **no sample transaction inserts** in the canonical file. The version ledger stores installation metadata only.

## API contract

All account API responses are private/no-store. Mutating browser requests must send an `Origin` exactly matching `APP_ORIGIN`; cross-site writes fail. No CORS wildcard is enabled. The account endpoints do not support bearer-token or third-party API clients in this pass.

| Method/path                              | Input / behavior                                                                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/session`                 | `action`: login/signup/forgot/reset/logout, plus required email/password/name fields. Passwords 12–128 characters. No password logging or application persistence.                |
| `GET /api/auth/callback`                 | Exchanges a one-time PKCE `code`. Destinations are fixed to the account workspace or password reset; `next`/arbitrary redirects are ignored.                                      |
| `POST /api/finance/workspace`            | Idempotently creates default configuration for the verified user. Does not create financial records or overwrite existing configuration.                                          |
| `GET /api/finance/configuration`         | Configuration, revision and account-wide usage counts.                                                                                                                            |
| `PATCH /api/finance/configuration`       | `{ configuration, revision }`; strict schema plus database business rules.                                                                                                        |
| `GET /api/finance/transactions`          | Required `month=YYYY-MM`; optional page, limit (1–100; default 25), type, category, search (description), sort and direction. Returns `{ items, count }`. The UI requests25 rows. |
| `POST /api/finance/transactions`         | UUID `id` plus title/type/amount/category/date/method/note. Amount is a decimal string, converted to paise server-side. Duplicate IDs return409, not a second insert.             |
| `PATCH /api/finance/transactions/:id`    | Full editable fields plus expected `revision`. Owner always comes from verified auth.                                                                                             |
| `DELETE /api/finance/transactions/:id`   | `{ revision }`; deletes only the matching owner/revision.                                                                                                                         |
| `GET /api/finance/summary?month=YYYY-MM` | Monthly totals and lifetime recorded balance, not limited by the current table page.                                                                                              |

An interrupted response may leave a successful write whose acknowledgement was lost. Check the account view before retrying; a stable draft UUID prevents duplicate retry inserts. Failed/409 edits retain form inputs. No automatic financial mutation retry or optimistic success is used. Long histories use offset paging/exact counts for now; benchmark keyset pagination and query plans before high-volume use.

## Local setup — do not run against an existing hosted database

The CLI is pinned to **3.6.0**. It generated `supabase/config.jsonc`; these instructions follow that version's help output. Do not substitute older v2 flags without checking `--help`.

A real minimal disposable local stack was installed and verified in the v0.12.2 follow-up, then removed. Follow [P8-LOCAL-STACK.md](P8-LOCAL-STACK.md) for prerequisites, loopback/startup limitations, explicit disposable guards and repeatable commands. Do not run these against an existing user database or on an untrusted/shared network.

`npm run db:types` targets the **local** stack only. The current `database.types.ts` is generated from the installed canonical public schema, not handwritten. Generation refuses incomplete output and atomically writes formatted definitions; `npm run db:types:check` checks drift without mutation. The separately reviewed `database-contract.ts` overlays only four nullable budget-RPC scalar inputs that SQL signatures cannot describe. All other generated definitions remain intact. Regeneration requires an installed canonical schema and review/typecheck/tests; never reset a database to generate types.

Copy `.env.example` to an ignored `.env.local` and configure:

```dotenv
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=your_local_publishable_key
APP_ORIGIN=http://localhost:3000
```

Get the actual publishable key from the local stack's status output or the owner's hosted project. Use a modern **`sb_publishable_…`** key; this implementation intentionally rejects secret/service-role keys and legacy JWT keys. The example above is not a real key. Keep all three values server-side—no `NEXT_PUBLIC_` prefix is required. For a hosted environment, both URLs must use HTTPS. `APP_ORIGIN` is the exact browser origin with no path, userinfo, query or fragment; forwarded host headers are not trusted for redirects or mutation authorization.

Restart the app after changing settings. Partial/invalid settings fail closed. `/account/login` shows setup guidance when disabled; the demo is never a fallback identity. Do not paste database passwords, access tokens or service-role keys into this conversation or source control.

## Hosted project activation checklist — pending owner approval

1. Select an **empty development project** first. Review the SQL for existing-name conflicts and take a backup before touching an existing schema. No hosted migration/link/reset command was executed here.
2. Apply the complete reviewed `supabase/schema.sql` in SQL Editor as the project database administrator, following `supabase/README.md`. Verify explicit grants and RLS through the Data API, not just SQL as the `postgres` owner.
3. Set Site URL to the canonical app origin and allow these **exact** redirect URLs (replace the origin):
   - `https://your-app.example/api/auth/callback`
   - `https://your-app.example/api/auth/callback?flow=recovery`
4. Enable email/password with **email confirmation**, disable anonymous sign-ins, require at least 12 characters, enable refresh rotation and review password-change reauthentication settings. The local config prepares these basics; it does not change any hosted Auth setting.
5. Keep email templates compatible with the default Supabase confirmation-link/PKCE code redirect flow. This app exchanges `code`; it does **not** implement an alternative `token_hash`/`verifyOtp` endpoint. Test templates, signup and recovery in the same browser that requested the link. Overlapping PKCE requests can supersede an earlier verifier—use the latest link. Configure SMTP delivery and check spam/bounce behavior before public access.
6. Add the three server environment values, configure HTTPS cookies and verify proxy/CDN cache behavior. Never cache account HTML/RSC, auth responses, redirects or finance APIs at the CDN.
7. Run the real-project tests below with **two disposable test users**. Review Supabase security/performance advisors and `EXPLAIN` plans using representative data.
8. Configure and test provider Auth rate limits, abuse controls/CAPTCHA as appropriate, and durable edge/application rate limits before public release. **No distributed application rate limiter is implemented or claimed here.** Do not use per-process memory as production protection. Our server-mediated login requests may share an upstream IP, so test provider limits with the actual hosting topology.
9. Configure redacted monitoring, no auth callback query-string/token/password logging, retention/privacy policies, backup/restore drills and a reviewed account/data deletion lifecycle. No fake support inbox or audit service exists.
10. Rerun full and production-only dependency audits on the approved lockfile. The known Terser advisory was locally resolved in0.17.2; clean audit results and a passing build are not complete intended-environment security certification.

### Cloudflare caveat

Account refresh now uses the default-Edge `middleware.ts` convention rather than Next16's Node-only `proxy.ts`. This avoids the adapter's experimental Node-middleware path; it does not hide its warning or migrate the whole application to Edge. Pages and APIs remain Node-runtime code. A compiled Edge-manifest gate and local workerd Auth-double tests cover SSR, stale/chunked cookie refresh/clearing, private headers, cross-origin rejection and logout.

Next.js warns that the **middleware filename convention is deprecated**. It is deliberately retained as an adapter compatibility bridge until Node Proxy is supported/stable for this deployment. Do not blindly run the rename codemod: it would restore the experimental adapter path. Review support before future Next/OpenNext upgrades. Real hosted sessions/email/provider revocation, actual Worker settings and production runtime acceptance still require the approved [external acceptance worksheet](P8-EXTERNAL-ACCEPTANCE.md). No deployment or hosted certification is claimed.

## PWA and privacy boundary

`pwa/service-worker.js` returns before any cache/navigation fallback handling for `/account`, `/account/*` and `/api/*`. It precaches only anonymous demo HTML with credentials omitted and public static assets. It never saves live account HTML, session cookies or finance API responses. Account data is not written to demo localStorage/sessionStorage, and cloud writes are not queued offline. All existing demo storage keys and offline behavior are preserved.

This cache boundary has a regression test. Review older workers/tabs and test the update path during deployment. No browser cache policy guarantees privacy on a shared unlocked device, and no hosted backup/encryption/availability promise is made by this code.

## Original backend-preparation verification (historical)

- **71/71 regression/database checks:** existing56 plus six SQL policy/trigger tests, six server-input/HTTP-policy tests and three disabled-account/PWA-boundary tests.
- SQL runs the actual migration on **PGlite 0.6.3 (PostgreSQL/WASM)**, with an explicitly mocked `auth.users`/`auth.uid()` environment and real non-owner SQL roles. Covers two-owner isolation, anonymous denial, ownership/constraint guards, historical labels, option use, revisions and owner-only aggregates. It is not a hosted Supabase test or a concurrent/load test.
- **8/8 additional HTTP integration checks** run a production Next server against `tests/fixtures/supabase-gateway.mjs`. This is a **test double**, not real Auth/PostgREST. Covers cookie-backed login, PKCE callback/recovery, current-session sign-out, CRUD/revisions, origin/content-type gates, owner-scoped request construction, no-store, inline conflict/failure retention and account UI at 390/1440px. It is never imported by application code; the runner terminates it afterward.
- Automated axe checks report no violations in the tested demo, disabled-account and fixture-account states. Not accessibility certification or physical-device verification.
- TypeScript, source formatting, Next production build, OpenNext compilation and unchanged demo performance budgets pass. Local simulated-mobile login median LCP about 904ms, TBT 105ms, CLS 0; no hosted-auth or field-performance claim.

Reproduce with the production demo server on 3000 (no Supabase env):

```sh
npm run build
npm start -- --port 3000
# In another terminal:
npm run test:e2e
npm run test:backend:http
npm run test:performance
```

The HTTP runner uses isolated local ports 3002/54330, a fake publishable key and fictional users; no project credentials are needed. Do not expose the fixture service or configure a deployment to use it. Default regression checks expect the main preview to be **unconfigured**; use a separate environment for real-project testing.

### Still required in the intended environment

The disposable local run does not certify confirmation/recovery email delivery or PKCE, expired/reused/invalid codes, refresh rotation and expiry/revocation, every allowed/denied mutation or configuration/transaction race, high-volume behavior, CORS/CDN/runtime/rate-limit/SMTP configuration, advisor/dependency/exposure review or production recovery objectives. See [P8-LOCAL-STACK.md](P8-LOCAL-STACK.md) for the precise representative checks and same-cluster logical-restore limitation. No hosted project or advisor scan was run; physical-device/manual assistive-technology acceptance is also pending.

## Skill/reference review

Applied relevant parts of [Supabase's skill](https://github.com/supabase/agent-skills/tree/main/skills/supabase) and [Postgres best practices](https://github.com/supabase/agent-skills/tree/main/skills/supabase-postgres-best-practices): explicit privileges with RLS, owner-scoped UPDATE checks, cached identity expressions, indexed owner/FK access, exact money/calendar/timestamp types, safe search paths and avoiding unnecessary privileged functions. Also checked current SSR-client, cookie/caching, password-auth and PKCE documentation and the changelog. This is a scoped implementation, not a claim of exhaustive skill compliance or a production security audit.

## Canonical-schema follow-up

The single-file workflow supersedes the old CLI-migration installation instructions. `npm run test:schema` now passes **14/14** checks (six existing finance/RLS tests plus eight installer/file lifecycle tests), using the exact `supabase/schema.sql` payload. No account finance table, policy, validator or save-handler behavior was changed. Source consistency is checked by `npm run db:schema:check` before builds and in the supplied CI definition. Schema/app versions are independent.

The archive is reference-only; do not mix it with canonical installation. The unchanged old migration has no version ledger, so a project that applied it requires actual schema inspection and reviewed adoption SQL. No hosted database, SQL Editor session, Auth configuration or deployment was executed here.

> The P7 sections below record incremental handoffs. The final wealth-UI/local-exit section and sole tracker describe current status; earlier pending-feature statements are historical.

## P7 first slice — account taxonomy, not full P7 completion

[P7-ACCOUNTS.md](P7-ACCOUNTS.md) details the additive format-2 account configuration/transaction contract, stable parent/child identities, full-month taxonomy breakdown and explicit atomic account opt-in in canonical schema 1.1.0 / revision 2. The original step-1 payload stays byte-identical. The tables/grants/RLS remain owner-scoped and all new functions are security-invoker with empty search paths. Old HTTP bodies fail with 409/UPGRADE_REQUIRED after account opt-in; direct JSON writes cannot strip child arrays or downgrade. The next delivered budget slice is described below; wealth ledger/API is delivered in the later slice below; account wealth screens remain pending. Full-stack generation, real Auth/PostgREST and hosted/concurrency/security/backup gates are pending; P7 is In progress in the sole tracker.

## P7 second slice — account budgets

[P7-BUDGETS.md](P7-BUDGETS.md) documents online-only owner budgets/allocations, full-month spending, confirmed preceding-month copying and canonical schema 1.2.0 / revision 3. Atomic RPCs check source/target/configuration revisions and past-month confirmation; direct owner DML has RLS/integrity checks but is not the supported confirmation/CAS protocol. Account wealth screens and full-stack/type generation/concurrency/production review remain pending; the ledger/API is described below. No hosted schema application or deployment occurred.

## P7 third slice — account wealth ledger/API, screens pending

[P7-WEALTH-API.md](P7-WEALTH-API.md) documents atomic manual item/valuation creation, append-only corrections, metadata/archive, explicit dated-zero closure, full-owner as-of totals, keyset history and completed-month trends in canonical 1.3.0/revision 4. Wealth format 1 is independent of taxonomy opt-in. Owner invoker grants enforce RLS/integrity/history while revision/consent protocol requires the supported RPC/API. This backend slice does not add account wealth screens; P7 remains In progress and actual-stack/type-generation/concurrency/security/backup gates remain pending. Nothing was hosted or deployed.

## P7 fourth slice — account wealth UI and local exit

[P7-WEALTH-UI.md](P7-WEALTH-UI.md) adds the lazy account wealth overview/forms/history/closure/trend screens and stable-ID uncertain-response handling without demo data imports or schema changes. That v0.12.0 handoff left actual-stack/type-generation/Auth/PostgREST/concurrency/security/restore/device checks pending. The later [P8-LOCAL-STACK.md](P8-LOCAL-STACK.md) supplies representative real local evidence; remaining hosted/security/recovery/device gates and current phase status belong to the tracker. No hosted project/deployment changed. Earlier slice status statements above are historical.

## Separate account personal loans

[PERSONAL-LOANS.md](PERSONAL-LOANS.md) describes the interest-free lending/borrowing section, integer-paise partial repayments, retained void history, revision guards and separate all-record receivable/payable totals. Schema1.4.0/rev5 adds owner-only reads and a constrained write RPC without editing earlier payloads. No transaction/budget/net-worth effects, contact access, demo import, offline queue or hosted SQL. The reviewed RPC overlay is manual, not regenerated database types; new canonical PGlite/HTTP-double checks do not replace actual-stack/hosted verification. See the sole tracker for release status.
