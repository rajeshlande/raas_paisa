# Specification: Dribbble-inspired ledger refinement

Created 2026-12-07. Target confirmed by user: **raas paisa**, not a separate MyCar app. Follow-on to the approved calm pocket-ledger mobile-first direction, not a rebrand. Implement in independently reviewed stages.

## User journeys

### US1 (P1): understand the dashboard at a glance

As a phone or desktop user I can identify card hierarchy, distinguish primary data from labels and read a chart's selected-month context without inferring the wrong reporting period.

- At320/390/768/1440px, light and dark, dashboard cards/controls keep consistent radii/spacing with no horizontal page overflow.
- Cash-flow chart exposes selected-month income/expenses as readable exact amounts, explicitly labelled with the reporting month. Changing chart history length changes the plotted range, not those selected-month totals.
- Existing recorded balance, totals, category legend, empty-month disclaimer and accessible underlying data tables stay intact. No invented comparisons, banking/crypto claims or misleading trend percentages.

### US2 (P2, later stage): review activity and record deliberately

Consistent list/card density, filters, keyboard focus and empty/error states across the existing activity and entry surfaces, maintaining44px touch,16px editable text and explicit writes. This stage is planned, not delivered by Stage1.

### US3 (P2, later stage): understand budgets and net worth

Shared card/status/amount conventions on existing budget and wealth screens, but retain the distinct concepts: budget cap vs spend; asset/liability manual valuation vs transaction-derived balance. This stage is planned, not delivered by Stage1.

### US4 (P1, each stage): preserve accessibility, PWA and financial boundaries

No new runtime packages/fonts/analytics/images. System font and green identity remain. Offline demo vs online account behaviour, private no-store routes, confirmed deletion, paise arithmetic, date/timezone rules and history are invariant. Physical-device/hosted gates remain open. Original performance budgets do not increase.

## Scope delivered in this iteration

Stage1 only: source review, original inspiration translation, shared visual tokens/limited existing-surface application and dashboard chart context. Complete plan and task breakdown for later stages. Generic styling may inherit on existing cards, but do not claim budget/wealth/workflow redesign completed. No SQL/Auth/Worker/deploy/manifest/service-worker caching changes. Update-banner UI positioning may be corrected if local mobile verification exposes an interaction collision. No template purchase/download or copied design assets/code.

## Clarifications

User confirmed current finance PWA. Existing green pocket-ledger direction remains authoritative. Dribbble shots are conceptual visual inspiration, not proof of usable interactions, contrast, mobile hit areas or licensed source access. UI/UX claims require local tests and device checks, not resemblance to a shot.
