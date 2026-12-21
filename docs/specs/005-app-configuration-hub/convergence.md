# Scoped convergence — complete Configuration hub

2026-12-07 · App **0.16.0** · Local production build / emulated browsers / disposable HTTP fixtures.

## Scope delivered

User explicitly selected **complete app configuration**, superseding the payment-only screen. The shared lazy configuration workspace now has Payment methods (initial section for continuity), Categories, Appearance, App & data and About. These are actual existing controls, not fake toggles or promises of new accounting/backend capabilities.

- Retained exact21-method reviewed single-save setup, custom CRUD/archive/restore, independent types, history aliases/usage/last-active/100-retained/stale-review guards.
- Restored category CRUD/search/archive visibility through existing safe parent wrappers; optional expense ChildManager and reviewed legacy-to-v2 compatibility upgrade. Existing category library opens on demand and explicitly activates one supported item. No auto-upgrade/bulk import/three-level migration or invented accounting.
- Demo uses existing finance locks/revision snapshots and child-safe workspace mutation. Account uses existing full-configuration revision PATCH and child/usage validation, online-only. Fresh fixture explicitly exercises account format1→2 review/cancel/confirm; full fixture also exercises existing v2. Recorded labels/amounts and demo/account separation remain intact.
- Reused device Appearance, install/offline information, About/version and identity/fixed INR/Asia-Kolkata defaults. Existing recovery export/confirmed sample reset exposed under demo App & data; old Settings entry remains a working shortcut. Account data section does not expose local recovery/reset as account backup. No unsupported currency/timezone editing or new destructive/import/restore controls.
- Category-budget guidance now correctly points to Configuration → Categories for the reviewed prerequisite upgrade, rather than saying the removed payment-only restriction still applies.

## Actual verification

Logs stay in ignored `.cache/configuration-hub/`; machine-readable evidence is ignored `reports/configuration-hub/verification.json`. No new external ZIP/evidence duplicate.

- Production build and TypeScript pass. Final runtime worker **14b9086bf4bfc885**,59public assets +5anonymous demo shell routes; no live finance responses cached. Hub/category/library/CSS are lazy so original initial-route budgets are not raised.
- New hub first Chromium run: **11 passed / 2 failed**, both real320px checkbox target/spacing violations. Fixed actual checkbox to24px with44pxlabel and full-width phone search; no Axe exclusion/rule waiver.
- First broader focused Chromium: **204 passed / 2 failed**. Only expectations were stale: budget help now names the available Categories upgrade and catalogue activation button is the existing “Activate category”, not “Add”. Corrected those selectors/copy expectations; final complete focused rerun: **206 passed, 0 failed (6.6 minutes)** (`focused-final.log`).
- Fresh account hub-only fixture: **3 passed** (`account-hub-fresh.log`), explicitly tests reviewed v1upgrade, safe category/child saves, unchanged methods/Income/demo storage, account-only data actions, conflict/offline drafts and320pxdark Axe/layout.
- Complete HTTP/SSR fixture suite: **69 passed** (`account-full.log`). Includes existing payment, taxonomy, budget, wealth and auth/owner/error regressions plus new hub cases. It is a gateway double, not hosted Auth/PostgREST certification.
- Complete configured mobile WebKit suite: **69 passed** (`webkit.log`). Includes15newhub tests, payment review/error/offline/cross-tab, responsive/theme/Axe, install/navigation/PWA regressions. Browser emulation is not a physical-device certificate.
- Original performance caps unchanged and passing (`performance.log`): login JS **234732/245760 B**, dashboard JS **285436/286720 B**, CSS **23623/24576 B** gzip. Three-run synthetic mobile median LCP **909.4767 ms**, TBT **71 ms**, CLS **0**, score **100**. Not field INP/CWV evidence.
- Visually inspected390pxlight and1440pxdark category-hub screenshots; desktop grouped navigation and phone grid, selected state, readable category rows and guarded compatibility controls. Screenshots remain ignored; no licensed external imagery/dependency was needed.

- Additional account-taxonomy policy/disposable database, backend RLS/history and canonical schema-file regression: **44 passed** (`schema-taxonomy.log`). These tests use local PostgreSQL/WASM, not a live database.
- Release-tool12, docs-tool5, deployment-tool10 and database-type-generation-tool6 fixtures pass. Schema metadata/deployment metadata/release verification and docs links pass; scoped formatting passes after formatting the updated tracker. Actual-stack type parity is not inferred from generator fixtures.
- Spec Kit tasks/checklist and sole phase tracker are updated for this scoped completion. No fresh complete default suite, Workers adapter/smoke or actual Supabase-stack/type-parity claim; the earlier v0.15.0 full-default559run remains historical, not relabelled as v0.16.0 evidence.

## Boundaries

Canonical SQL1.3.0/rev4 remains unchanged (SHA-256 `759936382e56a0784052833cf03cacacc78d841f259ab9fef09b8ccfbbbd9785`). No new dependency/schema/API/storage format or migration implementation; explicit compatibility operation reuses the established contract. No remote push, deployment, hosted SQL, archive or external evidence duplication. No fresh Workers adapter/smoke, actual Supabase type-parity/full stack, hosted/security/recovery or physical-device acceptance claimed. P8 remains **Blocked,7of8** in the sole phase tracker `docs/IMPLEMENTATION-TRACKER.md`; this is scoped evidence, not another phase-status authority.
