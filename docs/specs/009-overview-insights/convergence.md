# Feature009 convergence — Unreleased, owner-held release

> **Subsequent release authorization:** the earlier Unreleased/held state below is a retained implementation record. The owner later requested release and explicitly approved21December2026 as the release-history label, not a statement of today. One controlled minor bump prepared **v0.18.0**; latest release verification and limitations are in the [main tracker](../../IMPLEMENTATION-TRACKER.md). Earlier decisions/results are preserved, not silently rewritten.

Scoped implementation record, not a second progress tracker. See the [main tracker](../../IMPLEMENTATION-TRACKER.md).

## Scope implemented

- Owner selected **Separate the two screens**, not merge/remove Insights.
- Overview keeps its four summary cards, five recent matching entries, reporting month, Add transaction and budget/net-worth shortcuts. No cash-flow/category charts, disclosure or analysis breakdowns remain there.
- Insights exclusively owns cash-flow/category charts and detailed category/subcategory breakdowns, with no repeated summary-card grid or recent-transaction list. Analysis renders immediately at phone and desktop widths; chart data-table disclosures and range/month controls remain accessible.
- Removed obsolete Overview disclosure state/styles and the category-card link that navigated from Insights to itself.
- Transactions retains its existing layout/summary/filter/sort behavior. The account workspace has separate transactions/configuration/budgets/wealth/settings navigation and no equivalent duplicated Overview/Insights panels, so it is intentionally unchanged. No new account analysis or demo fallback was introduced.
- Financial calculations, paise/date/history semantics, financial store keys, explicit saves/deletes, API/SQL/cache privacy, theme provider and existing navigation/hash protections are unchanged.

## Tests and evidence

Actual Spec Kit create/setup-plan/setup-tasks scripts ran through bash, with the scaffold under docs/specs. Direct execution initially lacked executable permission; no permission changes or script alterations were needed.

A new screen-ownership regression was run before implementation against the existing build and failed as expected: Overview contained three chart/disclosure elements where zero was required. The implementation removes the panels rather than hiding duplicated data with CSS.

Existing chart tests now navigate to the retained Insights destination. Their selected-month amounts, chart-range behavior, accessible table data/rows, touch sizing, sorting/detail and storage assertions remain. Mobile Overview checks still verify its summary-card layout and primary actions before separately testing Insights chart controls. Palette tests cover both distinct screens in all four palettes × light/dark.

### Verification results

- Node22.24.0 with existing dependencies; no new successful clean npm ci is claimed.
- **60 initial focused Chromium tests pass**: app5, audit safeguards8, design/chart10, mobile16, screen ownership10 and UI composition11.
- **36 touch-enabled WebKit tests pass**: design/chart10, mobile16 and screen ownership10. Covers 320/390/768/1440 light/dark, immediately available charts, touch sizes, keyboard activation, reporting month/range, Back/deep-link/reload and cached-demo offline behavior. These are browser emulation, not physical-device certification.
- **57 final-build Chromium tests pass**: all-palette colour24, Configuration/Settings15, screen ownership10 (repeated after final build) and PWA8. Palette cases now audit Insights as well as Overview/Appearance, verifying no duplicate cards/charts and no financial storage writes.
- **31 tool tests pass**: colour token/bootstrap6, docs5, release12, PWA-build4 and build-safety4. Production/PWA build, TypeScript, canonical schema1.3.0/rev4 checksums, metadata and docs checks pass. The restarted local preview includes this Unreleased working tree.
- Visual review: desktop/light Overview and Insights, phone/dark Insights. Overview contains summary/recent entries only; Insights begins directly with charts, then detailed analysis. Ignored full-page evidence may include the existing update banner or sticky navigation at its capture position.

### Performance gate — outstanding, not a full pass

Original caps are unchanged. Measured gzip payloads pass: login JS **236714≤245760 bytes**, dashboard JS **283017≤286720**, CSS **24136≤24576**. A first local three-run Lighthouse attempt had one missing/null metric sample; the existing checker printed a pass, but this was **not accepted as valid three-run evidence**. A finite-metric rerun failed the unchanged lab gate: median **LCP1082.97ms, CLS0, TBT242ms (limit200), performance0.95**. Attribution to this UI change versus local runtime variability is unproven; no passing lab performance result is claimed and no repeated-until-green certification or relaxed threshold was substituted. The incomplete-sample validation weakness is documented for a separate scoped follow-up, not silently changed in this UI request.

Functional/browser verification is complete at the focused local scope; full acceptance remains in review because of the performance gate and owner-held release. Screenshots/logs live in ignored screenshots/overview-insights and .cache/overview-insights; reports/overview-insights/verification.json and retained lab samples record the result. No source archive is created.

## Release boundary

Continue the owner's explicit **Leave release pending** decision: app/lock/history remain **0.17.3**, both colour themes and this deduplication are under Unreleased, and proposed 0.18.0 is not created. Do not rewrite old dates, bypass safeguards or claim final release verification succeeds with pending notes. No push, tag, deployment, hosted SQL, archive, remote CI or physical-device certification. P8 remains Blocked, 7 of 8.

## Subsequent local release — v0.18.0

The owner requested release, lifted the earlier hold and approved **21December2026 as the release-history label**, not a claim of today. One controlled minor bump synchronized package/lock/history/changelog and cleared Unreleased notes; final release metadata/verifier pass. Production/PWA and staging-target OpenNext Worker build/dry-run pass. The local preview runs0.18.0; no push/tag/deploy/hosted SQL/archive occurred.

Release verification: full default attempt **623 passes /1 worker SIGKILL** out of624; the entire isolated affected wealth-database suite then **30 passes**. This is not a single all-green624-case run. **104 WebKit**, **74 local account HTTP/UI**, **6 unconfigured Worker**, **8 synthetic-account Worker**, **48 tool fixtures** and **16 fresh final-build UI/version/offline checks** pass. Local doubles/browser emulation do not certify hosted Auth or physical devices; clean npm ci and remote CI remain unproven.

Final original performance caps pass with three explicitly finite-metric lab samples: median **LCP954.93ms, CLS0, TBT44.5ms, performance1.00**; gzip bytes login236715/245760, dashboard283016/286720 and CSS24129/24576. No cap changed. This re-verifies the earlier TBT gate; it does not invent a code optimization, erase the earlier242ms failure or fix the maintained checker's incomplete-sample weakness. Editor opener-focus follow-up and P8 external gates remain unchanged. See the [main tracker](../../IMPLEMENTATION-TRACKER.md) for current status and reports/release-0180/verification.json for local evidence.
