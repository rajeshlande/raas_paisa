# Historical reference only — DO NOT APPLY

`20261216065556_finance_backend.sql` is the unchanged earlier integration-ready migration, retained for traceability. Its filename is a CLI-generated historical identifier, not a claimed deployment date.

It is **not** the current schema, a second source of truth, an upgrade path, or a file to paste into Supabase. All new work goes in `../schema.sql` as appended versioned steps.

If a project already applied this older SQL, the canonical installer intentionally refuses to guess its state. Back up the project and obtain a reviewed schema-adoption migration based on actual database inspection. Do not remove tables, bypass checksum guards, or manually seed the version ledger.
