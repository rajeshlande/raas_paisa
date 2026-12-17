# P6 — demo net-worth history and month-end trends

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

Status and completion evidence are maintained only in [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md). This guide describes the local demo implementation, not account support. P7 account APIs and the canonical SQL are unchanged.

## Browse and correct

Open **Net worth → History & month-end trends** for the portfolio snapshot. Choose a real as-of date on or before today in Asia/Kolkata. **Use today’s date** returns the snapshot to today. The independent trend controls choose 3, 6, 12 or 24 completed calendar months; the current partial month is never called month-end. A month row opens that final-day snapshot. Browser Back/Forward restores the date/range encoded in the fragment.

Open **View history** on any current or archived item, or **View valuation history** on an as-of item. Revisions are newest date first, newest correction first within a date. The read-only history shows the saved time (IST), note, exact amount, superseded status and closing zero. Pages contain 25, 50 or 100 revisions; changing page size starts at page 1. Invalid/out-of-range links show an explicit reset, not a silent empty result.

**Correct this valuation** opens the existing full-page balance editor with that exact date, amount and note—not the newer current amount. Saving appends a revision with the existing logical observation ID and expected store/item/observation revisions. Earlier values are retained, never summed. Cancel/Save returns to the history and restores focus to the selected correction. An explicit **Reload saved version** refreshes that selected date, not the latest valuation. Existing conflict, shared Web Lock, quota and offline safeguards are reused. Another-tab updates disable stale drafts; missed notifications are still fenced at save. Failed writes retain input and leave stored history unchanged.

## Meaning of totals

- Select the latest observation date ≤ the chosen date **per item**, then its newest correction. Corrections restate the effective valuation history; this is not a time-machine view of what the app knew when the value was first entered.
- All currently retained items participate, even if added later. Before an item's first eligible valuation its value is **Unknown**, never an assumed zero. Current names/archive flags are shown; historical metadata is not reconstructed.
- Incomplete totals are labelled **known balances** and show coverage. When no item has an eligible value, display **Unknown**, not a fabricated zero. An empty portfolio is also unknown. Explicit recorded zero remains a known value.
- Carry values forward with their valuation dates, revision and calendar age. A value becomes stale only at **more than 35** calendar days relative to the selected snapshot/month-end. Exactly 35 days remains non-stale. Staleness does not erase a value or make it fresh pricing.
- Assets/liabilities are positive, separate integer-paise sums. Net worth subtracts liabilities once. Supported envelopes (100 retained items, 50,000 revisions) remain within safe exact integer totals at the per-item limit; display retains paise and Indian digit grouping.
- Archive never removes a value from historical/current totals. Closure remains one atomic dated zero plus `closedOn`; a same-day close appends its zero correction. Pre-close history and pre-close corrections remain available. The closing zero is read-only; no post-close valuation, reopen or hard delete is introduced.
- Future persisted observations are excluded from eligible snapshots/month-ends and flagged in revision history. Both save boundaries continue to reject future valuation dates. The public history helper and UI reject future as-of dates; the lower-level pure P3 projection remains usable for date-policy fixtures.

## Trend and data boundaries

The SVG line uses only complete tracked-inventory points; unknown/incomplete months create gaps, never zero points. A complete point may include stale carry-forward, disclosed in the exact-value table. The table is the accessible source of exact figures, coverage and stale counts, including incomplete months. These are manual balance-sheet estimates, **not investment returns**. A 24-month cap bounds projection work; the 1900 lower date limit clips earlier ranges rather than fabricating unsupported dates.

`lib/wealth-history.ts` derives read-only snapshots, month-end ranges and revision pages from wealth-v1. There is **no migration, new storage key, editable monthly-total dataset, automatic write on browse or deletion/compaction**. History is lazy-loaded and included in the generated offline shell asset inventory. Wealth corrections still write only the wealth-v1 envelope. Transactions, Recorded balance, configuration, budgets and category/workspace manifests are unaffected.

## Verification

- `tests/wealth-history-policy.spec.ts`: calendar/date boundaries, latest correction, first known/unknown, archive/closure, future exclusion, month-end reconciliation, exact maximum totals, revision fences and bounded 50,000-revision read/projection smoke check.
- `tests/wealth-history.spec.ts`: navigation/deep links, exact-date correction, closure, paging, invalid links, snapshot/table reconciliation, browser Back, failed-write input preservation, other-tab conflict/reload, first-entry offline/reload, finance-key invariance, keyboard focus and WCAG scans at 320/390/768/1440px in both themes.
- Local production evidence and screenshots: `reports/p6-verification.json`, `reports/p6/`. Full regression, release/schema and fresh lab-performance evidence are recorded at handoff in the tracker and report. Local mocked/embedded backend checks do not certify hosted Auth/PostgREST or live database changes.
