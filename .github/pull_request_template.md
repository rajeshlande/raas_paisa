## Scope

- What changed, and why?
- Demo/account boundary or data/API compatibility impact?

## Verification

- [ ] Release notes recorded, controlled version bump applied, `release:verify` passes
- [ ] Relevant tests/builds run with results and environment stated
- [ ] No credentials, raw financial data, local env files or backup dumps included
- [ ] Canonical SQL only; applied payloads untouched (or no SQL change)
- [ ] Account responses stay private/no-store and outside the PWA cache

## Release gates

List unresolved hosted Auth/runtime, security/advisor, recovery and manual device/accessibility checks. A green CI build is not production certification. No hosted migration/deployment is implied by merging.
