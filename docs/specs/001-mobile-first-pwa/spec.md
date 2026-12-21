# Feature specification: mobile-first pocket ledger PWA

Created 2026-12-07 · User approved direction: **calm pocket ledger** (green brand, not warmer rebrand). Feature ID 001-mobile-first-pwa; local work, not an actual Git branch/push.

## User scenarios and acceptance

### US1 — read and navigate on a phone (P1)

As an iOS/Android user I can see recorded money clearly and reach existing sections without precision taps.

- Given a 320/360/390/430px viewport, login, demo, account setup and transaction entry fit without horizontal document scroll.
- Given overview, recorded balance is the primary full-width money panel; income/expenses are comparable secondary figures and savings retains its exact calculation and context.
- Given phone navigation, touch controls including month/period selectors are >=44px high and action icons >=44px square. Tabs indicate the active section; demo budget/net worth shortcuts remain discoverable.
- Given an account workspace, its existing four sections have persistent labelled phone navigation. Account controls never imply local demo storage or offline sync.

### US2 — record deliberately with a keyboard (P1)

As a user entering money, I retain the existing individual transaction page, native date and decimal input, explicit Save and cancellation without writes. At 390x480 simulated keyboard height, fields are >=16px and the save action can be scrolled into view without trapping focus or covering input. Existing history/back/cancel/error behaviour is preserved. No gesture dismissal or automatic destructive action is introduced.

### US3 — install and understand connectivity (P1)

As a phone user I can find installation help from login and the account workspace as well as demo settings. iPhone/iPad guidance explains Safari/Share/Add to Home Screen; Android supports an available browser prompt and a menu fallback. A dismissed native prompt does not falsely mark the app installed. Standalone detection continues to use standard media and iOS standalone fallback. If offline during an update, the app explains that reconnection is needed without reloading or opening unrelated install help. Demo vs account offline boundaries remain explicit.

### US4 — retain accessibility and desktop quality (P2)

System text, restrained copy, clear contrast and larger reading sizes replace dense small print on phones; charts retain data tables. Light/dark, reduced motion, landscape, keyboard navigation and desktop layouts remain usable. Original agreed JS/CSS/performance budgets do not increase.

## Non-goals and edge cases

No SQL/data migration, new finance feature, cloud offline cache/write queue, push notifications, biometric login, native wrapper/store submission, analytics/consent SDK, typography CDN or component-library replacement. Existing public manifest starts the demo (/login); clearly explain this rather than silently sending private account routes into the offline cache. Settings incomplete, network loss, denied installation, embedded browser, retained updates and long labels/large amounts have explicit or inherited safe fallbacks. Network presence is not proof the account server is reachable.

## Success criteria

Automated mobile tests verify US1–US4, existing suites remain green, baseline budget limits stay unchanged, browser evidence includes Chromium phone emulation and WebKit where available. Automated tests/desktop WebKit are not actual iOS Safari, Android installation, OS keyboard or VoiceOver/TalkBack certification. Physical-device checklist remains open in the tracker. This request does not complete P8.
