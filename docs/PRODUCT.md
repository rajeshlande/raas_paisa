# raas paisa — product context

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

## Surface: Operate

A calm India-first income/expense **local interactive demo**, not a marketing funnel. Primary job: record an entry, review a reporting month, find/edit records, and configure categories/payment methods. Visible name is “raas paisa”; keep `raas_paisa` internal storage keys to preserve existing data.

## Scope and guardrails

- INR, integer paise, Indian formatting, Asia/Kolkata dates. Fictional credentials and transactions only.
- Signup/login/reset are simulated. Browser-local records are shared across demo logins; no secure account boundary, bank connection, email, analytics or cloud sync.
- Explicit saves for money, no optimistic financial writes or silent autosave. Failed writes must preserve form inputs. Deletion/reset always confirm with the safe action first.
- PWA installs an anonymous public demo shell. Offline readiness needs an online visit; never cache live personalized responses, API data or financial records.
- Desktop sidebar/table, phone bottom tabs/cards and focus-trapped navigation drawer. Keep primary actions accessible without shortcuts.
- No fabricated production URL, support inbox, organization, reviews, analytics consent, or integration state.

## Next integration work (not included)

Real auth/RLS/database, data migration and cross-tab conflicts, secure sync/backups, real support and privacy/legal policy, production deployment/monitoring and physical-device QA. Re-review cache and CSP policies before any of these ship.

## UI-only follow-up acceptance

The requested scope is UI/UX only. No Supabase project, authentication, database policy, server route or webhook was added. The demo boundaries above are unchanged.

Completed: persistent desktop sidebar collapse; keyboard-accessible sorting shared by desktop rows and mobile cards; sorting before bounded pagination and all-matches CSV; read-only transaction details with safe edit/delete handoff; complete cash-flow and category data tables; direct supporting copy and responsive header fixes. Exact finance/configuration storage keys and integer-paise calculations are unchanged. One new storage key stores only the sidebar display preference.

`tests/ui-composition.spec.ts` adds nine checks. Together with the existing suite, 56 checks cover the intended behavior in bundled Chromium. Native popover compatibility, Safari/Firefox, assistive-technology sessions and physical-device PWA installation still require separate verification before release.

## Backend follow-up — supersedes the earlier UI-only scope for new work

The user subsequently selected an **integration-ready backend**, without live project changes. The original demo remains browser-local; real account code lives only under `/account` and `/api/auth`/`/api/finance`. Server-validated Supabase sessions, PKCE flow, owner RLS, schema/business-rule migrations, revision checks, bounded reads and an online account UI are implemented. No Supabase project, SMTP delivery, hosted migration or deployment is claimed. See BACKEND.md for activation and release gates, including real-stack tests, advisors, abuse controls and the OpenNext experimental middleware warning.

The new default suite passes 71 checks, plus 8 separate HTTP-contract fixture checks. Full cloud parity with the demo's charts/CSV/offline features is not an acceptance claim for this foundation.

## Current roadmap and release discipline

See `docs/FEATURE-ROADMAP.md` for the approved planning direction: expense Category → optional Subcategory, monthly overall/category budgets without rollover, and manual asset/liability valuations for net-worth history, in that order. These features are not implemented by the planning work. Existing legacy transactions must remain valid and no valuation may silently become income/expense spending.

Every completed request that changes project files must update the changelog and apply an appropriate app-version bump before handoff. See `AGENTS.md` and `docs/RELEASING.md`; do not leave completed work only as Unreleased notes. The canonical database source remains `supabase/schema.sql` with independent versioning.

## Rephased delivery/progress policy — supersedes earlier feature-order advice

Use P0–P8 in `docs/FEATURE-ROADMAP.md`, not the earlier category → budget → net-worth ordering. Start with contracts, then independently verifiable overall budgeting/current manual balances before more complex legacy taxonomy, allocations/history and cloud integration. Use `docs/IMPLEMENTATION-TRACKER.md` as the sole status/completion register. The original planning work did not implement finance features; consult the tracker for subsequent verified slices and remaining scope. Record actual phase/subtask completion with evidence/version and a completed-work changelog entry; never mark planned work shipped.
