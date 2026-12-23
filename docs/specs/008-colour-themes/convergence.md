# Feature008 implementation and verification record — Unreleased

> **Subsequent release authorization:** the earlier Unreleased/held state below is a retained implementation record. The owner later requested release and explicitly approved21December2026 as the release-history label, not a statement of today. One controlled minor bump prepared **v0.18.0**; latest release verification and limitations are in the [main tracker](../../IMPLEMENTATION-TRACKER.md). Earlier decisions/results are preserved, not silently rewritten.

This is scoped implementation evidence, not a second phase tracker. See [main tracker](../../IMPLEMENTATION-TRACKER.md) for status. The discarded prototype was not restored.

## Delivered in the working tree

- Shared Settings → Appearance native radios for **Green, Blue, Purple and Amber**, with named labels, swatches, checked borders and a non-colour checkmark. Existing Light/Dark/System radios and public “Color theme” mode selects remain independent.
- Coordinated light/dark background, surface, tint, border, readable text, action, focus, chart and browser-chrome tokens. Green is the fallback; categorical charts retain multiple distinct hues and labelled data. Warning/danger tokens are deliberately not palette-dependent.
- Device key `raas_paisa_colour_v1` is separate from the unchanged mode key `raas_paisa_theme_v1`. No account preference API, schema change or financial data is involved. Shared provider covers public, demo and account screens.
- Read-only pre-paint bootstrap, safe allowlisting, storage-denial fallback and explicit write-failure message, OS-mode changes and cross-tab/clear events. Subscription reconciles changes made by another tab between bootstrap and hydration.
- No layout redesign, data reset, changed integer-paise calculations, transaction validation, historical labels, catalogue choices or save/delete rules.

## Defects found and corrected during implementation

1. Hydration initially used the server Green snapshot in the mode effect, overwriting saved Blue after reload. The effect now reads the bootstrapped root preference; all palette/mode reload cases cover it.
2. A WebKit cross-tab check initially missed an update around listener attachment (21 passed/1 failed, isolated rerun passed). Added subscription-time reconciliation and a deterministic delayed-hydration regression rather than relying only on timing.
3. Test setup assumed an exact “Recent transactions” heading without its displayed count, and attempted to persist already-selected default Green without an onChange. Fixed those test assumptions; did not change working UI or weaken assertions.
4. Kept the categorical third hue independent of current-period income so palette coordination does not collapse two categories onto one colour.
5. A later WebKit run had 23 passing cases and one strict-locator error because both the storage warning and existing PWA-update banner have role=status. Scoped the assertion to Appearance settings; the final full 24-case WebKit run passes.
6. The two new account tests initially treated the existing reload-time workspace bootstrap POST as a palette write (6 passed/2 failed). Assert no API writes while selecting palettes, then explicitly expect the unchanged single workspace-bootstrap POST on reload; final full 8-case account run passes.

## Local verification

- Node **22.24.0**; existing installed dependencies, not a newly certified clean npm ci.
- Production build and TypeScript pass.
- **52 focused Chromium tests pass**: 24 colour-theme regressions, 5 existing appearance cases, 15 Configuration/Settings cases and 8 PWA cases. Covers phone/desktop × all four palettes × light/dark, 320px controls/keyboard, full-page Axe checks for settings/overview, reload, denied/invalid storage, independent System changes, cross-tab/clear, no financial-store changes, delayed hydration, no-hydration bootstrap and cached-demo offline use.
- **31 tool tests pass**: colour tokens/bootstrap/contrast 6, docs 5, release 12, clean PWA generation 4, build-safety 4. Token contrast assertions check primary readable text pairs and white-on-primary buttons in both modes. These are not a claim of exhaustive manual accessibility.
- Schema checks pass: **1.3.0 / revision 4**, existing step checksums unchanged. Deployment configuration check passes without hosted certification.
- `db:types:check` cannot generate from the absent local Supabase stack; it exits nonzero and leaves the existing type contract untouched. No backend contract changed. TypeScript passes against the existing contract.
- **24 WebKit colour-theme tests pass**, using touch-enabled WebKit at phone and desktop widths. This is not a physical iPhone/iPad certification.
- **8 local HTTP gateway/account UI tests pass**, including all 4 palettes × Light/Dark at 390/1440px, scoped Axe checks, account-to-demo preference consistency, unchanged account configuration/demo storage and zero financial API writes while changing palettes. The existing reload-time workspace bootstrap remains unchanged. This is a local test double, not hosted Supabase acceptance.
- Final production rebuild passes and preview is restarted on the Unreleased working tree with 0.17.3 metadata. `release:check`, schema, deployment-config and docs checks pass; `release:verify` exits 1 because the owner explicitly held pending notes. The verifier was not bypassed or weakened.
- Final three-run local simulated-mobile Lighthouse and original budgets pass: median **LCP 932.05ms, CLS 0, TBT 129.39ms, performance 0.99**. Login JS gzip **236,715 bytes ≤245,760**; dashboard **283,108 ≤286,720**; CSS **24,195 ≤24,576**. No caps were changed. These are local lab measurements, not field/device metrics.
- Four fresh post-rebuild Chromium smoke checks pass: denied writes, no-hydration bootstrap, cached-demo offline reload and delayed-hydration tab reconciliation.
- Visual review: phone Purple/dark and desktop Amber/light settings reviewed; labelled controls, selected state and coordinated surfaces are intact. Full-page screenshots can position sticky/focused elements differently from a normal viewport; they are ignored local evidence, not source deliverables.

## Owner-held release and limits

The owner explicitly chose **Leave release pending**, rather than reusing the existing 21 December 2026 release-history label. Package/lock/history stay **0.17.3**; this feature stays in **Unreleased**, with proposed compatible minor version **0.18.0** deferred pending date review. Preserve historical entries and date-order safeguards. `release:check` validates pending metadata, but `release:verify` must continue rejecting pending notes; no exception was added.

No push, tag, deployment, hosted SQL, new archive or silent replacement of the historical v0.17.3 bundle. No fresh full default-suite, clean dependency-install, remote CI, hosted Supabase or physical-device acceptance is claimed. P8 remains Blocked, 7 of 8, at its previously documented local boundary. The running local preview may include these Unreleased changes while About correctly retains 0.17.3.

## Subsequent local release — v0.18.0

The owner requested release, lifted the earlier hold and approved **21December2026 as the release-history label**, not a claim of today. One controlled minor bump synchronized package/lock/history/changelog and cleared Unreleased notes; final release metadata/verifier pass. Production/PWA and staging-target OpenNext Worker build/dry-run pass. The local preview runs0.18.0; no push/tag/deploy/hosted SQL/archive occurred.

Release verification: full default attempt **623 passes /1 worker SIGKILL** out of624; the entire isolated affected wealth-database suite then **30 passes**. This is not a single all-green624-case run. **104 WebKit**, **74 local account HTTP/UI**, **6 unconfigured Worker**, **8 synthetic-account Worker**, **48 tool fixtures** and **16 fresh final-build UI/version/offline checks** pass. Local doubles/browser emulation do not certify hosted Auth or physical devices; clean npm ci and remote CI remain unproven.

Final original performance caps pass with three explicitly finite-metric lab samples: median **LCP954.93ms, CLS0, TBT44.5ms, performance1.00**; gzip bytes login236715/245760, dashboard283016/286720 and CSS24129/24576. No cap changed. This re-verifies the earlier TBT gate; it does not invent a code optimization, erase the earlier242ms failure or fix the maintained checker's incomplete-sample weakness. Editor opener-focus follow-up and P8 external gates remain unchanged. See the [main tracker](../../IMPLEMENTATION-TRACKER.md) for current status and reports/release-0180/verification.json for local evidence.
