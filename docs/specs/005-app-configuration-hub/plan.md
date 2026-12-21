# Implementation plan

2026-12-07 · [Scope](spec.md)

1. Add a lazy-loaded shared configuration workspace with accessible section navigation, defaulting to the existing Payment Methods List. Leave the payment component/domain merge intact; update its superseded scope copy only.
2. Add category presentation over existing ConfigChange and ChildManager operations. Reuse usage/retained-alias/capacity/last-active validators and show optional expense children only for v2. Catalogue opens on demand. No new category domain or schema.
3. Demo wrapper passes existing guarded parent saves plus v2-safe child mutation, revision snapshot and explicit TaxonomyTools upgrade. Refresh the same snapshot after writes/upgrades. Existing Settings cards remain accessible as App & data without duplicate appearance/about controls in that section.
4. Account wrapper shares full-configuration PATCH for parent/child changes, snapshots base revision on dialog begin, retains usage and rejects offline. Add explicit legacy-to-v2 compatibility review using the existing contractVersion2 PATCH (not new endpoint); categories/transactions remain server-validated. Account data section shows real identity/reporting/install boundaries, not local demo reset/recovery. Existing account Appearance/About shortcuts remain working.
5. Add hub-focused UI tests (navigation/no writes, category/child operations, upgrade/cancel, data actions/guards, themes/phone/Axe), HTTP account fixture tests and mobile matcher. Keep payment regression tests unless their old copy/scope assertion is explicitly superseded. Run suites serially in this memory-limited sandbox. Build/performance retain original caps; split newly restored functionality into lazy chunks rather than expanding initial payload budgets.
6. Complete scoped convergence, main tracker/docs, one minor release, final build/preview on port3000. No ZIP/source push/deployment/hosted SQL.

## Risks and controls

- Never use the legacy parser directly on v2 child data: existing applyParentChange/changeAccountParent and applyChildChange/changeAccountChild wrappers own this.
- Budget references/transactions/children can veto deletion even when a displayed usage count is zero. Surface guarded save failure; archive remains available.
- Upgrade is opt-in, retains source snapshots in demo, revision-checks online and maps only the existing supported identity rules. No new rollback UI.
- Close/switch during an open modal/pending write must not discard a draft or expose another section writer. Use modal containment, busy states and existing locks/CAS.
- Preferences can change without finance writes; fixed currency/timezone are explained, not editable fake controls.
