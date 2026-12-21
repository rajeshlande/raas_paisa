# Scoped convergence — Settings / Configuration split

2026-12-07 · Application **0.16.1** · Navigation/presentation correction, not new finance functionality.

## Delivered

- Configuration now has exactly **Payment methods** (How you pay and receive) and **Categories** (Categories & optional subcategories). Payment setup/custom CRUD/category/child/library/explicit-compatibility/revision/usage/history guards are unchanged.
- Settings now has exactly **Appearance** (Light, dark or system), **App & data** (Workspace, install & data safety) and **About** (Version & release notes). Same shared section navigation in demo/accounts; demo-only recovery/reset and online-only account boundaries stay separate.
- Added explicit account Settings destination, removed duplicate full Appearance/About header disclosures, retained compact theme/install shortcuts and Settings → Open app configuration. Account Settings does not require finance configuration to load successfully.
- Native theme radios cover their full labelled choices for pointer/keyboard accessibility in narrower Settings content. Five account destinations share one phone bottom-bar row, preserving44pxtouch targets. The Configuration shortcut is in the Settings header, not a footer location that can be covered by the update banner.
- Existing saved data, lock/revision/usage/last-active/capacity/destructive/compatibility safeguards are retained. No schema/API/dependency or financial validation/save logic change, automatic migration, preset setup, account backup claim or new data operation.

## Evidence and corrections

Logs remain in ignored `.cache/settings-split/`; machine-readable evidence remains in ignored `reports/settings-split/verification.json`. Spec Kit create-feature/setup-plan/prerequisite scripts used; feature006 owns this navigation correction. Main tracker remains the only phase-status source.

- First98-case Chromium run: **96 passed / 2 failed** (`chromium.log`). Desktop/tablet System theme selection revealed the native1pxradio's hit point could be intercepted by a neighbouring label in the new narrow layout. Debug logs established all Axe/animation checks completed; this was an actual pointer-target issue, not a slow audit. Fixed the radio to cover its label, without force clicks or timeout increases. Corrected appearance/hub/version subset: **25 passed** (`corrected-focused.log`). Temporary instrumentation was removed.
- First account run: **68 passed / 1 failed** (`account.log`). Existing phone bottom-bar assertion found the fifth Settings destination wrapped to a second row. Changed the account-only mobile grid to5columns; full HTTP/SSR suite then **69 passed** (`account-final.log`). All finance/auth/taxonomy/payment/budget/wealth/owner/error checks retained; updated only obsolete full-header About navigation to Settings → About.
- First WebKit run: **68 passed / 1 failed** (`webkit-final.log`). At390pxthe update banner could intercept the new footer Configuration shortcut. Moved that shortcut to the Settings header rather than forcing the click or dismissing the banner in tests. Complete configured WebKit rerun: **69 passed** (`webkit-corrected.log`), including exact2/3section ownership, themes/Axe/layout, optional child/category/method operations, offline/PWA, installation and mobile navigation.
- Final complete focused Chromium rerun: **98 passed,0failed (5.7 minutes)** (`chromium-final.log`). Includes split ownership/keyboard/no-write navigation, configuration/payment/category/compatibility guards, budget recovery, appearance/layout/Axe, PWA/offline/install, quality, composition and version regressions.

- Final handoff build/typecheck pass; worker **36fecbc0462519f3**,59public assets +5anonymous shell routes. Last rebuild only corrects the category-budget recovery-help path to Settings → App & data. After that rebuild: **20hub/version Chromium smoke cases** (`handoff-smoke.log`) and **3fresh account hub cases** (`account-smoke.log`) pass. Account header-shortcut placement is included in the final smoke; the complete69-case account run above predates that presentation-only relocation.
- Original performance caps pass unchanged (`performance.log`): login JS **234732/245760 B**, dashboard JS **285331/286720 B**, CSS **23640/24576 B** gzip. Three-run synthetic mobile median LCP **929.6902ms**, TBT **61ms**, CLS **0**, performance **100**. This is local lab evidence, not field/device certification.
- Release-tool12/docs-tool5/deployment-tool10 fixtures, schema/deployment/release metadata, docs links and scoped formatting pass. SQL checksum unchanged. Temporary diagnostic test logging was removed; no force clicks, timeout increases, disabled Axe rules or skipped final tests.
- Visually inspected390pxlight Settings/About and1440pxdark Configuration/Categories screenshots showing the requested3/2split. Evidence folders remain ignored. Tasks/main tracker updated; no new archive/export copy.

## Boundaries

Canonical SQL **1.3.0/revision4**, SHA-256 `759936382e56a0784052833cf03cacacc78d841f259ab9fef09b8ccfbbbd9785`, unchanged. No fresh full-default database suite, actual Supabase stack/type parity, Workers adapter/smoke, hosted security/recovery or physical-device certification claimed. Browser engines/account gateway doubles are local evidence only. No ZIP/external duplicate evidence, remote push, deployment or hosted SQL. P8 remains **Blocked,7of8** in the main implementation tracker.
