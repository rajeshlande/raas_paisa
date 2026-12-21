# Decisions and compatibility review

Source: user's exact21payment labels. These mix instruments, rails, channels and financing arrangements; preserve them as requested payment-mode names only. No claim to process payments, support RuPay-on-UPI on every issuer, provide credit/EMI/BNPL, open a CBDC wallet or collect Aadhaar. Banking eligibility/legal availability is not inferred.

Current configuration has separate income/expense methods, stable IDs, archived flags and previous names. Domain validators require1–100retained entries and one active, names<=50chars with case-insensitive aliases reserved. Existing transaction snapshots and both schema versions must survive a UI replacement.

Reviewed merge is preferable to21independent onChange calls: sequential account calls could use stale revision callbacks and partially succeed. Use one methods-only domain command and existing transactionally guarded local/account persistence. Conflict remains explicit; no silent retry or overwrite.

The user supersedes earlier category/subcategory/catalogue controls on Configuration. Stored domain features and transaction/report support remain; no three-level/schema/default data migration is needed. Existing migration and recovery policy modules stay maintained, but removed category setup UI is not claimed delivered in the new screen. Tests that only operate removed controls are obsolete; financial tests should use actual pure-domain seeded fixtures or HTTP APIs.

AGENTS release/schema/privacy rules, existing green/system type and original payload limits retained. Actual Spec Kit scripts used; no new tool/dependency/install/slash-shell simulation required. Keep generated logs in existing ignored cache/report folders and do not recreate ZIPs after workspace cleanup.
