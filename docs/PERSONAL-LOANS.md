# Account personal lending and borrowing

## Usage and boundaries

In the real account workspace choose **Lending & borrowing**, then **Add loan**. Record whether you lent or borrowed, a person's name, Friend/Family/Other, an INR amount and loan date. Due date and notes are optional. No contact permissions, messages, interest, bank connection or payment processing are involved.

**People owe you** and **You owe people** show remaining balances across all your saved loans, not just the current page or filter. Overdue totals use Asia/Kolkata calendar dates. Search, direction and status filters change the bounded list only. Open a loan to inspect original/repaid/remaining amounts and paginated repayment history.

Record each partial repayment explicitly. A full repayment settles the loan; voiding a mistaken repayment with a required reason preserves its history and recalculates the remaining balance. Edit loan details explicitly; direction cannot change. Amount cannot fall below active repayments and loan date cannot move after an active repayment. Delete requires a separate confirmation and is available only when the loan has **no repayment history, including voided history**.

This is a **separate manual ledger**. Neither loans nor repayments create income/expense transactions, update budgets, or change manual assets/liabilities/net worth. If you separately record cash movements elsewhere, reconcile them yourself; do not count this ledger as another net-worth asset/liability automatically. No local-demo data is read, imported or deleted.

## Save, cancellation and interrupted responses

Forms are in memory only, with explicit Save/Cancel. Back cancels an idle draft without saving; pending saves/checks prevent draft navigation. Closing the page warns about an open draft. Do not rely on a draft surviving a reload or tab closure.

Writes are online only, with no offline queue or automatic retry. A failed/uncertain response keeps the input and disables another save until **Check saved loan before retry** completes. Review the saved loan/history first: the original request may have committed. A saved new-loan or repayment ID cannot be inserted again. A loan/repayment UUID is generated once per draft, not per attempt. Expected revisions protect every existing-loan mutation. Do not start a replacement draft merely because a response was lost.

Limits: 500 loans per owner; 1,000 retained repayment history rows per loan; 25 history rows/page, at most 40 pages; list defaults to 25 with an API maximum of 100. Each loan/repayment is ₹0.01–₹9,99,99,999.99, stored as integer paise. Loan/repayment dates must be real dates from 1900 through 2100 and not future in IST; optional due date is on/after the loan date and may be future. Input/output validation rejects fractional or unsafe paise. SQL decimal-string money and API safe-integer money are both validated at their respective boundaries.

## Schema activation — local preparation, not a hosted migration

The sole maintained source is **`supabase/schema.sql`, version 1.4.0 / revision 5**. Earlier step payloads 1–4 are unchanged. Step 5's checksum is `43fc99c743e26bebfac329e19dc6105ffa5b42a3ee57266a8fee62fe732bdda3`.

1. Review the entire canonical file and select a disposable local Supabase environment first. Confirm target identity and take an appropriate backup before any existing-database upgrade. Hosted execution/deployment needs separate owner authorization; none was performed for this feature.
2. As database administrator, apply the **whole canonical file** using the established SQL Editor workflow in [the schema guide](../supabase/README.md). Do not paste only step 5, run archived migrations, reset a database, or edit/delete the installed version ledger.
3. Expect final metadata `schema_version = 1.4.0`, `revision = 5`. Inspect the administrator-only `finance_private.schema_versions` ledger. Repeat application must skip matching steps without rewriting earlier rows/timestamps. A mismatch/newer version must stop; investigate rather than overriding it.
4. Use a current app with schema revision 5. An older/missing schema must surface an unavailable/upgrade error, never an empty/demo ledger. Separately verify actual Auth/PostgREST privileges and two-owner isolation in the intended environment before real financial use.
5. For a full local stack, regenerate and review types with the existing local-only type generation workflow, then run its checks. `database.types.ts` has **not** been regenerated here. `loans-contract.ts` is an explicitly reviewed additive RPC overlay; `database-contract.ts` combines it with existing generated definitions. Type-generation-tool tests are not live type-generation evidence.

Tables `finance_loans` and `finance_loan_repayments` grant API roles owner-scoped SELECT only. Read RPCs are security-invoker. Constrained security-definer `finance_write_loan`, with empty search path and `auth.uid()` ownership, is the only new client write authority: no caller owner parameter, exact contract/operation payloads, per-owner configuration then loan row locks, revision compare-and-swap, positive paise and repayment/history bounds. No service-role application client is introduced. Authentication/origin/content-type/body-size checks and no-store account responses follow existing API conventions.

## Reproducible verification and limits

Use Node **v26.14.0**, with existing dependencies installed. These commands do not apply hosted SQL:

```sh
node --version
npm run typecheck
npm run db:schema:check
RAAS_SKIP_LEGACY_FIXTURE=1 npx playwright test tests/personal-loans-policy.spec.ts tests/personal-loans-database.spec.ts tests/schema-file.spec.ts
node --test tools/tests/*.test.mjs
npm run build:cloudflare -- --env staging
npm run test:backend:http -- tests/z-personal-loans-http.spec.ts
npm run test:backend:http
npm run check:docs
```

Run memory-heavy builds/database/browser suites **sequentially**. Focused results: 6 policy + 8 canonical PGlite database + 8 installer checks; 12 lending HTTP/browser checks; 53 tool fixtures. The lending browser suite covers phone repayment/settlement/void, borrowed correction/delete/Cancel, stable-ID lost-commit recovery, pending Back, conflict retention, offline/schema errors, and 320/1440 light/dark scoped Axe/no overflow. A subsequent sequential run of all 76 existing account HTTP/browser checks passed, in addition to the 12 lending checks. The earlier broader 86-case run recorded 85 pass and one browser crash during a palette Axe scan while a database run overlapped; the affected 1440px case also passed in isolation. The overlapping database run also timed out/lost a worker; all 8 database cases passed sequentially afterward. These failed attempts are retained. Final v0.19.0 release checks subsequently passed **all 88 account HTTP/browser tests together**, **all 22 policy/database/installer tests together**, and **all 53 tool fixtures**, after correcting the exact indexed-guide fixture from25 to26 for this new guide. No timeout, security, validation or accessibility guard was weakened. Final-build entry checks passed11 Chromium +11 WebKit, and local workerd smoke passed6 unconfigured +8 synthetic-account checks.

The HTTP gateway is **test-only synthetic Auth plus canonical SQL in serialized single-session PGlite**, not hosted Auth/PostgREST or real multi-connection concurrency certification. No fresh clean install, full default-suite, remote CI, hosted security/email/recovery, manual assistive-technology or physical-device acceptance is implied. P8 status remains in the [sole implementation tracker](IMPLEMENTATION-TRACKER.md). Release/version status is also recorded there; implementation evidence does not itself mean a Git commit, deployment or hosted schema activation.

[Requirements](specs/012-personal-loans/spec.md) · [Spec Kit plan](specs/012-personal-loans/plan.md) · [task checklist](specs/012-personal-loans/tasks.md).

## Local release record

Released locally as **v0.19.0** using the owner-approved **21 December 2026 history label**, not a claim about today. Package/lock/release history/generated changelog are synchronized, Unreleased is empty and release verification passes. No Git repository was initialized and no commit, tag, push, remote release, deployment or hosted SQL was performed. The local preview runs the final build with no Supabase credentials, so it correctly shows unconfigured account setup.

Final original payload/lab gates pass on unconfigured account-entry aliases:3 finite samples, median LCP1073.52ms/CLS0/TBT21.5ms/performance1.00; login213887/245760, dashboard alias231707/286720 and CSS24129/24576gzip bytes. These are not authenticated-workspace or lending performance measurements and do not imply a new optimization. See [release verification](RELEASING.md#v0190-local-personal-lending-release-verification-record) and the sole tracker for remaining gates.
