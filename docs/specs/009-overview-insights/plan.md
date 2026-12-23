# Feature009 Spec Kit plan

Actual create-feature/setup-plan/setup-tasks scripts were run via bash; scaffold moved under docs/specs, consistent with AGENTS and the constitution. Scope is a compatible UI deduplication, not a new roadmap phase or financial contract.

1. Add ownership and navigation regressions and reproduce duplicate panels on the current production build.
2. In components/dashboard.tsx render stats on existing non-Insights finance screens, and charts exclusively on Insights. Replace the Overview chart disclosure with an always-visible labelled Insights analysis section; remove obsolete disclosure state/styles and the category-card self-navigation. Preserve Transactions behavior.
3. Update existing chart tests to navigate to Insights rather than assuming charts live on Overview; keep all numerical/chart/keyboard assertions. Keep mobile Overview touch assertions on Overview, and separately verify chart controls in Insights.
4. Run focused Chromium/WebKit, theme/configuration/PWA/chart regressions, type/build/schema/docs/release-metadata/format and original performance budgets. Account screens are not changed; no new hosted acceptance claim.
5. Record exact results and limits in convergence and the main tracker, keep Unreleased notes and the owner's existing release hold, restart the local production preview. Do not claim final release verification passes while pending notes remain.

## Release-stage authorization

The owner subsequently lifted the earlier release hold and approved21December2026 as a history label. The single compatible minor release isv0.18.0. Final validation and limitations are retained in convergence and the authoritative main tracker; older held-state steps above describe the original implementation sequence, not a continuing release block. No remote operation was authorized.
