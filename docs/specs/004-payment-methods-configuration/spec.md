# Payment Methods-only Configuration

2026-12-07 · User-confirmed scope: **payment-only Configuration**, **explicit reviewed setup**, preserve existing separate Income/Expense method lists and saved category/subcategory/transaction data.

## US1 — clean configuration screen (P1)

Configuration shows Payment Methods List with type tabs, searchable current methods, active/archive state and add/edit/delete actions. Category/subcategory/catalogue/upgrade controls are removed from this screen, not data-deleted or silently relocated. Existing configured categories/children remain valid transaction choices and reports/history remain intact. Existing taxonomy/catalogue logic/data may remain as dormant modules/policy coverage; do not falsely claim management UI still available. Retain the existing browser-local recovery export under Settings → Demo data recovery, separate from the payment-only screen; this is not category editing or an automatic restore.

## US2 — reviewed21method setup (P1)

The supplied list is exact: UPI; UPI Credit Card (RuPay); Credit Card; Debit Card; Prepaid Card; Net Banking; NEFT; RTGS; IMPS; NACH / e-NACH; Digital Wallet; Cash; Cheque; Demand Draft (DD); EMI; BNPL (Buy Now Pay Later); Pay Later; Gift Voucher; e-RUPI; AePS (Aadhaar Enabled Payment System); Digital Rupee (e₹) – CBDC.

Opening/previewing/cancelling makes no write. Explicit confirmation adds only missing names to the selected Income or Expense list in **one guarded save**. Existing IDs/custom/active/archive/history names remain intact. Case-insensitive exact names are kept; reserved historical names are not recreated; archived matches are not automatically restored. Report missing/kept/reserved counts and selected type/capacity before confirmation. No automatic setup on page load or reset.100retained-entry limit and v2 byte/history/revision/owner checks remain. Any validation/capacity/quota/conflict failure commits none of the proposed merge and leaves review/error visible.

## US3 — maintain methods (P1)

Add custom method, edit/rename with explicit Save, restore/archive and delete unused entries with confirmation. Used historical entries must be archived instead of deleted; keep at least one active method. Renames affect future choices, not historical labels. Each transaction type is independent. New active methods feed transaction entry; malformed/unavailable/no-lock data remains read-only. Errors preserve draft and do not announce success. No real payment processing or borrowing/accounting support implied by EMI/BNPL/card/UPI labels.

## US4 — accessible responsive interaction (P1)

320px phone to desktop, themes, >=44px controls and16px editable text; labelled dialogs/focus, no horizontal page overflow, keyboard operation. Account methods online-only, no demo-storage writes/queue; prepared v1/v2 account and demo v1/v2 preserve their contract versions. No bank credentials, Aadhaar numbers, gateways or recurring debit mandates are collected/enabled.

## Non-goals

No category/subcategory deletion/migration, shared payment list schema, accounting/ledger/transaction enum change, financial amounts/date changes, private caching change, SQL/deploy/push or new ZIP export. Obsolete removed-screen UI tests must be replaced with payment-only coverage; preserve policy/database/history/report/transaction tests via explicit test fixtures rather than restoring hidden UI or skipping known failures.
