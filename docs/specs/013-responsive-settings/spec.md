# Feature013 — responsive Settings redesign

Redesign the existing Settings screen for mobile and desktop, within the existing calm green pocket-ledger identity. Retain Green/Blue/Purple/Amber and independent Light/Dark/System preferences, their storage/error behavior, data/appearance separation and all existing controls. No backend/SQL/financial/storage migration or new account actions.

## Acceptance

- Clear Settings heading, compact context badge, desktop sidebar/content layout, three accessible mobile section controls, useful visual hierarchy and well-spaced cards from320px through1440px; no horizontal overflow.
- Appearance: visual Light/Dark/System radio cards, coordinated palette controls with persistent checked/focus states and illustrative preview explicitly not account data. Native radio names/keyboard semantics retained; do not add a fake Save button or change existing immediate preference updates.
- App & data: readable account identity/reporting defaults and installation/status/safety information; preserve demo-only recovery/reset/logout controls on retained demo components. Account installation copy must clearly state online-only financial reads/writes and no offline queue, not promise cached private account data.
- About: keep version/date and all historical release notes reachable. Keep existing hash destinations, reload and Back/Forward behavior. Configuration retains payment methods/categories, with a clear separate shortcut; no duplication/movement of financial controls.
- Keyboard, contrast,320/390/768/1440 layouts, light/dark and all palettes, storage failures and no financial API writes. Existing account and retained shared-component regression checks.
- Use Node26.14.0. Indexed Spec Kit docs and sole implementation tracker; controlled compatible patch after verification. No Git initialization, commit/push/tag, hosted SQL/deployment or new archive.
