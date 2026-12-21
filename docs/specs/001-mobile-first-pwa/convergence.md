# Local convergence review — mobile-first PWA

## Verdict

**Locally converged for the approved UI/PWA scope; physical-device and hosted release acceptance remain pending.** This does not close P8 or certify real iOS/Android installation or Auth on Cloudflare.

## Traceability

| Requirement                        | Implementation                                                                                                                               | Evidence                                                                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| US1 phone hierarchy/44px targets   | app/mobile-first.css, demo ledger-stats, existing nav labels retained, account fixed phone tabs                                              | 320/360/390/430 light/dark Chromium + WebKit checks, account phone fixture, recorded before/after renders                                                                 |
| US2 deliberate readable entry      | Existing individual entry screen/history/validation retained; >=16px fields and safe-area action row                                         | Existing transaction-screen suite, PWA offline CRUD and new390x480 cancellation/reachability tests                                                                        |
| US3 honest install/update/offline  | PwaProvider appinstalled/standalone authority, prompt fallback, contextual guide, offline update alert; account state/entry install controls | Synthetic accepted/dismissed/standalone/update tests on both engines; real service-worker offline reload/create/edit tests on both engines; HTTP no-store/privacy tests   |
| US4 accessible/performance/desktop | System UI text and restrained brand, responsive overrides, no new runtime dependency                                                         | Axe/overflow on phone/desktop light/dark, existing appearance tests, unchanged performance caps, successful production/Worker build and6unconfigured workerd smoke checks |

## Actual execution and corrections

1. Initial focused run:34passed/2failed. Synthetic beforeinstallprompt events fired before React listeners were attached, so tests saw the manual fallback. Corrected the test to wait for preventDefault (actual listener readiness), not a sleep or product-only test flag. Final Chromium mobile15passed.
2. Initial WebKit mobile run:13passed/1short-height timeout; isolated traced case passed. Added the existing PWA suite to the dedicated WebKit command and used45s cross-engine test timeout (browser tests under resource contention, not a weakened assertion). Final WebKit **23passed**, including actual service-worker offline reload/CRUD/cache tests. No automatic retry policy.
3. Full default run: **482passed/1failed out of483**. Only failure: new update-alert test also matched Next's empty route announcer. Narrowed selector to the update banner and reran all15mobile cases:15passed. Production code did not change for this correction. The complete483-case command was **not** repeated after this test-selector-only correction; report coverage across runs, not a fictitious single green full run.
4. First HTTP suite under concurrent browser load:64passed/1multi-viewport timeout. Repeated the full fixture suite without concurrent load: **65passed**. No assertions removed and original fixture timeout retained.
5. Release12 + deployment10 + docs5 + type-generator6 fixtures pass. TypeScript, schema/release/docs/deployment checks, production build and Worker adapter build pass. Staging and production Wrangler **dry-runs only**;6unconfigured workerd checks pass. Canonical SQL untouched.
6. Original performance caps pass: mobile sample medians performance100, LCP954.7761ms, TBT72ms, CLS0. Gzip loginJS234553B/dashboardJS284651B/CSS22639B; caps245760/286720/24576B unchanged. Synthetic local lab, not field INP or real-device evidence.

## Remaining gaps (not hidden by convergence)

The [physical-device checklist](../../MOBILE-PWA.md) and existing tracker own manual iPhone/iPad/Android, VoiceOver/TalkBack, installation/update/keyboard, hosted Auth/runtime/email/security/recovery gates. No real stack rerun for UI-only changes, no external credentials/configuration, no Git initialization/push/tag, no remote CI or hosted deploy/SQL. Device sign-off must precede production-readiness claims.
