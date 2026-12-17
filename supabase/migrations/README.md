# No active CLI SQL migrations

The sole maintained database entry point is **`../schema.sql`**. Paste that entire file into Supabase SQL Editor as the project database administrator. It contains its own append-only, checksummed version history.

CLI migrations are deliberately disabled in `../config.jsonc`. Do not add competing SQL here or use `db push` / `db reset` to install this application. The earlier unapplied workspace migration is retained unchanged under `../archive/` for historical reference, not execution. A project that already applied that legacy migration needs reviewed adoption SQL before using the canonical installer; never drop existing data to force it to run.
