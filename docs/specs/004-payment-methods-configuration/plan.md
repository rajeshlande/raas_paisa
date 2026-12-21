# Plan — Payment Methods List redesign

2026-12-07 · [Requirements](spec.md) · [Tasks](tasks.md)

1. **Specify/analysis:** user selected payment-only screen and reviewed merge, not destructive replacement. Reuse Spec Kit create-feature/setup-plan/prerequisite tooling. Preserve saved data, separate types, stable IDs/aliases and finance/PWA/security boundaries. Main tracker remains sole phase authority.
2. **Data/policy:** exact21name static master and storage-free preview. Add a bounded internal `merge_payment_defaults` configuration command which is methods-only, skips current and historical names, preflights retained100limit and returns a single validated new configuration. Demo shared finance lock/CAS and account full-configuration revision PATCH are reused. This internal command is not a new HTTP API/SQL contract. V2 wrappers preserve children; no partial sequential writes. Review captures a stable method-list fingerprint; legacy list changes after review are rejected before any merge.
3. **UI:** replace shared ConfigurationPanel content with methods-only workspace, type tabs/search/count/status, review-and-confirm setup dialog, explicit add/edit/delete/restore/archive and readable usage/empty/error states. Remove category/catalogue/taxonomy upgrade controls from demo/account screen composition; update screen heading/Settings shortcut. Retain transaction/editor/report and dormant domain modules. Keep the existing recovery-export capability under Settings → Demo data recovery, not category upgrade/edit controls. Account wrapper supports v1/v2 without forcing upgrade.
4. **Tests:** exact source/preview/idempotence/capacity/no-mutation/type isolation/alias/archive and v2 child preservation. UI review cancel/no-write, single-save merge, persistence, custom CRUD, used/last guards, quota/conflict drafts, no categories/catalogue on screen, v1/v2/online boundaries, responsive/theme/keyboard/Axe. Supersede only obsolete category-management UI assertions, preserving financial coverage through seeded test fixtures and domain/HTTP/database tests. Do not skip tests to fake green status.
5. **Converge:** build/type/schema/docs/release and relevant/full feasible browser/account/engine/performance suites. Record exact reruns and unavailable hosted/physical gates. Minor release for the new configuration experience, source retained in current project only; no ZIPs or deployment.

## Integrity / stop conditions

- Setup merges selected type only, never resets categories or restores archived entries implicitly.
- Any failure before the single storage write/PATCH leaves saved data unchanged; stale revisions remain errors, not last-write-wins.
- Large source presets do not raise byte/count/performance budgets.
- Delete requested by user still respects historical finance and last-active invariants.
- If removal exposes old tests depending on retired UI, revise setup/assertions to current scope and document retired UI cases—not hidden production test routes or undocumented skips.
