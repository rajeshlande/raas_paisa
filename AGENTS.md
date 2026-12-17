# Project maintenance instructions

## User-required versioning for every completed change request

For every completed request that changes project code, UI, SQL, configuration, documentation or plans:

1. Record the actual change in `lib/release-history.json` under Unreleased. Clearly distinguish planned/unimplemented features from working functionality.
2. Select a semantic version bump: **patch** for fixes, compatible small adjustments and documentation/planning-only updates; **minor** for a new compatible feature; **major** for an incompatible public/data/API contract change, with explicit review. Use the highest applicable level for a request containing several changes.
3. Before final handoff, run the controlled release tool to apply the bump, consuming those notes and updating package.json, package-lock.json, release history and generated CHANGELOG.md together. Do not leave a completed change only under Unreleased. Do not bump separately for every intermediate edit/build/test within the same request.
4. Verify release/schema metadata and run appropriate tests/builds. `npm run release:verify` must pass at handoff and in CI. The verifier rejects pending notes; it does not automatically discover unrecorded source edits in this workspace without Git history, so recording changes remains mandatory.
5. Report the new version and relevant verification truthfully. A local app version does not mean a Git tag, remote release, deployment or live database migration occurred.

Pure discussion/status questions with no project-file changes do not need a version bump. Every later completed file-changing request does; no additional permission is needed to apply that local version update under this standing instruction. Preserve earlier release entries; do not backdate new work or rewrite history to pretend earlier requests were versioned individually.

## Product planning decisions

Follow `docs/FEATURE-ROADMAP.md` for the approved planning direction: two-level expense categories with optional subcategory, monthly overall/category budgets without rollover, and manual asset/liability net-worth balances. This roadmap is **not blanket implementation authorization**. Read the tracker for delivered subsets and remaining scope; implement only a subsequently requested phase.

## Roadmap progress and completion records

`docs/FEATURE-ROADMAP.md` owns phase scope/dependencies/acceptance; `docs/IMPLEMENTATION-TRACKER.md` is the only progress/status source. Read both before phase work. Follow the P0–P8 low-to-high delivery sequence unless the user approves a change. Ready is not implementation authorization; no new phase is automatically started.

Update the working phase and checklist truthfully during requested work. Mark Complete only after all scoped exit criteria have evidence, and record actual completion date, version and environment in the completion journal. Missing prerequisites are Planned; use Blocked for a concrete impediment rather than pretending work began. Demo support is not account/hosted support.

Add phase changelog entries when the corresponding scoped work is completed and verified, never for future promises. A completed planning/progress-document request still gets its own patch release describing only that document work. A completed partial task does not make an unfinished phase Complete. P0 planning completion must never be counted as implementation of subcategories, budgets or net worth.

## Existing boundaries

- Keep transaction validation, integer-paise amounts, historical labels and explicit save/delete rules unless the user explicitly requests a corresponding logic change.
- Keep offline demo data separate from online account data; never claim a connected/deployed backend when none was configured.
- `supabase/schema.sql` is the only maintained database definition. Schema versions are independent of app versions. Append versioned steps; never edit already-applied payloads, apply archive SQL or invent live schema adoption.
- See `docs/RELEASING.md`, `supabase/README.md` and `docs/BACKEND.md` for release and activation limits. No automatic remote push, deployment or hosted migration.

## Documentation organization

Keep project guides, design/planning documents and phase notes under `docs/`, indexed by `docs/README.md`. Keep only `README.md`, `AGENTS.md`, `CHANGELOG.md` and `SECURITY.md` at the root. Database-local READMEs and GitHub templates may remain next to the files they govern. Update relative links and the index when moving/adding a guide. Inline paths and shell commands in guides are project-root relative unless explicitly stated. Do not create a second phase-status source; `docs/IMPLEMENTATION-TRACKER.md` remains authoritative.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
