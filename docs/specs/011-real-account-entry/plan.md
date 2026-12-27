# Implementation and test plan

Use the repository's GitHub Spec Kit workflow; feature011 generated with create-new-feature.sh and moved into the indexed docs tree. No replacement Git repository/branch was created.

1. Add failing dependency-free entry/PWA assertions before production edits.
2. Server-redirect public and legacy routes; leave FinanceApp/auth-screen/domain storage code intact.
3. Remove account-entry demo links; preserve real auth API, configuration gate and account verification.
4. Update manifest, offline page and shared install copy; exclude navigation redirects from PWA precache so private HTML cannot be cached through aliases. Keep user-approved updates and earlier immutable asset support.
5. Preserve prior demo regression suites in a loopback-only test app generated under ignored .cache from copied sources and explicit legacy route/PWA fixtures. No runtime environment toggle, public test route or fixture import in production.
6. Test production redirects/setup/storage preservation, real-auth HTTP doubles, retained component regressions, Worker private caching and tooling/build checks. Production and fixture scopes must be identified separately; no fixture test counts as hosted certification.
7. Use one controlled patch release after date-label conflict is resolved. Update the sole status authority, docs/IMPLEMENTATION-TRACKER.md; no hosted operations are authorized by this request.

Performance tooling now measures the unconfigured account-entry aliases at unchanged original numerical caps. It must explicitly label that narrower scope, not claim authenticated dashboard performance. The historical incomplete-sample checker weakness is outside this request; independently reject non-finite/incomplete Lighthouse samples.
