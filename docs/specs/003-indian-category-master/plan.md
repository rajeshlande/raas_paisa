# Implementation plan — safe catalogue first

2026-12-07 · [Specification](spec.md) · [Tasks](tasks.md) · [Data/accounting review](research.md)

## Constitution / existing-project check

Keep existing finance/paise/dates/snapshots/explicit saves/confirmed deletion, online-account/offline-demo boundary, green/system font,44px touch, original performance budgets, release governance and docs-only guide layout. P8 status lives only in docs/IMPLEMENTATION-TRACKER.md. No deployment/schema/transaction contract change.

## Stage1 — authorized and implemented in this request

1. Capture all288numbered source rows as typed static data with section, financial class, source numbers, examples and gating reason. Canonicalize only identical normalized names, preserving all source IDs; flag3repetitions (Travel Insurance, Property Tax, Loan Interest) and keep similar labels separate.
2. Default-deny activation: only an explicit reviewed allowlist of unambiguous existing expense/income semantics may activate. Reference classifications are metadata, not the current transaction enum. Deferred contextual items stay visible with explanations.
3. Implement reusable catalogue lookup/status helper: exact current active, exact archived restore, historical alias reserved, retained count100or readonly locked. No wholesale replacement or guessed IDs. Route supported single writes through existing ConfigChange handlers and existing current-revision/usage/validation guards.
4. Add lazy catalogue browser inside shared ConfigurationPanel: search, section/class/status filters, result count, paginated results, source numbers/examples, clear pending vs actionable status, success/error feedback. Keep custom editor, archive/deactivate and child manager in place. Explicitly tell users that activation adds a category only; it does not connect an account or post a transaction.
5. Unit-test completeness, unique canonical names/source IDs, duplicate handling, boundary gating, alias/capacity checks. Browser-test no writes on browsing, explicit activation/restore, v1/v2 persistence and transaction choices, unsupported states, readonly/failed writes, responsive/themes/keyboard. Exercise shared account fixture paths as appropriate.
6. Build/type/release/schema/docs checks, relevant regression, unchanged performance caps and scoped convergence; compatible minor release. No new ZIP/artifact exports. Record incomplete external gates, not deployment success.

## Stage2 — accounting design, NOT implemented/authorized by catalogue delivery

Define workspace ownership vs family/business entity, accounts (cash/bank/wallet/card/investment), account currency/opening balances, journal/posting invariants, effective dates and corrections. Review legacy income/expense and manual-wealth mapping, owner isolation and append-only audited migrations. Agree cash vs accrual and personal vs business semantics before claiming business accounting.

## Stage3 — accounts and internal transfers, future review

Implement balanced postings and atomic two-sided own-account movement, fees as separate expense, credit-card purchases vs liability settlement, linked reversals, reconciliation and failure/idempotency rules. Family/UPI/international transfer labels alone do not imply same owner. Activate transfer catalogue only after posting/report invariants pass. Legacy opening balance/manual wealth cannot be double-counted.

## Stage4 — borrowing/lending and asset lifecycle, future review

Loan receipt vs earnings, principal vs interest/fees, lending receivable, repayments, asset acquisition/disposal vs operating spend and business inventory/capitalization. Split mixed EMI explicitly. Keep valuations/history separate from cash spending and prevent cash+asset double counting. Add corresponding catalogue actions only after contracts, migration and reports pass.

## Stage5 — investment/savings/refund/tax/adjustments, future review

Track contribution vs consumption, instruments and cost basis/fees/units, redemption capital vs gains, own-account savings earmarks vs actual transfers, refunds/reimbursements linked to original entry and reporting period, reversals/corrections. Tax/GST/TDS applicability, credits and jurisdiction/period rules require specialist review, not labels or a supplied generic master. Allocation goals are not independent bank balances. Do not suggest tax eligibility or promise returns.

## Stage6 — staged migration/integrated acceptance, future review

Versioned canonical SQL append-only changes, negotiation with old clients, dry-run reconciliation and explicit opt-in/rollback/recovery rules before activation. Review budgets/savings metrics/cashflow/net-worth/CSV/filters for every class. Require policy/property/integration/two-owner/security/recovery/device tests and real intended-origin hosted sign-off. No automatic hosted migration or blanket roadmap authorization.
