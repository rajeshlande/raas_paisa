# P7 account wealth screens and local integration handoff

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

> **Report storage:** Paths under `reports/` refer to untracked local evidence or downloadable CI artifacts, not files in this repository. See [EVIDENCE.md](EVIDENCE.md) for preservation and regeneration.

**Delivered locally:** app **0.12.0**, 7 December 2026. Canonical schema stays **1.3.0 / revision 4**, byte-identical to the preceding API slice. [IMPLEMENTATION-TRACKER.md](IMPLEMENTATION-TRACKER.md) is the sole phase-status source.

This finishes P7's **locally integration-ready implementation/fixture scope** under the [roadmap's explicit environment limitation](FEATURE-ROADMAP.md#p7--online-account-integration-and-database-upgrades). It is **not** production, connected-account, real Supabase, multi-connection, security-advisor, backup/restore, physical-device or screen-reader certification. Those gates remain pending. P8 is not started or authorized; its local prerequisites are now ready.

## Account → Wealth

The lazy Wealth entry is separate from Transactions, Configuration and Budgets. After separate account/Auth/schema setup, it works with initialized account configuration in taxonomy format 1 or 2; it does not force subcategory opt-in or import starter/demo balances.

- **Overview:** manual INR assets, positive liabilities and net worth (subtract debt once), full-owner known/item/stale counts, incomplete/unknown disclosures and selected Asia/Kolkata as-of date. Unknown before the first valuation is not zero. Exactly 35 days carried is not stale; more than 35 is stale, evaluated against the selected historical date.
- **Pages:** bounded 10/25/100-item keyset pages. Totals cover every retained owner item regardless of page or archive-list filtering. Overview as-of input/applied date, archive inclusion, page size and cursor state survive form/history/trend navigation in memory; successful writes restart the list cursor, not the selected date/page size. Pages are live reads, not a frozen multi-request export.
- **Archived balances:** disclosure shows archived asset/liability totals and an explicit Include archived items option. Archive changes list visibility, never historic/current totals. Restore by unchecking archive in Edit details.
- **Add item:** asset/liability group selection, name, exact decimal INR balance, date and note. A liability defaults to a liability group and is entered as positive debt. Creation and the first valuation commit together through the existing API. No classification/sign flip through metadata editing.
- **Edit details:** rename/archive only. No hidden balance, kind/group, currency, reopen or delete mutation.
- **Record value:** new dates add an observation; an existing date shows its saved amount/revision and requires explicit correction confirmation. Use this date's saved value is deliberate, not automatic draft replacement. Editing amount/note/date clears confirmation. Earlier corrections do not replace a later current valuation.
- **History:** 25-revision cursor pages, newest date/revision first; logical date/revision counts, immutable notes/recorded timestamps, Current revision versus Superseded. Correcting a current historical revision opens its exact date/amount/note and preserves older revisions.
- **Close:** separate explicit zero-balance confirmation. Date cannot precede the latest valuation or be future. Same-date closure appends the zero correction; absent-date closure creates a new logical observation. Earlier corrections remain possible after closure; a later/nonzero closing value, reopen and hard-delete are unsupported. Closure never deletes transactions or history.
- **Month-end trends:** accessible, keyboard-scrollable table of 1–24 completed calendar month ends, positive assets/liabilities, signed net worth and coverage/stale flags. No incomplete current-month endpoint is fabricated. Values use the same full-owner as-of contract, including leap-day boundaries and archived balances.

No bank connection, feed, market pricing, automatic transfer/reconciliation, rollover, demo conversion, bulk import/export or automatic recovery is added. Valuation changes never affect Recorded balance, transaction totals or budget spending.

## Drafts, revisions and uncertain responses

Drafts exist **only in component memory while the form remains open**. No localStorage/sessionStorage/IndexedDB finance persistence, service-worker response cache, mutation queue, background sync, automatic retry or demo fallback is used. Full page reload, sign-out or leaving Wealth discards the draft. Forms warn on native unload; Cancel/Back is explicit abandonment, not save/undo. Browser Forward does not promise recovery of an abandoned in-memory draft.

- Opening item revision is retained, not silently replaced by a background account refresh. Date context reads compare both latest and selected-date history revisions to that opening item revision. A mismatch blocks Save and retains fields until an explicit saved-version reload.
- **Reload saved version** replaces unsaved values with saved metadata/the chosen date's saved valuation (or blank fields for a new date), captures a fresh item revision and clears confirmation. It does not merge or save. History reload and wealth refresh are separate deliberate read actions.
- Network/server/invalid-acknowledgement ambiguity locks fields and Save. **Check saved state** performs bounded reads, matching stable item/revision IDs (and amount/date/note), close-operation ID/date, or current matching metadata at a newer item revision. It sends no mutation. Submitted identifiers remain visible for manual review.
- If a submitted operation is found, the view returns to refreshed state without a duplicate write. If not found, the UI warns that an interrupted request may still be processing and requires explicit reload/reset before another save. Stable IDs remain retained. An unchanged operation cannot silently become an extra valuation/item.
- A new-item reset checks previously submitted state first and keeps the original item/logical/revision IDs; it never generates a fresh create identity just to bypass a duplicate conflict. Same stable IDs with different saved valuation content fail review instead of claiming the changed draft was saved.
- Metadata has no append-only operation log: its saved-state message confirms current matching values at a newer revision, **not proof of which request caused them**. Subsequent renames can require manual current-state review rather than response replay.
- Busy writes disable account navigation/sign-out and form controls; browser Back is guarded during a pending mutation. Headings and errors receive focus; return navigation restores the originating overview action when available. No ARIA live status substitutes for explicit confirmation.

Saved-state lookup is bounded by the existing 100-item/50,000-revision owner limits. Date context uses a high revision cursor above the possible retained count to find the exact date without loading the full ledger. Saved-operation search pages at most the bounded retained history and stops when the selected date has passed; it is an explicit user-invoked read, not response replay or an automatic retry. The supported revision/CAS and direct-owner-DML limitations remain as documented in [P7-WEALTH-API.md](P7-WEALTH-API.md) and [P7-BUDGETS.md](P7-BUDGETS.md).

## Implementation boundary

- `components/cloud/wealth.tsx`: lazy overview/history/trend views and in-memory navigation.
- `components/cloud/wealth-form.tsx`: account-only create/metadata/valuation/close forms, confirmations, draft/revision/uncertain-response flow.
- `components/cloud/wealth-client.ts`: validated account reads, date context and stable-ID saved-state checks.
- `lib/account-wealth-ui.ts`: storage-free amount/group/date/context/lifecycle presentation helpers.
- Existing wealth layout CSS is reused; account-specific styles live in `components/cloud/wealth.css`. No demo ledger/repository or demo mutation function is imported.
- Shared `components/cloud/request.ts` now exposes HTTP status on `AccountRequestError`; other account consumers keep the same Error/message behavior. Wealth distinguishes conflicts from ambiguous network/server outcomes without stripping/retrying fields.
- No API request contract, table, SQL payload, schema checksum or hosted configuration changes in this request. Backend protocol and recovery rules remain in [P7-WEALTH-API.md](P7-WEALTH-API.md).

## Evidence and P7 exit review

**539 distinct automated checks:** 463 default + 64 production HTTP/browser fixture + 12 release fixtures, including **4 new UI-policy + 25 new account wealth UI checks**. Targeted development repeats are not extra checks. The full suites ran sequentially and passed against v0.12.0 UI code. A later release-notes-only rebuild (no functional changes) was rechecked with all 64 HTTP/browser cases, the 5 version/About/offline cases already included in the default suite, release checks and fresh performance gates; those repeats are not extra distinct checks.

- Basic functional checks cover exact asset/debt creation, no transaction/budget/demo side effects, correction confirmation/reset, retained older revisions, historical unknown/stale boundaries, metadata and valuation conflicts, explicit reload, archive disclosure, offline retention/no queue, lost create/metadata/closure responses and stable-state verification, failed-before-commit reset, pending-write Back/navigation guard, invalid/future-input error focus, same-date closure/earlier correction/post-close protection, history and item pagination, trend/as-of reconciliation and fail-closed reads.
- Development tests exposed returning to the default 25-item page after a form, which could hide a later item; overview query state is now retained in memory and the unchanged responsive scenarios pass. No test timeout/assertion was relaxed to hide this defect.
- **40 screenshots:** overview/editor/history/closure/trends × 320/390/768/1440 × light/dark, no horizontal document overflow and automated WCAG A/AA violations. Final 320-light editor, 1440-dark trends and 390-dark closure were visually inspected. No physical-device/manual screen-reader certification is claimed.
- Build/typecheck/format/release/schema gates pass. Synthetic three-run mobile lab median performance **99**, LCP **990.3107ms**, TBT **102ms**, CLS **0**. Login JS gzip **234583B**, dashboard **284707B** (2013B headroom), CSS **20347B**; unchanged limits. These are lab/fixture measurements, not field performance.
- Worker `05b07328e925728e` contains 54 public static assets + 5 anonymous demo routes. Public static code assets are not financial data; live account/API responses remain excluded.
- P7 C01–C07 evidence now spans the earlier [taxonomy](P7-ACCOUNTS.md), [budgets](P7-BUDGETS.md), [wealth API](P7-WEALTH-API.md) and this UI slice. Canonical fresh/v1/v2/v3 upgrades, replay/rollback/checksums, owner/anonymous isolation, invalid/stale/duplicate writes, bounded APIs and fixture UI/no-store/demo separation pass. Actual-stack/type-generation absence is explicitly recorded, as the roadmap permits for the local integration-ready exit.

Evidence: `reports/p7-wealth-ui-verification.json`, `reports/p7-wealth-ui/`, current Lighthouse/performance JSON, `/home/user/raas-p7wu-{build-final,regression-final,http-final,release,performance,format-final}.log`. Historical slice evidence remains historical and is not relabelled as a live Supabase result.

## Remaining environment and launch gates

Docker/psql/full local Supabase and a configured hosted project are unavailable here. Database types remain **hand-authored, not generated against a real stack**. Real Auth/PostgREST/grant exposure, concurrent connections/lock ordering, security advisors, backup/restore, target devices/browsers and manual assistive-technology checks remain unverified. Direct table grants needed by security-invoker RPCs do not turn UI acknowledgement into an unbypassable owner-SQL consent guarantee.

No project connection, hosted migration, deployment, remote tag/release, service-role bypass or P8 implementation occurred. P8 needs a separate user request; environment-dependent validation must either obtain actual authorized evidence or remain visibly blocking release readiness. P7 local completion is not blanket launch approval.
