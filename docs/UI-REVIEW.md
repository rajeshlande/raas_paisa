# UI/UX follow-up — raas paisa

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` or `screenshots/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

> Historical review of the demo/UI passes. The subsequent integration-ready backend and its current boundaries are documented in [BACKEND.md](BACKEND.md). No live project is connected.

## Agreed scope

**UI/UX improvements only.** Keep the light India-first offline demo. No Supabase connection, database schema/RLS, real authentication, email, webhooks, server rate limiting, scheduled jobs or deployment. Installing Supabase packages in the earlier scaffold does not implement those protections.

## Delivered

| Surface              | Improvement                                                                                                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop navigation   | Collapsible 72px rail, persistent browser preference, labelled buttons and current-page state. Full phone drawer and bottom tabs stay independent.                                             |
| Transactions         | TanStack Table **8.21.3**, explicitly pinned. Sort description, category, ISO date, payment method and numeric amount. Collated text and paise comparisons avoid formatted-string ordering.    |
| Phone activity       | Native sort selector shares the same row model as desktop headers. Cards keep ≥44px primary review/edit/delete targets.                                                                        |
| Pagination and CSV   | Sort all filtered entries before taking 25 per page; reset to page one on sort/filter. CSV contains all matches in the selected order, not the current page. Overview remains bounded to five. |
| Entry review         | Read-only details expose signed INR amount, date, category, method and full note, including an explicit no-note state. Browser-only storage is stated directly.                                |
| Actions              | Native top-layer row popovers, keyboard activation, light dismiss and Escape. Radix details hand off to explicit-save editing or confirmed deletion with focus restoration.                    |
| Charts               | Native disclosures provide all cash-flow months and every expense category in semantic tables. Phone/tablet layouts and reduced motion retain the data.                                        |
| Writing and feedback | Task-specific supporting text, precise storage claims, restrained press feedback, and a tablet header fix. No new external assets or fonts.                                                    |

## References used

- [Vercel composition patterns](https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns), including the compound-components rule: explicit providers and composable surfaces instead of a growing set of boolean mode props. Applied to navigation and the transaction list; not a blanket rewrite of every component.
- [Vercel web-design guidelines](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md) and its referenced guidance: semantic controls/tables, visible focus, current/sort states, bounded list DOM, mobile targets, reduced motion and explicit destructive confirmation.
- [Vercel writing guidelines](https://github.com/vercel-labs/agent-skills/blob/main/skills/writing-guidelines/SKILL.md) and linked writing guidance: active, concise supporting copy and precise behavior/limitations. The existing calm brand headings remain.
- [Apple-design skill](https://www.ui-skills.com/skills/emilkowalski/apple-design): reviewed relevant portions for predictable spatial layout, press feedback, restraint, user control and accessibility preferences. No claim of exhaustively applying its full catalogue.
- [Supabase agent skills](https://github.com/supabase/agent-skills): reviewed the catalogue for context, **not applied to a database** because backend work was explicitly excluded.
- Modern Web Guidance CLI `sortable-table` and `dynamic-sort`: reviewed header semantics, numeric comparisons, a single sort announcement and stable row identity. React keeps keyed row identities; no DOM-rebuilding `innerHTML`, visual-only CSS reordering, or speculative reorder animation.

## Stack decisions

Use TanStack Table for the shared headless sorting/paging model. Keep existing Radix dialogs, Sonner, RHF/Zod and Query. The custom sidebar follows the existing local shadcn-style architecture; it is not a claimed installation of shadcn's full Sidebar package.

Do not add Recharts, Motion, next-themes, Changesets or a second command palette merely to check off suggested packages. The charts are small and have complete data alternatives, CSS handles the needed feedback, the user selected a light design, and the current launcher already supports keyboard workflows. Any later addition needs a concrete requirement and a payload review. Avoid optimistic financial writes: validate and persist before reporting success.

## Verification

- **56/56 checks pass** in bundled Chromium, including nine new UI-composition checks. The full suite retains browser-local create/edit/delete/configuration, offline hard reload/write, PWA cache-policy and failure-retention coverage.
- Added checks cover numeric/collated sorting across pages, full sorted CSV, header focus and direction, sidebar persistence/mobile independence, native popover keyboard behavior, details-to-edit/delete focus and complete chart tables at **320, 390, 768 and 1440px**.
- Automated axe checks find **zero violations in the tested states**, including open details/chart tables and the collapsed sidebar. This is not WCAG certification or an assistive-technology audit.
- TypeScript, source formatting, production Next.js and OpenNext Worker bundling pass. The generated public worker matches the adapter's asset copy. No hosted Worker runtime or deployment is claimed.
- Existing performance limits pass unchanged. See [PERF.md](PERF.md) and machine-readable reports for measured results and lab caveats.
- Native auto popovers and React/DOM integrations are tested in bundled Chromium only. Safari, Firefox, actual phones, screen readers and native installation remain release checks.
- The dependency install still reports **four moderate advisories**; no forced dependency upgrades or security certification are claimed.

## Review files

Implementation: `components/workspace-sidebar.tsx`, `components/transaction-list.tsx`, `components/transaction-details.tsx`, integration in `components/dashboard.tsx`, and `app/globals.css`.

Evidence: `tests/ui-composition.spec.ts`, `reports/current-audit.json`, `reports/current-lighthouse.json`, `reports/performance-budgets.json`, `reports/ui-composition-list.json`. Screenshots include `screenshots/ui-overview-1440.png`, `screenshots/ui-overview-390.png` and `screenshots/ui-entry-details-390.png`.
