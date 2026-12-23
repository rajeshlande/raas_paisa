# Feature 008 implementation plan

## Spec Kit and constitution

Actual create-feature, setup-plan and setup-tasks scripts scaffolded this feature, relocated under docs/specs to satisfy project layout. The user explicitly extends the default green identity with optional palettes; retain green defaults, native semantics, 44px controls, finance correctness and honest local-only verification.

## Architecture

- A typed allowlisted palette module owns coordinated light/dark semantic token rows and the small pre-paint bootstrap. Use compact shared data rather than duplicating large static CSS palettes or adding a dependency.
- Extend the existing theme provider without replacing next-themes or changing its saved Light/Dark/System key. Use a separate colour-preference key, storage-event synchronization, memory fallback and explicit save-error messaging. Root data-colour and CSS variables have one application path. No financial values enter preferences or events.
- Settings retains existing mode controls for compatibility and adds a separate named colour palette radio group. Same provider applies to public, demo and account routes.
- Replace touched hardcoded accent marks with semantic tokens, preserving status/validation colours and labelled chart distinctions. Keep layout unchanged and the unchanged original payload caps.

## Test/release order

1. Add palette/storage/bootstrap/browser regressions.
2. Implement tokens/provider/settings and incremental accent migration.
3. Build and inspect 320/390/1440 in palette × light/dark combinations; fix genuine contrast or interaction issues without relaxing checks.
4. Run focused appearance, configuration, PWA, account, tool and performance gates serially on Node 22.24.0. Update docs/tracker and convergence with actual limits.
5. Originally planned: one compatible feature minor release. **Owner subsequently selected Leave release pending**: preserve 0.17.3 and historical dates; do not bump or relax safeguards. Validate metadata/build and restart the unreleased local preview; defer final release verification until date review. Existing v0.17.3 bundle is historical and must not be silently replaced. No remote/hosted operation or new archive.

## Release-stage authorization

The owner subsequently lifted the earlier release hold and approved21December2026 as a history label. The single compatible minor release isv0.18.0. Final validation and limitations are retained in convergence and the authoritative main tracker; older held-state steps above describe the original implementation sequence, not a continuing release block. No remote operation was authorized.
