# Indian financial category master — catalogue-first specification

2026-12-07 · User-approved delivery: catalogue first, **two levels retained**. Transaction type and catalogue section are metadata, not extra category levels. Category management stays in Configuration. This is a new compatible catalogue feature, not completion of the proposed accounting system.

## US1 (P1): browse a complete source-attributed reference

As a user I can browse/search the supplied288numbered rows by financial classification and section, with separate names such as Vegetables and Groceries. Exact repeated names share one canonical catalogue item retaining every original source number. No supplied row silently disappears; similar-but-not-identical names remain distinct. Investment examples are guidance only, never auto-created children. Catalogue content is based on the user's proposal, not verified tax advice or current product availability.

## US2 (P1): choose supported categories deliberately

As a user I explicitly add one supported Income/Expense category to the current workspace through existing guarded configuration writes. Merely browsing/filtering makes no persistent change. Show current type, matching active/archived/historical name and retained100entry-per-type limit before activation. Existing renamed aliases remain reserved; archived exact names can be explicitly restored. No bulk import, overwrite, default reset, implicit taxonomy upgrade, subcategory seeding, new payment method or automatic reclassification of old entries. Existing custom names and stable IDs/history remain intact. Support demo v1, opted-in demo v2 and prepared account v1/v2 through the shared panel.

## US3 (P1): prevent misleading accounting classification

Unsupported investments/savings/transfers/loans/assets/liabilities/refunds/reversals/adjustments/tax-payment classes must be visible as reference only, with an explanation and no actionable activation. Unclear expense/income source items (asset/property purchases, foreign exchange, loan interest mixed with principal, investment sale/redemption gross proceeds, insurance claim/cashback/refund/reimbursement context, inventory/equipment capitalization) require accounting review, not automatic ordinary expense/income classification. Labels cannot prove transaction semantics. Existing custom-category entry remains unchanged and is not claimed to enforce future ledger posting rules.

## US4 (P1): use the catalogue safely on a phone/keyboard/offline

Use labelled search/filter/select and accessible status/error feedback. Controls >=44px, no320px horizontal document overflow, light/dark themes. Explicit buttons show completion only after successful write; failure retains view with useful error and no success claim. Unavailable/busy accounts stay disabled. Search and UI-only type changes must never write finance data. No private network caching or background write queue. Static catalogue usable in a loaded demo screen offline; no claim newly lazy-loaded chunks are available on every first offline visit.

## Out of scope and future requirements

No new transaction enum, accounts/double-entry ledger, tax/GST calculation, loans/portfolio/cost basis, linked refunds, schema revision or backend deployment. No three-level migration. Full accounting requires a separately reviewed/authorized staged project, described in plan.md; do not turn unsupported categories into ordinary expenses as a shortcut. No ZIP exports after the user's workspace cleanup.
