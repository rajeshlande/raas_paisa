# Catalogue-first implementation — scoped convergence

2026-12-07 · v0.14.0 · [Spec](spec.md) · [Plan](plan.md) · [Tasks](tasks.md)

## Delivered

Configuration now has a lazy **Browse Indian category master** disclosure shared by demo and prepared account screens. Search names/examples/source numbers, filter by section/classification/support and browse10entries per page. Opening/browsing/filtering does not write storage. Explicit **Activate category** or **Restore category** uses the existing current-workspace validators, revision/usage checks and configuration write handlers. Local in-flight guard prevents concurrent catalogue submissions; success appears only after the promise resolves. Error remains in the catalogue without clearing filters or claiming success. Existing custom/category/child/archive UI stays intact.

All288source numbers are present exactly once across285canonical items. Only exact normalized duplicate names are grouped: Travel Insurance104/136, Property Tax111/147, Loan Interest122/250. Both original sections/numbers are retained. Similar names remain separate.141canonical entries have reviewed Income/Expense activation semantics (127expense/14income);144are reference-only pending accounting/context support. Eligibility is not a claim that141categories can all be active together:100retained entries per transaction type (including archived), history alias uniqueness and v2 payload limits stay unchanged.

Investment examples are visible, not automatically added as children. Keep Category → optional Subcategory and separate transaction types/sections as reference metadata. No financial posting, old-entry reclassification, taxonomy upgrade, account opening or schema change happens through catalogue browsing or activation. Reference IDs are not persisted as configuration IDs.

## Safety review

Transfers/card payments/SIP/PPF/EPF/NPS/loan principal/redemption gross proceeds/refunds/reversals/tax credits and contextual capital purchases do not get enabled as ordinary Expense/Income just because they appear in the source. Existing custom labels remain possible and require user judgment: this is catalogue gating, not an accounting engine or guarantee that free-form transactions cannot be misclassified. A reviewed multi-stage accounts/posting/basis/refund/tax/migration roadmap exists in plan.md; none of those future ledger classes is implemented here.

## Fresh verification

- **170/170focused Chromium cases** across new catalogue data/policy/UI plus configuration/hierarchy/taxonomy/account-policy/version/mobile/PWA suites. Includes every source ID, exact repeats, separate names, default-deny eligibility, reserved aliases, retained100limit including archived, stable restore, read-only browsing, explicit add/restore in demo v1/v2, category availability in the transaction form, income isolation, quota failure and no-lock read-only UI, both themes at320/390/768/1440.
- First new49case run48pass/1failure: native select's wrapping label included option text, so exact label lookup failed. Added explicit select accessible names, rebuilt, and final170case run passes. No relaxed assertion/timeouts or skipped test.
- **66/66HTTP/account fixture cases** pass. New catalogue case runs in account format2 in the full suite, proving successful guarded add, injected409failure with no success/revision change, preserved original category identities/methods/income and no demo-storage write. Separate fresh-gateway targeted run **1/1pass in account format1** proves no implicit upgrade. Initial targeted test incorrectly read localStorage on about:blank; fixed test navigation before origin-local read. This was a test setup issue, not hidden by retry.
- **56/56WebKit cases** pass with catalogue/hierarchy added to the existing CI mobile match list. Covers new14catalogue browser cases and existing foundation/mobile/PWA/configuration checks. These are desktop engines/touch emulation, not physical-device certification.
- Production build, TypeScript, schema/release/deployment/docs checks and12release/5documentation tool fixtures pass. Actual Spec Kit feature/create/setup/prerequisite scripts ran; artifacts are in docs and feature-directory override is used. No shell slash command is claimed.
- Original performance caps unchanged: loginJS234713/245760B; dashboardJS284858/286720B; CSS23637/24576B. Three-run lab medianLCP951.7971ms/TBT80.5ms/CLS0/performance100. Static catalogue/browser is lazy; initial dashboard does not import its full dataset. Lab results are not field INP.
- Visual inspection:390light and1440dark catalogue screenshots, held only in ignored cache. Mobile element screenshots capture fixed bottom navigation at the current viewport position; this is not duplicate document content.

## Limits and next steps

No fresh entire-default regression, Worker adapter/dry-run/smoke, actual Supabase stack type-generation parity or hosted/device acceptance is claimed. Source finance/configuration/taxonomy/API/SQL/cache implementations are unchanged; only existing guarded category actions are reused. Schema1.3.0/rev4 unchanged. P8 remains open per the sole tracker.

No remote Git action, deployment, live SQL, account connection, ZIP export or duplicate external evidence set. Lightweight verification and log hashes stay in ignored reports/indian-category-master/verification.json pointing to the existing ignored cache logs. The current completed scope is catalogue-first, not the full proposed personal/family/business/investment accounting system. Future stages need separate domain/migration approval.
