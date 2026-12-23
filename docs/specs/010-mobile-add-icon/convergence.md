# Feature010 — mobile Add entry icon, Unreleased

> **Subsequent release authorization:** the earlier Unreleased/held state below is a retained implementation record. The owner later requested release and explicitly approved21December2026 as the release-history label, not a statement of today. One controlled minor bump prepared **v0.18.0**; latest release verification and limitations are in the [main tracker](../../IMPLEMENTATION-TRACKER.md). Earlier decisions/results are preserved, not silently rewritten.

Scoped record; the [main tracker](../../IMPLEMENTATION-TRACKER.md) owns status.

Actual Spec Kit create/setup-plan/setup-tasks scripts ran via bash, under docs/specs. Before implementation the new regression reproduced the visible Add entry text on the existing mobile button.

Removed only the mobile floating control's visible text, marked the plus decorative, retained accessible name Quick add transaction and native button action. CSS uses48×48px without text padding; obsolete span rules are removed. Its existing safe-area/pending-update bottom offset, themed colours, page visibility, and desktop hidden state are unchanged. No account/financial/data/API/SQL/cache changes.

Tests extend the existing320/360/390/430px light/dark touch matrix with icon-only and48px-square assertions, plus700/701px boundary and keyboard-open/cancel/focus/no-transaction-write checks. Existing entry/update/PWA tests remain intact. **Final results:**25 Chromium and25 touch-WebKit mobile/PWA tests pass, including icon-only48px geometry across phone widths/modes,700/701 boundary, keyboard-open/cancel, no implicit save, short-view entry, update clearance and offline create/edit/configuration. Production/PWA build and TypeScript pass; local preview is restarted on the final app code. Unit/docs/schema/metadata/scoped-format checks are recorded in the main tracker.

One new test initially expected automatic return focus to the opener after Cancel (24 passed/1 failed). That expectation is not guaranteed by the existing editor lifecycle, which is unchanged here. The scoped regression now asserts the button receives focus before Enter activation, and Cancel restores the page/URL and unchanged transaction storage; it does not claim opener-focus restoration was fixed. Existing editor focus restoration warrants a separate follow-up rather than an unrelated change in this icon-only request.

Existing release hold stays in force at0.17.3, with Unreleased notes and no historical date rewrite. Feature009's valid-sample Lighthouse TBT242ms versus200ms remains open; this small presentation change does not certify that gate or fix the incomplete-sample checker weakness. No new full-suite/remote CI/hosted/physical-device certification, push, tag, deployment, SQL or archive. P8 remains Blocked,7of8.

## Subsequent local release — v0.18.0

The owner requested release, lifted the earlier hold and approved **21December2026 as the release-history label**, not a claim of today. One controlled minor bump synchronized package/lock/history/changelog and cleared Unreleased notes; final release metadata/verifier pass. Production/PWA and staging-target OpenNext Worker build/dry-run pass. The local preview runs0.18.0; no push/tag/deploy/hosted SQL/archive occurred.

Release verification: full default attempt **623 passes /1 worker SIGKILL** out of624; the entire isolated affected wealth-database suite then **30 passes**. This is not a single all-green624-case run. **104 WebKit**, **74 local account HTTP/UI**, **6 unconfigured Worker**, **8 synthetic-account Worker**, **48 tool fixtures** and **16 fresh final-build UI/version/offline checks** pass. Local doubles/browser emulation do not certify hosted Auth or physical devices; clean npm ci and remote CI remain unproven.

Final original performance caps pass with three explicitly finite-metric lab samples: median **LCP954.93ms, CLS0, TBT44.5ms, performance1.00**; gzip bytes login236715/245760, dashboard283016/286720 and CSS24129/24576. No cap changed. This re-verifies the earlier TBT gate; it does not invent a code optimization, erase the earlier242ms failure or fix the maintained checker's incomplete-sample weakness. Editor opener-focus follow-up and P8 external gates remain unchanged. See the [main tracker](../../IMPLEMENTATION-TRACKER.md) for current status and reports/release-0180/verification.json for local evidence.
