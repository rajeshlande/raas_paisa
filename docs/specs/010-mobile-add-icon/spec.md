# Feature010 — icon-only mobile Add entry

User requests only an icon for the mobile floating Add entry button. Remove its visible text and redundant label-specific CSS; retain the existing plus icon, accessible name Quick add transaction, native button semantics, entry action, visibility rules, theme colours, safe-area positioning and pending-update clearance. Use a48px square touch target (at least44px). Desktop/tablet labelled Add transaction buttons and account screens are unchanged. No financial logic, storage, validation, save/delete or offline-policy changes.

Keep the existing owner-held release:0.17.3 with Unreleased notes. Do not create0.18.0, rewrite dates, bypass release/performance safeguards, push, deploy, run SQL or create archives. The prior feature009 valid-sample Lighthouse TBT failure remains open; a small icon change does not resolve it.

## Subsequent release authorization

The owner later requested release and selected21December2026 as the explicit history label. This supersedes the earlier release hold, not the financial/remote-operation boundaries. One controlled compatible minor bump preparesv0.18.0 with no historical-date rewrites; see the main tracker for final verification and remaining follow-ups.
