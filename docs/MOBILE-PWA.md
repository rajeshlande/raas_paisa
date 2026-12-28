# Mobile-first PWA — pocket ledger

The v0.13.0 redesign follows the **calm pocket ledger** direction selected by the user: retain the green identity, quiet chrome, aligned INR figures and a clear recorded-balance hierarchy. It is an installable web app, not a native iOS/Android package or App Store approval.

## What changed

- System UI font; readable phone labels/metadata and quieter copy. The overview title is specific, not a greeting. Existing money semantics are preserved.
- Full-width recorded balance on phones; paired income/expenses; quieter savings context. The balance is still opening demo balance + recorded activity, not a bank balance or month-only total.
- Actual reporting-month and chart-period controls meet 44px touch heights, as do phone action controls. Native form fields keep >=16px editable text to avoid iOS focus zoom; pinch zoom is not disabled.
- Four labelled bottom tabs remain in the demo. The existing account sections now use a fixed four-item phone tab bar rather than wrapping in the content. Desktop navigation is retained.
- Safe-area-aware page/chrome spacing, dynamic-viewport metadata, scroll clearance and a reachable full-page transaction action row. Save/delete/Back behaviour, failed drafts and native date/decimal inputs remain unchanged.
- Installation access on real account entry/workspace; retained demo components are test-only. Android native prompt when available, browser-menu fallback otherwise, and iPhone/iPad Safari instructions. Prompt acceptance is no longer mistaken for completed installation.
- Offline update requests announce reconnection without activation/reload or opening install instructions. App updates remain user-triggered; finish/cancel open forms first.
- Account offline status explains that a connection is required and writes are not queued; adding a new transaction is disabled while the browser reports offline. Reachability can still fail while navigator.onLine is true; existing API errors retain drafts and explicit retry rules.

## Offline and launch boundaries

The manifest starts at `/account`, as does the dashboard shortcut. Legacy `/login` redirects to real account sign-in. Installation is not authentication or a backup. Only public static assets/offline notice are precached; no navigation redirects or account HTML are cached. Account pages and APIs remain network-only. No account-offline write queue or automatic local-data import was added. Older already-open tabs may still use an earlier worker until the existing user-approved update flow completes; do not clear browser financial storage to force an update.

On iOS/iPadOS use Safari → Share → Add to Home Screen (Open as Web App when offered). On Android Chrome/Edge use the available install prompt or browser menu. HTTPS and browser support are required. Embedded previews may not expose installation; open the deployed origin directly in a browser tab. Uninstalling/clearing browser storage may delete demo data. Neither installation nor a cached shell is a financial-data backup.

## Audit, spec and implementation record

- [Unslop audit / research and attribution](specs/001-mobile-first-pwa/research.md)
- [Specification](specs/001-mobile-first-pwa/spec.md), [plan](specs/001-mobile-first-pwa/plan.md), [tasks](specs/001-mobile-first-pwa/tasks.md), [requirements checklist](specs/001-mobile-first-pwa/checklist.md)
- [Local convergence review](specs/001-mobile-first-pwa/convergence.md)
- [Sole phase tracker and open acceptance gates](IMPLEMENTATION-TRACKER.md)

Actual GitHub Spec Kit CLI scaffolding/scripts were used, with generic command definitions under `docs/tooling/spec-kit/commands/` and templates/workflows under `.specify/`. No slash commands were pretended to execute as shell commands. Specs live here to preserve the documentation-folder policy. Resume feature tooling from the project root with:

```sh
export SPECIFY_FEATURE_DIRECTORY=docs/specs/001-mobile-first-pwa
bash .specify/scripts/bash/check-prerequisites.sh --require-spec --require-tasks --include-tasks --json
```

This is shell syntax for Bash/Git Bash; PowerShell uses `$env:SPECIFY_FEATURE_DIRECTORY="docs/specs/001-mobile-first-pwa"` and needs an appropriate script/runtime setup. The CLI and reference clones are development-only research cache, not runtime dependencies. Existing controlled release tooling remains authoritative; no Changesets publishing process was added to this private app.

## Reproduce local checks

Use the project Node26.14.0 pin in `.node-version`, `npm ci`, and install the browser engines. Tests expect an **unconfigured** production Next server on port3000, not a real account project.

```sh
npx playwright install --with-deps chromium webkit
npm run build
# Run npm start -- --port 3000 in a separate terminal, then:
npx playwright test tests/mobile-first.spec.ts
npm run test:mobile:webkit
npm run test:e2e
npm run test:backend:http
npm run test:performance
npm run check:docs
npm run test:docs
npm run release:verify
```

`test:mobile:webkit` separates real-account entry tests on production port3000 from retained demo component/PWA tests in the loopback-only fixture on3001. Both use desktop WebKit with touch emulation. Chromium runs phone viewport tests and the full existing suite. The HTTP runner owns disposable local fixture servers and never connects to a real Supabase project. Synthetic install events test application state, not the operating system's install UI. CI now has a dedicated WebKit job and retains its generated evidence for14days. No remote CI run was performed here.

Build/Worker checks, performance samples, failures and corrected reruns are recorded honestly in ignored `reports/mobile-pwa/verification.json` and logs; [evidence storage](EVIDENCE.md) explains retention. Browser screenshots and downloadable ZIPs are preserved outside the project at handoff. Existing performance caps were not increased. Automated Axe checks and a simulated keyboard-height viewport do not certify accessibility, native keyboard geometry or field INP.

## Physical-device acceptance — still required

Use fictional data/test accounts on staging. Record actual device/OS/browser versions and results in the implementation tracker, not an invented pass here.

- [ ] iPhone Safari: install via Share, launch from Home Screen, check standalone title/icon, safe areas, portrait/landscape and background/resume.
- [ ] iPad Safari (desktop UA): installation help, orientation/split-screen, text enlargement and pointer/touch use.
- [ ] Mid-range Android Chrome: prompt acceptance/dismissal/menu fallback, standalone launch, keyboard decimal/date input and back behaviour.
- [ ] Real keyboards: description/note focus, amount decimal input, scroll to Save, browser toolbar/keyboard resize without obscuring actions; no implicit writes when leaving.
- [ ] Accessibility: VoiceOver/TalkBack names/order, 200% text/zoom, reduced motion and high-contrast/reduced-transparency preferences; no clipped critical values or focus under fixed bars.
- [ ] Retained legacy components (test fixture only): complete setup online, airplane-mode reload/create/edit, exit/reopen; do not mistake these checks for production account offline support.
- [ ] Update: finish/cancel a dirty form before activation; dismiss/defer update, offline reconnect and rollback behaviour without losing unsaved input.
- [ ] Configured account: real hosted email confirmation/recovery/PKCE/session refresh, offline failures with retained drafts/no queued writes, private response headers and two-owner isolation through the intended Worker origin.

These manual/hosted gates are not satisfied by Chromium/WebKit automation or local unconfigured workerd. P8 remains Blocked. The existing experimental OpenNext Node middleware warning remains relevant to hosted Auth acceptance; it was not hidden or solved by UI changes.
