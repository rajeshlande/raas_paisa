# UI/UX codebase audit & improvement report

**raas paisa · 21 December 2026**  
**Audited application:** 0.16.3 · **Report-only publication:** 0.16.4  
**Method:** UI UX Pro Max guidance + source inspection + local browser evidence

> This report recommends improvements; it does not implement them. Preserve the calm green pocket-ledger identity, existing saved data, two-level categories, independent Income/Expense lists, integer-paise validation, explicit saves, history and demo/account separation. Configuration remains Payment methods + Categories; Settings remains Appearance + App & data + About.

**Date-label correction:** 21 December 2026, as supplied by the user. The earlier report label incorrectly said 7 December. Historical release entries remain unchanged. This document preserves the audit-time evidence, not the current implementation state. Subsequent authorized improvements and their verification are recorded in [feature007 convergence](specs/007-audit-improvements/convergence.md).

## 1. Executive decision

**Improve interaction reliability and readability before adding visual effects or redesigning the brand.** The application already has a coherent identity, useful semantic controls, dark mode, restrained motion and meaningful financial safeguards. The next investment should make ordinary tasks easier to understand and harder to interrupt accidentally.

The audit identifies **14 prioritized improvements: 4 P1, 8 P2 and 2 P3**. No P0 issue was established in this scope. This is an assessor-defined backlog, not a numeric score from the skill and not WCAG certification.

### Highest-value next changes

1. Prevent the transaction dropdown from intercepting the Cancel button.
2. Stop showing required-field errors merely because a user leaves an untouched empty field.
3. Protect unfinished forms from an application-update reload.
4. Increase small mobile text and selected control hit areas.
5. Make transaction choice provenance and configuration refreshes understandable.

**Important:** the recently corrected frozen-choice regression is not reported as still broken. Version 0.16.3 uses the current configuration instead of a frozen editor copy. Preserve that change and its regression tests.

## 2. Method, coverage and limits

### Skill actually used

Reviewed the user-specified [UI UX Pro Max repository](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), its skill instructions and professional checklist. The local checkout was pinned to commit **52f80ca2a9afda6bd8496ef2dfc51185c6f89034**. The existing Python search tool was inspected and run locally; no package installer or agent configuration was added to the application.

Relevant skill sources:

- [Skill and priorities](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/52f80ca2a9afda6bd8496ef2dfc51185c6f89034/.claude/skills/ui-ux-pro-max/SKILL.md)
- [Professional rules and checklist](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/52f80ca2a9afda6bd8496ef2dfc51185c6f89034/.claude/skills/ui-ux-pro-max/references/pro-rules.md)
- [Local search implementation and data](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/52f80ca2a9afda6bd8496ef2dfc51185c6f89034/src/ui-ux-pro-max)

| Local search                                  | Relevant result used                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| `personal finance dashboard --domain product` | Personal Finance Tracker; Financial Dashboard; minimalist secondary style         |
| `error summary validation --domain ux`        | Focusable Error Summary; Preserve Input After Failed Submit; Premature Validation |
| `focus not obscured --domain ux`              | Distinguish AA minimum focus visibility from enhanced AAA guidance                |
| `touch target spacing --domain ux`            | Touch Spacing; Touch Target Size; Text Reflow and Spacing                         |
| `font size readability --domain ux`           | Readable Font Size; Font Size Scale; Number Formatting                            |
| `accessible chart comparison --domain chart`  | Compare Categories/bar-chart row; direct labels and data-table alternatives       |
| `accessible forms loading --stack nextjs`     | Loading-state guidance; only the relevant loading recommendation was considered   |

Search ranking was reviewed rather than applied blindly. The product search also suggested glassmorphism/OLED and a blue-oriented palette: **do not adopt these automatically**. They are not a reason to override the approved identity. The chart query ranked radar charts first; that is not suitable for spending proportions or cash-flow timelines and was rejected. The skill's generic preference for route loading files is not a mandate to replace all local loading state.

### Evidence collected

- Inventoried **177 TS/TSX/CSS/MJS files** across app, components, lib, tests and tools; inspected key interaction, layout, theme, configuration, chart, account and PWA paths. This is not a claim of line-by-line review of every inventoried file.
- Measured **36 browser states**: 9 views × 390/1440 CSS-pixel widths × light/dark themes, using Chromium with a 900-pixel viewport height.
- Views: login, overview, Add transaction with payment dropdown open, Configuration payments, Configuration categories, Settings appearance, Settings App & data, budgets and net worth.
- Ran Axe WCAG 2 A/AA, 2.1 AA and 2.2 AA tagged rules in those states: **0 violations reported**. Incomplete/manual-check results are retained in the evidence JSON; a clean automated scan does not prove compliance.
- Found **0 page-level horizontal-overflow cases** across those 36 states and **0 captured page errors**.
- Additional probes: dropdown hit testing at 1100 × 1000; Configuration refresh/reload behavior; 667 × 375 landscape with reduced-motion preference; 320 CSS-pixel overview with text-spacing-style overrides. No page-level overflow in those additional layout probes.
- Visually reviewed the mobile light overview, desktop light transaction dropdown and mobile dark App & data captures. Screenshots were captured for all 36 states; not all were individually visually inspected.
- Re-ran the existing three-run local performance audit and original bundle limits against 0.16.3.

### What this does not establish

Account screens were inspected in source, not against a connected hosted account. This audit did not freshly run the entire account, database, WebKit or Workers acceptance suites. Earlier regression results are not represented as new audit runs. No physical iOS/Android testing, VoiceOver/TalkBack/NVDA session, actual browser zoom or OS Dynamic Type certification was performed. Reduced-motion preference detection is not proof that every animation is compliant. The browser runtime clock was not pinned; date-dependent totals were not acceptance-tested.

## 3. What is already working well

- **Consistent identity:** calm green surfaces, system typography, Lucide icons and restrained hierarchy fit a personal ledger. Keep the brand.
- **Information ownership:** the current two-section Configuration and three-section Settings split is deliberate and should remain intact.
- **Accessible foundations:** visible form labels, native theme selection, keyboard-aware comboboxes, an existing demo skip link and generally meaningful accessible names.
- **Data integrity:** active-option filtering, historical labels, optional subcategories, explicit saves, guarded destructive actions and conflict handling must survive visual improvements.
- **Honest storage messaging:** demo-local recovery is distinguished from online account data; account Settings does not pretend a browser export is an account backup.
- **Financial chart context:** cash-flow summaries, SVG descriptions and disclosure-based data tables already exist. Do not replace these with a heavier chart library merely for appearance.
- **Local performance:** the audited build meets existing caps with excellent synthetic lab results; the main concern is limited remaining bundle headroom, not a current performance-budget failure.

## 4. Prioritized improvement register

**P1:** prioritize next for core-task usability or interruption risk. **P2:** next refinement cycle. **P3:** polish after the core issues. Effort is a rough engineering estimate, not a commitment: S = up to 1 day; M = 1–3 days; L = 3–5 days, excluding full hosted/device acceptance.

| ID    | Priority | Finding                                               | Evidence class                    | Effort |
| ----- | -------- | ----------------------------------------------------- | --------------------------------- | ------ |
| UX-01 | P1       | Dropdown can intercept Cancel                         | Reproduced interaction            | M      |
| UX-02 | P1       | Empty-field validation appears too early              | Reproduced interaction            | S      |
| UX-03 | P1       | Update reload lacks a dirty-form guard                | Source-verified risk              | M      |
| UX-04 | P1       | Small mobile text weakens readability                 | Computed styles + visual review   | M      |
| UX-05 | P2       | Add a focusable validation summary                    | Source review                     | M      |
| UX-06 | P2       | Normalize remaining compact touch targets             | Measured geometry                 | S      |
| UX-07 | P2       | Explain option source and live refresh state          | Interaction/design recommendation | M      |
| UX-08 | P2       | Distinguish active lists from setup/reference lists   | Source/copy recommendation        | S      |
| UX-09 | P2       | Configuration and Settings lose position on reload    | Reproduced navigation             | M      |
| UX-10 | P2       | Consolidate styling and semantic tokens incrementally | Source inventory                  | L      |
| UX-11 | P2       | Protect thin dashboard bundle headroom                | Measured budget risk              | M      |
| UX-12 | P2       | Decouple account loading/error boundaries             | Source-verified risk              | M      |
| UX-13 | P3       | Shorten the default mobile overview                   | Visual/design recommendation      | M      |
| UX-14 | P3       | Align Wealth / Net worth terminology                  | Source/copy inconsistency         | S      |

## 5. Findings and acceptance criteria

### UX-01 — Dropdown can intercept Cancel

**Observed:** at 1100 × 1000, opening the payment-method dropdown places its Bank transfer option over the center of Cancel. Hit testing at the visible button center resolves to the option, not the button. Escape closes the dropdown, but that recovery is not obvious to everyone. This is an interaction defect; a popup overlapping content is not inherently wrong, but intercepting a destructive/navigation decision area is confusing.

**Code:** `components/ui/searchable-select.tsx:91–122,245–289`; `app/globals.css:6448–6480`. The popup is absolutely positioned and chooses above/below based on available viewport room, without considering the form action region.

**Improve:** treat the combobox as an anchored overlay with collision handling, an explicit dismissal model and reserved action clearance. Consider a carefully designed mobile sheet only if the existing keyboard/ARIA behavior and chosen/search-value separation are preserved. Do not fix this with forced clicks or blanket z-index increases.

**Accept when:** pointer/touch/keyboard selection, Escape, outside dismissal and Cancel all behave predictably at 320, 390, 768, 1100 and 1440 widths; include short screens, virtual-keyboard simulation, long names, 100 retained methods, both themes and pending update UI.

### UX-02 — Empty-field validation appears too early

**Observed:** leaving the initially focused, untouched Description field for Amount shows “Add a description (at least 2 characters).” No failed submit is required. This also explains red errors visible during dropdown exploration in the reviewed transaction screen.

**Code:** `components/transaction-editor.tsx:128–139,326–342`; `mode: "onTouched"` validates a required empty field after blur.

**Improve:** show empty-required errors on submit; validate non-empty edited fields after blur. Keep useful format feedback after a person has actually entered a value. Preserve server/conflict errors and entered data.

**Accept when:** tabbing through a new empty form does not produce red errors; submitting it does; invalid entered values get clear feedback; correction clears the relevant error without resetting other fields.

### UX-03 — App update can interrupt an unfinished form

**Source-verified risk:** the update banner warns “Finish or cancel any open form first,” but Update app is disabled only while an update is already busy. Its handler can activate the waiting service worker; the controller-change path reloads the page. No dirty-form guard is visible in that path. Actual draft loss was not induced during this audit because the main scan blocked service workers for repeatability.

**Code:** `components/pwa-provider.tsx:93–101,173–198`.

**Improve:** expose a shared dirty-form state for transaction, configuration, budget and wealth editors. Defer activation or require a clear discard confirmation while a draft is dirty. Do not persist private financial drafts to caches as a shortcut.

**Accept when:** a pending update cannot reload a dirty form without an explicit decision; clean forms can update; canceling the prompt retains the draft; offline update behavior remains honest.

### UX-04 — Important mobile text is too small

**Observed:** computed mobile body text is 15px, but several chart, table and helper-text styles remain 8–13px. Examples include an 8px cash-flow-period label and 11px chart-table text. The transaction introduction is 13px and the required-fields hint is 12px. The mobile overview visually packs a large amount of small content into one page.

**Code:** `app/globals.css:18–24,6170–6198`; `app/mobile-first.css:45–48,178–193`; `app/ledger-system.css:35–51`. Computed-state details are in the runtime evidence.

**Improve:** define a small type scale with rem-based semantic roles. Aim for approximately 16px primary mobile body/input text, 14px secondary text and restrained 12px metadata. Preserve tabular numerals and Indian number formatting. Avoid increasing every size uniformly.

**Accept when:** labels, helper copy and financial values remain readable at small widths and text enlargement, without clipping or hiding actions. Test dark mode and spacing overrides independently. A font below 16px is not, by itself, an established WCAG failure; this is a readability recommendation.

### UX-05 — Add a focusable error summary for failed submission

**Source observation:** inline transaction errors and an alert for save exceptions exist, but there is no dedicated linked summary for validation failures. React Hook Form may focus the first invalid registered field; that is useful but not the same as an overview of all errors.

**Code:** `components/transaction-editor.tsx:251–284,326–342,386–424`.

**Improve:** after failed submit, provide a concise focusable summary with links to invalid fields. Retain inline errors, accessible descriptions and the original field values. Do not announce the entire form on every keystroke.

**Accept when:** keyboard and screen-reader users can identify every error and jump to it; returning to a field does not erase the draft; focus is not hidden behind an overlay.

### UX-06 — Normalize remaining compact control hit areas

**Measured at 390px:** View category insights is 44 × 38px; one transaction details control is 33 × 44px; type buttons are about 42px tall; combobox chevrons are 40px wide. Many other controls already meet the preferred 44px mobile target. Checkbox input boxes were measured separately and may have larger associated-label hit areas; do not treat those measurements as defects without testing the labels.

**Code:** `app/globals.css:6431–6444`; `app/mobile-first.css`; transaction-list and chart action styles.

**Improve:** use a shared minimum interactive-size token and enlarge the hit area without unnecessarily enlarging the icon. Check effective labeled area, spacing and neighboring controls.

**Accept when:** primary mobile controls have a comfortable 44 × 44 CSS-pixel effective target and do not overlap. This is a product usability target: WCAG 2.2 AA uses a 24 CSS-pixel target-size rule with exceptions; native iOS points and Android dp are not interchangeable with CSS pixels.

### UX-07 — Make configured-choice provenance visible

**Recommendation prompted by the reported mismatch:** a fresh demo can legitimately show four methods, while a confirmed 21-method setup retains 23 names because Card and Bank transfer are preserved. An open upgraded draft can also discover newer configuration while retaining its original save revision. The form does not explain these states close to the choices.

**Code:** `components/dashboard.tsx:250–289,499–534`; `components/transaction-editor.tsx:386–424`; `components/ui/searchable-select.tsx:281–288`; `tests/transaction-options-live.spec.ts`.

**Improve:** offer a restrained context line such as “Expense · 23 active methods · Demo workspace,” a clear route to Configuration, and a polite notification when an open form receives changed choices. Explain why a stale upgraded draft may still require reopening before save. Do not silently rebase its captured revision or announce every option repeatedly.

**Accept when:** users can distinguish demo/account, Income/Expense, active/archived and saved/reference choices without developer tools; the existing live-choice, fresh-open and conflict tests remain green.

### UX-08 — Clearly separate active, proposed and reference-only lists

**Source observation:** setup is correctly review-and-confirm; the category catalogue is correctly selective and contains reference-only accounting classes. The distinction is explained, but spread across dense instructions and screens. The audit does not establish that this caused the user's mismatch.

**Code:** `components/configuration-panel.tsx:205–230,390–410`; `components/indian-category-catalogue.tsx:104–119`.

**Improve:** label the active saved list explicitly; make the setup action read as adding missing names to the selected transaction type; show a compact post-save count and a direct “Use in Add transaction” next step. Give catalogue entries unmistakable Active, Available to add and Reference only states.

**Accept when:** reviewing or canceling setup writes nothing; confirmed merge preserves existing/custom/archived/history labels; no bulk activation of unsupported accounting categories is introduced.

### UX-09 — Persist screen location consistently

**Reproduced:** navigating to Configuration leaves the URL at `/dashboard`; reloading returns to the overview. Budgets and net worth already use hashes. Settings/Configuration and their subsections are not equivalent addressable destinations. The account workspace also changes its section through local state.

**Code:** `components/dashboard.tsx:474–497`; `components/configuration-workspace.tsx:28–34`; `components/settings-workspace.tsx:38–43`; `components/cloud/workspace.tsx:385–432`.

**Improve:** choose one consistent route/hash model for primary and nested destinations. Preserve reload, browser Back/Forward, focus return and sensitive-form ownership. Do not expose financial data in URLs.

**Accept when:** opening Configuration → Categories or Settings → About can survive refresh and be directly linked; Back/Forward changes the visible destination correctly; draft-discard rules remain explicit.

### UX-10 — Consolidate tokens and CSS ownership incrementally

**Inventory:** 7 application CSS files total 8,488 lines; `app/globals.css` alone is 6,611 lines. The CSS inventory contains 375 hexadecimal color occurrences and 12 `!important` occurrences. These are maintenance indicators, not proof that each occurrence is wrong. The dashboard component is 2,142 lines.

**Code:** `app/layout.tsx:1–9`; `app/globals.css`; `app/mobile-first.css`; `app/ledger-system.css`; `components/configuration-workspace.css`; `components/dashboard.tsx`.

**Improve:** create a small canonical token layer for typography, spacing, radii, interaction sizes, focus and semantic colors. Refactor one screen at a time behind screenshot and interaction checks. Preserve necessary semantic theme overrides; do not delete working focus styles because a static search finds `outline: none`.

**Accept when:** new components consume shared tokens, light/dark interaction states remain consistent, and no broad stylesheet rewrite is merged without phone/desktop and overlay regressions.

### UX-11 — Protect limited dashboard bundle headroom

**Measured on 0.16.3:** dashboard JS gzip is 285,408 / 286,720 bytes, leaving **1,312 bytes**. Shared CSS is 23,640 / 24,576 bytes, leaving **936 bytes**. Login JS is 234,733 / 245,760 bytes. All existing caps pass. Local lab median LCP is 947.0906ms, TBT 55.5ms, CLS 0 and performance 100; these are synthetic local results, not field Core Web Vitals.

**Code:** `components/dashboard.tsx`; existing dynamic imports; `tools/check-performance.mjs`; `tools/lighthouse-audit.mjs`.

**Improve:** retain lazy boundaries, measure before adding UI libraries, and move infrequently used tools out of the initial dashboard path. Keep the original budgets rather than raising them to accommodate cosmetic work.

**Accept when:** every improvement stays within the existing caps, does not introduce layout shifts and has before/after measurements from the same environment.

### UX-12 — Decouple account read states where safe

**Source-verified risk:** one `Promise.all` groups listing, summary and configuration reads, with shared loading/error handling. A failed summary or listing request can prevent publishing otherwise successful option reads. No live-backend outage was reproduced in this audit. Existing Settings availability outside finance readiness is a useful pattern to preserve.

**Code:** `components/cloud/workspace.tsx:128–177`; `components/cloud/request.ts`.

**Improve:** distinguish configuration readiness, listing readiness and summary failure. Allow unaffected read-only areas to remain useful, but do not enable financial writes on unvalidated or stale configuration and do not substitute demo defaults for account data. Use progressive local loading where appropriate; route-level `loading.tsx` alone does not solve coupled request states.

**Accept when:** isolated HTTP error/slow/offline cases explain what failed and provide a safe retry; validated configuration boundaries and all account isolation/conflict tests remain intact.

### UX-13 — Reduce the default mobile overview's cognitive load

**Visual observation:** the overview stacks balance, income/expense, savings, two chart sections and recent transactions into a long page. Transaction rows also expose repeated metadata and action icons. The narrow layout is functional and did not overflow, but routine entry and scanning could require less reading.

**Code:** `components/dashboard.tsx:1033–1195,1270–1540`; mobile transaction-list styles.

**Improve:** prioritize balance, quick entry and a compact recent-activity summary; progressively disclose chart detail or let users choose a small number of overview cards. Preserve all chart data tables and accessible values. Treat this as a usability hypothesis to test, not a proven navigation failure.

**Accept when:** a first-time user can add an expense and find a recent entry without understanding every dashboard widget; expert users can still reach full insights and data tables.

### UX-14 — Align Net worth / Wealth terminology

**Source observation:** demo navigation uses Net worth; the account tab uses Wealth. The underlying manual asset/liability feature is closely related, so switching workspaces introduces unnecessary vocabulary changes.

**Code:** `components/dashboard.tsx:633–636`; `components/cloud/workspace.tsx:416–423`.

**Improve:** select one user-facing primary term, preferably the existing Net worth, and use it consistently in navigation, headings, empty states and help. Internal code identifiers need not be renamed in a cosmetic patch.

**Accept when:** the same capability has the same visible name in demo/account, while online/local storage differences remain explicit.

## 6. Suggested implementation sequence

These are proposed work packets, not authorization to implement or new phase-progress claims.

### Packet A — Reliable entry and interruption handling

Address UX-01, UX-02, UX-03 and UX-05. Start with reproducible dropdown and validation behaviors; introduce a reusable dirty-form/update contract. Test native keyboard navigation, conflict retention and browser history before styling changes.

### Packet B — Legibility and configuration clarity

Address UX-04, UX-06, UX-07 and UX-08. Standardize text roles and hit areas; add concise provenance/refresh messaging without turning the transaction form into a settings screen. Keep reviewed setup and selective category activation.

### Packet C — Consistency and maintainability

Address UX-09 through UX-14 in scoped slices. Do not combine deep-link rewrites, account request-state refactoring and CSS consolidation into one unreviewable change. Enforce bundle limits throughout.

### Release acceptance checklist for any approved implementation

- Real Configuration saves feed Add transaction both before opening and while already open in another tab; exercise legacy and upgraded demo storage.
- Income/Expense remain independent; archived/historical labels and optional-child behavior remain correct.
- Invalid data and stale revisions never trigger fallback writes, silent merges or overwritten history.
- Open drafts survive validation, slow requests, conflicts, theme changes and list refreshes; update/discard decisions are explicit.
- 320/390/768/1100/1440 widths, portrait/landscape, light/dark, keyboard-only, touch, short viewport, pending update and long-label states are checked.
- Actual browser zoom, screen-reader and physical-device checks supplement automated scans; record unrun environments honestly.
- Original JS/CSS and lab-performance budgets stay unchanged; no heavier chart library or new dependency without measured need.
- No hosted deployment, data reset, SQL change, account backup claim or source push is implied by a local UI release.

## 7. Evidence and publication

**Canonical report:** `docs/UI-UX-PRO-MAX-AUDIT.md`. A printable PDF is provided under the ignored local report directory. Main phase status remains solely in the implementation tracker; P8 is still Blocked, 7 of 8 delivery phases at their previously documented scope.

Local evidence, intentionally excluded from source archives:

- `reports/ux-pro-max/runtime.json` — 36 state measurements, Axe violations/incomplete results and screenshot paths.
- `reports/ux-pro-max/interactions.json` — verified dropdown hit test, refresh navigation and text-spacing probe.
- `reports/ux-pro-max/inventory.json` — reproducible file/CSS inventory counts.
- `reports/ux-pro-max/performance.json` — audit-time performance-budget measurements.
- `screenshots/ux-pro-max/` — captured state images, including the confirmed Cancel overlap.
- `.cache/ux-audit/` — local search results, reviewed search commands and audit execution logs; the upstream checkout is isolated outside the project at `/home/user/.cache/ux-audit/skill`. Cache is ephemeral, not a permanent evidence guarantee.

The initial aggregate popup-center metric was discarded because an offscreen center could yield a false positive. The finding uses the separate in-viewport hit test in `interactions.json`, where the Cancel center actually resolves to Bank transfer. This correction does not affect the Axe, overflow or text-size results.

**Publication boundary:** the audit/report request receives one documentation-only patch version under the repository's standing release rule. No recommended UI fix is claimed as implemented by that version bump.
