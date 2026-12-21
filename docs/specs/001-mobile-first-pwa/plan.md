# Implementation plan: mobile-first PWA

2026-12-07 · [Specification](spec.md) · [Audit and research](research.md)

## Technical context

Existing Next16/React19/TypeScript/TanStack/Radix/Lucide; Node22. No new runtime dependency. Existing local finance models, Supabase API/Auth and canonical SQL unchanged. Existing OpenNext/Workers config unchanged. Tooling: actual Specify CLI scaffold (generic integration, Bash scripts), feature templates and prerequisite checks; artifacts relocated to docs/specs using supported SPECIFY_FEATURE_DIRECTORY override. Artifact work performed by this agent with the generated workflow, not a fictional terminal execution of slash commands.

## Constitution gate / analysis

No conflict: user authorizes mobile UI implementation, not bypass of hosted/security/device gates. 44px touch overrides compact desktop recommendations from Unslop on phones. Existing brand retained in light-polish mode. Manual destructive confirmations take precedence over attachment suggestions for generic optimistic updates/swipe dismissal. Existing release tool remains authoritative (private app: Changesets not needed). Form errors and private no-store behaviour are untouched. Source archive remains external; reports/images remain ignored.

## Dependency-ordered implementation

1. Audit/render baseline; approve five-line direction and establish spec/checklist.
2. Add scoped mobile-first CSS with phone defaults and min-width desktop restoration: system text, rhythm, balance hierarchy, 44px selectors/targets, safe areas, readable cards, full-page entry and reachable submit. Preserve semantic data and charts.
3. Improve install/update state and contextual demo/account messaging; expose install help at entry points. Preserve service-worker allowlist and explicit activation (no auto reload).
4. Use existing account nav as persistent bottom tabs on phones with icons, retaining desktop controls and avoiding duplicate accessible nav/buttons.
5. Add mobile regression tests (phone sizes/light-dark/short height/install lifecycle/account privacy), targeted WebKit configuration and a physical-device checklist. Existing PWA and HTTP fixtures continue as safety gates.
6. Run full local regression where feasible, production/Worker build, dry run, smoke, payload/performance, docs/release/tool tests; record failures/fixes, not just command exit status. Iterate against the spec, publish honest convergence status and open manual gates.

## Test strategy

New mobile-first browser checks plus all existing default cases (PGlite run sequential as configured), HTTP fixture wrapper, release/deployment/docs tool fixtures, typecheck/schema; local OpenNext build/dry-run and six unconfigured workerd smoke checks. Separate WebKit run if browser dependencies available, with documented limitations. Never run hosted Auth, real financial mutations or external deployment. Budget fixtures must not be weakened to fit UI changes.
