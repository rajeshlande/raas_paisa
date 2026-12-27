# Plan

Use GitHub Spec Kit scope → failing policy/database checks → account contracts/API → additive SQL → account UI → database/HTTP/UI regression → one controlled minor release. Feature012 is separately authorized maintenance and does not complete or bypass the existing P8 hosted/security/device acceptance gates. docs/IMPLEMENTATION-TRACKER.md remains the only status authority.

Schema uses RLS owner-only SELECT and no client table-DML grants. One narrowly constrained SECURITY DEFINER write RPC uses empty search_path, auth.uid ownership on every lookup/write, exact payload allowlists, row locks, integer paise and revision CAS. Read RPCs use SECURITY INVOKER. Review and test function grants, cross-owner calls, direct-table DML rejection, stale writes, duplicate operation IDs, overpayment and void history. No service-role client or caller-supplied owner.

UI is lazy-loaded in account workspace, with a compact account-tools navigation entry so the existing phone bottom navigation is not crowded. Requests are online only and never persisted/queued; new loan/repayment UUID generated once per draft. Conflict reload is explicit and updates expected revision without clearing entered values. Failed/uncertain writes require checking saved state before another attempt.

Evidence distinguishes PGlite PostgreSQL/RLS verification, HTTP gateway double tests, and unavailable hosted/real-stack/device certification. Keep SQL as the single source, preserve old step bytes and record schema upgrade instructions. Do not deploy/apply SQL/push automatically.
