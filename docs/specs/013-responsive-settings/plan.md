# Plan

1. Inspect actual shared Settings/Appearance, account wrapper, PWA/About components, ownership/hashes and existing tests.
2. Add focused real-account HTTP/browser responsive/accessibility/boundary regression tests before the new layout.
3. Scope visual rules to a dedicated Settings stylesheet so Configuration and other panels remain unchanged. Use semantic native controls and CSS miniatures, not external assets. Keep the shared providers and handlers unchanged.
4. Add account-specific installation copy via an optional prop; preserve demo install handling and all recovery/reset guards. No new finance requests or persistence keys.
5. Build and run tests sequentially on Node26.14.0, inspect phone/desktop screenshots, verify original payload/performance limits and record limitations honestly.
6. Update indexed docs/tracker/tasks, then one controlled patch release and final metadata/build/smoke checks. Resolve release-history label explicitly without rewriting older history. No remote operation.

Only docs/IMPLEMENTATION-TRACKER.md owns progress. P8 hosted/security/recovery/device gates remain unchanged.
