# Stage1 scoped review and convergence

2026-12-07 · v0.13.1 · [Specification](spec.md) · [Plan](plan.md) · [Tasks](tasks.md)

## Outcome

Stage1 only: original shared panel/control/radius/space tokens, theme-aware quiet surfaces, reporting-month income/expense values above the existing cash-flow chart, readable donut label. No financial algorithms/contracts or private caching policies changed. Period selection only changes the chart history, not the explicitly selected-month amounts. Same integer-paise inputs/Indian money formatting. Existing category/table/empty-month explanations retained. No new runtime library, images, fonts or analytics.

Fresh visual inspection:390light/dark and1440light full dashboard screenshots. Automated overflow/accessibility/chart totals at320/390/768/1440in both themes; readable values and44px phone period selector. Phone full-page screenshots capture fixed navigation at the initial viewport position, not repeated content in the actual document.

## Trace-guided correction

First full WebKit suite32pass/1short-viewport timeout; isolated test passed. A second full run with retained failure trace still32pass/1timeout. Trace proves the PWA update banner intercepted Quick add clicks. Fixed the actual UI: ResizeObserver measures update-banner height into a CSS clearance, lifts the existing phone quick action, hides/defer banner while the individual entry screen is open and restores afterward. No forced click, retry allowance or increased timeout used. Added a pending-update/short-phone regression. Added close-navigation settling before reading storage; this was not the root cause and was not portrayed as a fix on its own.

Final WebKit **34/34pass**; final Chromium focused suite **56/56pass**. Includes mobile-first, PWA offline CRUD, appearance, UI composition, versioning, disabled-account boundary and10new foundation checks. New phone banner regression included in both engines. Earlier successful55case run predates banner fix and is superseded, not added to final counts.

## Other fresh checks

- Production build and TypeScript pass.
- Release-tool12, deployment-tool10, documentation-tool5fixtures pass; docs/index and release/schema/deployment checks pass. Six database-type tool fixtures pass, but actual `db:types:check` failed: local generator could not verify a running application schema. Existing contract unchanged; do not claim fresh real-stack type parity.
- Original performance caps unchanged: loginJS234714/245760B; dashboardJS284859/286720B; CSS23163/24576B. Three-run lab medianLCP917.2211ms/TBT116ms/CLS0/performance99. Lab is not field INP or device acceptance.
- Actual Spec Kit scaffold/create-feature/setup-plan/prerequisite scripts ran; feature moved under the required docs/ folder and prerequisite check passed with explicit directory. No slash command falsely represented as a terminal executable.

## Explicit limitations / next review

Full default regression, HTTP integration and Worker adapter/dry-run/smoke were **not rerun for this bounded slice**. Prior versions' results remain historical, not current. Stage4 requires fresh integrated checks after later screen slices. Worker/SQL/Auth/finance/cache code unchanged; update-banner presentation changed only.

Stage2 activity/forms, Stage3 budget/wealth, Stage4 integration and owner device/hosted acceptance remain **pending**. Automated WebKit is not iOS hardware, install/native keyboard/VoiceOver proof. Hosted account privacy/Auth/security/advisor/recovery gates and P8 remain open. Source archive/review/evidence are external; no Git push, tag, deploy, live migration or production configuration action.

Required physical-device follow-up includes checking a pending update at large text/landscape and keyboard entry on short phones. No claim of exhaustive banner/viewport combinations.
