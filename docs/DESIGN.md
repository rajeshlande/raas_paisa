# raas paisa — interface system

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

## Intent

An operating workspace, not a promotional landing page. Quiet, light, trustworthy. Preserve the sage/forest direction; improve readability and task flow rather than adding ornamental gradients, new type downloads or decorative widgets.

## Foundations

- Background `#f8faf8`, white cards; forest action `#176b52`; strong text `#233b30`; muted text token `#53634e` on light surfaces. Light text remains explicit on dark balance cards.
- System/Arial sans stack: zero external font bytes. Tabular numbers for money, no new photography or icon fonts. Lucide icons are decorative next to text or have a named control.
- Existing compact desktop hierarchy retained; supporting labels use stronger contrast, form fields >=16px on phones, controls >=44px on mobile where practical.
- Reusable Button, Radix Dialog, feedback Skeleton/EmptyState, notifications helper. Outline focus rings also survive forced-colors mode.

## Interaction patterns

- Cmd/Ctrl+K or visible search action: local navigation/actions launcher with fuzzy matching, recent commands, arrows/Enter/Escape and focus return. No remote search.
- App navigation marks current section; skip link bypasses navigation. Mobile off-canvas navigation is a true focus-trapped Radix modal; desktop sidebar remains non-modal and can collapse to a 72px icon rail. Its local display preference never changes phone navigation. Collapsed controls retain accessible names and native title hints. Existing Radix primitives retained as the tested focus/dismissal implementation instead of adding a second custom/native dialog system.
- Transactions: bounded pages of 25; search/category/type are AND filters, applied chips always visible. CSV exports all matches, not just this page. Five entries on overview; the heading identifies the recent-date view or the chosen sorted view.
- Empty month: add-entry CTA. Empty filtered result: clear-filters CTA. Broken storage: nondestructive retry and explicit reset only. Delayed skeletons distinguish loading from empty.
- Transaction validation leaves untouched empty fields quiet until submit, while entered invalid values validate on blur. Failed submits focus a linked error summary; its links focus the associated inputs. Auth and other existing form-specific validation remain unchanged. Explicit saving and retained inputs after failure remain required.
- Toasts: desktop bottom-right; phone top-center below header; up to three visible, success five seconds, errors persist. Never cover bottom tabs.
- Reduced-motion disables animation and smooth scrolling; no content is removed.

## Future design constraints

Do not add dark mode, onboarding questionnaires, referral rewards, cookie walls, fake notifications or bulk financial deletion merely to satisfy a generic checklist. See STANDARDS-REVIEW.md for scope-specific exceptions and release gates.

## UI-only composition follow-up

- `WorkspaceSidebar.Provider / Shell / Desktop / Toggle` own the shared display state and actions, independent from finance state. Keep existing tokens and the Radix mobile drawer; do not describe this as installing shadcn's Sidebar component.
- `TransactionList.Provider / SortControl / Desktop / Mobile / Pagination` share an explicit `{ state, actions, meta }` interface and TanStack Table 8.21.3 row model. Filtering precedes sorting; sorting precedes paging. All matching sorted entries remain available to CSV. Stable transaction keys preserve row identity.
- Numeric amount order means magnitude in integer paise, not signed balance impact; the interface states that distinction. Text uses an Indian-English numeric collator. One active header exposes `aria-sort`; buttons keep focus. A native select provides the same state on phones. No reorder animation or CSS-only visual ordering.
- Row actions use native auto popovers with real buttons, browser light dismissal and Escape. They deliberately are **not** ARIA menus requiring custom arrow-key behavior. Details, editing and confirmation remain Radix dialogs. Explicit return-focus references preserve the initiating row through the detail-to-editor/confirmation handoff; deletion falls back to the workspace heading when the row is gone.
- Details use a semantic description list, signed INR amount and plain browser-local storage notice. No account, encryption, sync or backup implication. Editable money is never optimistically committed before validation and storage succeed.
- Cash-flow and spending disclosures expose complete semantic data tables, including smaller expense categories. Data remains available with reduced motion and without hover.
- Small press feedback uses CSS; reduced-motion removes translation. High-contrast and reduced-transparency preferences suppress frosted chrome. No font, chart, theme or animation runtime added for visual novelty.

## Separate account context

The optional online account area has its own server-validated identity and online-only data client. It reuses transaction lists, forms, details and configuration presentation with explicit storage copy and usage providers, not a boolean-heavy fake/real switch. The standalone `transaction-editor.tsx` is shared; demo behavior and storage keys are preserved. Never render demo entries as a fallback when account authorization, configuration or network requests fail. Cloud opening balance is zero, not the illustrative demo balance. Account data is not eligible for the public PWA shell cache.

## Incremental CSS ownership (feature007)

- `app/design-tokens.css` owns shared type roles, spacing, action-hit size and input-radius foundations. Semantic theme/color values stay in `app/globals.css`; do not introduce a competing palette.
- `app/globals.css` retains base controls and existing desktop/responsive rules. `app/mobile-first.css` owns phone composition and mobile input/touch foundations. `app/ledger-system.css` owns ledger/chart presentation and the targeted audit readability/validation/disclosure refinements. Feature-local Configuration, budget and wealth styles remain beside their components.
- This release migrates touched input radii, action sizes, form labels, summary links and chart roles incrementally. It does not consolidate all legacy overrides or establish a universal minimum text size. Future edits should use the shared roles rather than adding smaller one-off phone values.
- Feature009 (v0.18.0) supersedes the earlier Overview chart disclosure: Overview is the quick summary/recent-entry screen; Insights exclusively owns always-visible cash-flow/category charts and detailed spending analysis, without repeating the summary-card grid. Complete chart data tables remain expandable. Allowlisted hash paths carry UI identifiers, never financial input. Account Net worth is the same manual capability as the demo; API/internal `wealth` names remain unchanged.
- PWA update safety marks only financial write forms, transiently in the DOM. Read-only date/report filters are not protected financial drafts. An edited write form defers activation/reload until Save/Cancel removes it; failed saves retain protection. This does not persist or recover drafts after unrelated browser closes.
