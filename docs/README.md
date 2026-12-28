# Documentation index

All main project guides and phase notes live in this folder. Run shell commands from the **project root**, not `docs/`; inline paths are project-root relative unless stated otherwise. The [root README](../README.md) is the quick project overview.

## Setup and operations

- [Deployment](DEPLOYMENT.md) — implemented direct-main Workers/OpenNext source configuration, no custom promotion/build-guard secrets; retained quality CI, required runtime-vs-build values, Worker inline-theme troubleshooting and owner-operated dashboard/protection cutover.
- [Backend](BACKEND.md) — architecture, account/API boundaries and backend activation.
- [Database](../supabase/README.md) — canonical SQL, schema checks and database-specific instructions.
- [Releasing](RELEASING.md) — version governance and controlled release commands.
- [Evidence storage](EVIDENCE.md) — ignored reports/screenshots, separately retained archives and CI retention.
- [Security](../SECURITY.md) and [maintenance rules](../AGENTS.md).
- [Version history](../CHANGELOG.md) — generated from release metadata; not a second progress tracker.

## Planning and current status

- [Feature roadmap](FEATURE-ROADMAP.md) — approved scope, dependencies and acceptance criteria; not blanket implementation authorization.
- [Implementation tracker](IMPLEMENTATION-TRACKER.md) — **the only phase-progress/status source**, including unresolved P8 gates and maintenance records.
- [Product](PRODUCT.md) — product intent and boundaries.
- [Design](DESIGN.md) — interface principles.

## Design and quality records

- [P1 design](P1-DESIGN.md)
- [UI UX Pro Max audit and prioritized improvement report](UI-UX-PRO-MAX-AUDIT.md) — historical audit of 0.16.3; original recommendations/evidence preserved, with a corrected date label and subsequent implementation linked.
- [UI review](UI-REVIEW.md)
- [Standards review](STANDARDS-REVIEW.md)
- [Performance ledger](PERF.md)

## Phase implementation records

These are retained records, not separate current status authorities. Consult the tracker for delivered scope and remaining gates.

- [P4 upgrade](P4-UPGRADE.md)
- [P5 demo budgets](P5-BUDGETS.md)
- [P6 wealth history](P6-HISTORY.md)
- [P7 account taxonomy](P7-ACCOUNTS.md)
- [P7 account budgets](P7-BUDGETS.md)
- [P7 wealth API](P7-WEALTH-API.md)
- [P7 wealth UI](P7-WEALTH-UI.md)
- [P8 acceptance](P8-ACCEPTANCE.md)
- [P8 local readiness review and remaining owner gates](P8-READINESS-REVIEW.md)
- [Owner-led external acceptance worksheet — not executed](P8-EXTERNAL-ACCEPTANCE.md)
- [P8 local stack](P8-LOCAL-STACK.md)

## Layout policy and verification

Only four Markdown files remain at the project root: `README.md`, `AGENTS.md`, `CHANGELOG.md` and `SECURITY.md`. They serve standard repository/tooling discovery. Database-local READMEs stay beside their SQL/archive/migration directories, and the GitHub PR template stays in `.github/`. Everything else listed above is maintained here; records were moved, not deleted or merged into conflicting status copies.

Run `npm run check:docs` to check the layout, local Markdown-link targets and coverage of the guides in this index. It does not validate remote URLs, Markdown anchors or prove that historical claims still apply to a new release. Report/screenshot paths in code spans are intentionally local/archive artifact references rather than repository hyperlinks. Keep all ZIP handoffs outside the main project.

## Mobile-first PWA specification

- [Mobile PWA guide and physical-device checklist](MOBILE-PWA.md)

- [Unslop audit and research](specs/001-mobile-first-pwa/research.md)
- [Mobile requirements](specs/001-mobile-first-pwa/spec.md), [implementation plan](specs/001-mobile-first-pwa/plan.md), [tasks](specs/001-mobile-first-pwa/tasks.md), [requirements-quality checklist](specs/001-mobile-first-pwa/checklist.md).
- Spec Kit command definitions are under `docs/tooling/spec-kit/commands/`; executable templates/workflows are under `.specify/`. This is tooling, not a second phase tracker.

## Staged Dribbble-inspired refinements

- [Reference scan and original-design decisions](specs/002-ledger-design-system/research.md)
- [Requirements](specs/002-ledger-design-system/spec.md), [step-by-step implementation plan](specs/002-ledger-design-system/plan.md), [task checklist](specs/002-ledger-design-system/tasks.md) and [requirements review](specs/002-ledger-design-system/checklist.md) and [Stage1 scoped convergence](specs/002-ledger-design-system/convergence.md).
- Stage1 is the current foundation/dashboard slice. Activity/forms, budget/wealth and final integration/device review remain explicit later stages.

## Indian category master specification

[Requirements](specs/003-indian-category-master/spec.md), [implementation and future accounting plan](specs/003-indian-category-master/plan.md), [source/accounting review](specs/003-indian-category-master/research.md), [tasks](specs/003-indian-category-master/tasks.md) and [requirements checklist](specs/003-indian-category-master/checklist.md) and [scoped convergence](specs/003-indian-category-master/convergence.md). Catalogue-first delivery preserves the two-level structure; unsupported accounting classes are reference only.

## Configuration and Settings

Current user correction: **Configuration** contains Payment methods and Categories; **Settings** contains Appearance, App & data and About, in both demo and account workspaces. [Requirements](specs/006-settings-configuration-split/spec.md), [Spec Kit plan](specs/006-settings-configuration-split/plan.md), [tasks](specs/006-settings-configuration-split/tasks.md) and [scoped convergence](specs/006-settings-configuration-split/convergence.md). Existing controls/data/history/explicit upgrade and demo-account boundaries are preserved. Earlier [five-section hub feature005](specs/005-app-configuration-hub/plan.md) and [payment-only feature004](specs/004-payment-methods-configuration/plan.md) remain historical scope, not current screen ownership.

## Audit improvements — feature007

[Requirements](specs/007-audit-improvements/spec.md), [Spec Kit implementation plan](specs/007-audit-improvements/plan.md), [tasks](specs/007-audit-improvements/tasks.md), and [finding-by-finding convergence and verification](specs/007-audit-improvements/convergence.md). Authorized implementation of the fourteen UI/UX audit findings, retaining financial safeguards and Configuration/Settings ownership. Main roadmap status remains in the implementation tracker.

## Coordinated colour themes — feature008 (v0.18.0)

[Requirements](specs/008-colour-themes/spec.md), [Spec Kit implementation plan](specs/008-colour-themes/plan.md), [task checklist](specs/008-colour-themes/tasks.md) and [implementation/verification record](specs/008-colour-themes/convergence.md). Existing-app Green/Blue/Purple/Amber palettes, independent of Light/Dark/System. Released locally in v0.18.0 after the owner lifted the hold and approved the 21 December 2026 history label. Main status and verification remain in the implementation tracker.

## Overview / Insights separation — feature009 (v0.18.0)

[Requirements](specs/009-overview-insights/spec.md), [Spec Kit plan](specs/009-overview-insights/plan.md), [tasks](specs/009-overview-insights/tasks.md) and [scoped verification](specs/009-overview-insights/convergence.md). Owner-approved separation: quick summary/recent entries on Overview; charts and breakdowns exclusively on Insights. Supersedes the older Overview analysis disclosure; Transactions and account screens are unchanged. Included in the local v0.18.0 release after explicit owner authorization; see the tracker for current verification and limits.

## Mobile Add entry icon — feature010 (v0.18.0)

[Requirements](specs/010-mobile-add-icon/spec.md), [Spec Kit plan](specs/010-mobile-add-icon/plan.md), [tasks](specs/010-mobile-add-icon/tasks.md) and [verification](specs/010-mobile-add-icon/convergence.md). Mobile floating entry control is plus-icon-only with its existing accessible name and48px touch target; desktop actions and financial behavior are unchanged. Included in local v0.18.0. Earlier performance/release holds and subsequent rechecks are retained in the implementation tracker.

## Real account entry

- [Requirements and boundaries](specs/011-real-account-entry/spec.md), [implementation and test plan](specs/011-real-account-entry/plan.md), [tasks and verification](specs/011-real-account-entry/tasks.md).

## Personal lending and borrowing — feature012 (v0.19.0)

[Usage, schema activation and verification limits](PERSONAL-LOANS.md), [requirements](specs/012-personal-loans/spec.md), [Spec Kit plan](specs/012-personal-loans/plan.md) and [tasks](specs/012-personal-loans/tasks.md). Account-only separate manual ledger; no automatic transaction/net-worth effects or hosted execution. Release status belongs to the implementation tracker.

## Responsive Settings — feature013 (v0.19.1)

[Requirements](specs/013-responsive-settings/spec.md), [Spec Kit plan](specs/013-responsive-settings/plan.md) and [tasks](specs/013-responsive-settings/tasks.md) and [implementation/verification](specs/013-responsive-settings/convergence.md). Shared responsive presentation work preserves account/data boundaries and Settings/Configuration ownership; progress belongs only to the implementation tracker.
