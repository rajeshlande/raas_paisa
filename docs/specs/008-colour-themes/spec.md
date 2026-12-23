# Feature 008 — selectable coordinated colour themes

## Authorization and scope

User approved selectable **Green, Blue, Purple and Amber**, with coordinated backgrounds, cards, borders and charts rather than accent-only changes. Apply to the existing app; the separately discarded prototype is not restored. Keep Green as the default and preserve independent Light/Dark/System appearance.

## User stories and acceptance

1. In demo and account Settings → Appearance, choose a named palette with native keyboard-operable radios, visible selected state and a non-colour check indicator. Retain current appearance controls and screen ownership.
2. Theme choice is an allowlisted, device-local preference, independent of light/dark mode and financial data. It survives reload, navigation and cached-demo offline use, and synchronizes across tabs. Invalid/missing storage resolves to Green. Storage denial must not crash or claim a successful save.
3. Each palette coordinates semantic background/surface/tint/border/text/action/focus/chart tokens in light and dark. Apply saved tokens before first paint, including after a system-mode change; update browser chrome colour. Do not store private data or change application state in the bootstrap script.
4. Keep warning/danger states, financial labels/signs, exact amounts/history, drafts, active choices, data revisions and account/demo isolation. No domain/API/storage-format/SQL migration, data reset, new dependency, push, deployment or archive generation.

## Verification

Test the palette/mode matrix on phone and desktop, selected-state semantics, keyboard interaction, storage rejection/corruption/clear events, cross-tab synchronization, account-boundary consistency and cached-demo offline reload. Check no flash at the bootstrap boundary, legible contrast and no overflow. Preserve original JS/CSS/performance caps. Run relevant configuration/PWA/account regressions and controlled release verification; do not equate local fixtures or Axe with hosted or manual-device acceptance. P8 remains owned by the main tracker.

## Subsequent owner decision — release held

When presented with the existing future-labelled release history and its date-order safeguards, the owner selected **Leave release pending** rather than reuse 21 December 2026 as a label. Implement/test this feature, preserve all historical entries, keep package/lock/history at **0.17.3**, and retain accurate Unreleased notes. A compatible minor release (proposed 0.18.0), final release verifier and release-date review remain deferred. This explicit decision supersedes the original release-on-completion step for this request; do not relax release safeguards or mark the feature shipped.

## Subsequent release authorization

The owner later requested release and selected21December2026 as the explicit history label. This supersedes the earlier release hold, not the financial/remote-operation boundaries. One controlled compatible minor bump preparesv0.18.0 with no historical-date rewrites; see the main tracker for final verification and remaining follow-ups.
