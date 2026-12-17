# Documentation index

All main project guides and phase notes live in this folder. Run shell commands from the **project root**, not `docs/`; inline paths are project-root relative unless stated otherwise. The [root README](../README.md) is the quick project overview.

## Setup and operations

- [Deployment](DEPLOYMENT.md) — manual Cloudflare Workers + Supabase setup and guarded deployment.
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
- [P8 local stack](P8-LOCAL-STACK.md)

## Layout policy and verification

Only four Markdown files remain at the project root: `README.md`, `AGENTS.md`, `CHANGELOG.md` and `SECURITY.md`. They serve standard repository/tooling discovery. Database-local READMEs stay beside their SQL/archive/migration directories, and the GitHub PR template stays in `.github/`. Everything else listed above is maintained here; records were moved, not deleted or merged into conflicting status copies.

Run `npm run check:docs` to check the layout, local Markdown-link targets and coverage of the guides in this index. It does not validate remote URLs, Markdown anchors or prove that historical claims still apply to a new release. Report/screenshot paths in code spans are intentionally local/archive artifact references rather than repository hyperlinks. Keep all ZIP handoffs outside the main project.
