# Feature 007 — UI UX audit improvements

User authorization: plan and implement the 14 recommendations in `docs/UI-UX-PRO-MAX-AUDIT.md` using GitHub Spec Kit. Reporting label requested by user: 21 December 2026; historical release dates are not rewritten. Maintained project constitution and AGENTS apply.

## User scenarios & testing

### US1 — Reliable, safe transaction entry (P1)

- Dropdown never intercepts the form action area (UX-01); opening and selecting remains keyboard/touch accessible.
- Untouched empty fields show no error until submit; entered invalid data validates after blur. Failed submit exposes a focusable linked summary (UX-02/05).
- Application update activation is refused while an edited form remains open; saving/canceling releases the guard. No draft text goes to storage/cache (UX-03).

### US2 — Readable, understandable lists (P2)

- Semantic typography and 44px effective action targets improve mobile readability (UX-04/06).
- Form shows workspace/type/active-choice counts and polite list-change messaging without clearing drafts or changing captured revisions (UX-07).
- Configuration distinguishes active saved methods, reviewed setup and reference-only catalogue. Provide a contextual next action after a successful setup (UX-08).

### US3 — Consistent, efficient navigation (P2)

- Primary demo/account sections and Configuration/Settings subpanels support refresh, deep links and Back/Forward without altering financial route ownership (UX-09).
- Introduce a small canonical token layer; migrate targeted touched controls incrementally, not a wholesale CSS rewrite (UX-10).
- Lazy-load transaction editor only when needed; preserve offline precaching and original performance caps (UX-11).
- Account configuration, listing and summary publish independently, with separate error/retry/readiness. Do not enable writes with failed or stale configuration or fall back to demo data (UX-12).

### US4 — Focused overview and consistent language (P3)

- Offer compact mobile overview through collapsible insights while leaving charts/tables reachable and desktop expanded (UX-13).
- Consistently label the manual wealth capability Net worth (UX-14).

## Requirements

No SQL/API/domain/dependency changes, data reset, external ZIP, source push or deployment. Preserve finance validation, explicit save/confirm-delete/history/capacity/revision safeguards; Income/Expense separation; optional category children; Configuration (2) / Settings (3) ownership; demo/account isolation. No generic third-party visual redesign.

## Success criteria

Automated regressions cover each story plus existing finance/configuration/offline/account contracts. Original JS/CSS caps stay unchanged. Chromium and configured WebKit checks, targeted account HTTP doubles, build/type/release/schema/docs checks must pass or documented failures remain open. Hosted/physical-device/screen-reader certification remains unclaimed; P8 remains Blocked, 7 of 8.
