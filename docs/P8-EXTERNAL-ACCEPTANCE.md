# External acceptance worksheet — owner-led, not executed

Prepared during the **0.17.2 local remediation**. This is a runnable test plan and blank evidence worksheet, **not completed hosted/device evidence**. The [implementation tracker](IMPLEMENTATION-TRACKER.md) is the only roadmap-status source. [Local remediation and evidence](P8-READINESS-REVIEW.md) does not close these gates.

## 1. Authorization checkpoint — complete before any external operation

The current authorization covers **local fixes only**. Do not deploy, connect a hosted project, run hosted SQL, create test users, send Auth emails, take/restore backups or change platform settings until the owner approves the exact operations and targets.

Record privately, outside Git:

- [ ] Owner/operator and approval date: **not supplied**.
- [ ] Source commit and app version: **not supplied**. No remote commit was created by local versioning.
- [ ] Intended staging Worker and HTTPS origin: **not supplied/verified**. Repository configuration names `raas-paisa-staging`, but that does not prove the hosted resource exists or is approved.
- [ ] Disposable staging Supabase project and isolation from production: **not supplied/verified**.
- [ ] Exact allowed actions, disposable users, synthetic data, test window and resource/cost limits: **not supplied**.
- [ ] Database backup/adoption/schema review and approved rollback/recovery procedure before any schema operation: **not supplied**.
- [ ] SMTP/mailbox testing permission and redaction/retention rules: **not supplied**.
- [ ] Physical device/browser/assistive-technology matrix agreed with the owner: **not supplied**.

Never paste deployment tokens, database passwords, session cookies, Auth links, full dumps or service-role keys into chat, reports or commits. Use provider secret controls. Follow [DEPLOYMENT.md](DEPLOYMENT.md) and the [canonical schema instructions](../supabase/README.md); this worksheet is not migration authorization.

## 2. Hosted Auth and intended-runtime checks — all not run

Use two disposable, separately owned accounts and synthetic ledger data. Capture source/runtime versions and redacted request outcomes. Do not test against unrelated accounts or production financial records.

| ID  | Procedure and expected result                                                                                                                                                                                                                                                                                                  | Evidence to retain privately                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| H01 | Review exact HTTPS origin, allowed Auth callback/recovery URLs, confirmation requirements and public-key-only runtime settings. Missing/invalid configuration must fail closed, never use demo identity/storage.                                                                                                               | Redacted configuration review, origin/route checklist, operator sign-off.                                                     |
| H02 | Sign up and follow the latest real confirmation link in the initiating browser. Confirm code exchange, trusted callback destination and confirmed account access. Anonymous/unconfirmed users must not gain ledger access.                                                                                                     | Redacted email-delivery result, HTTP status/redirect chain and account outcome; no link codes.                                |
| H03 | Request a real password-recovery email, follow its PKCE link in the initiating browser, reset and sign in again. Confirm invalid/expired/reused links fail safely; no arbitrary external redirect.                                                                                                                             | Delivery/timing/status outcomes, renewed sign-in result, no passwords or callback query strings.                              |
| H04 | Exercise actual session expiry/refresh and provider revocation using supported provider controls. Confirm SSR sees refreshed identity and returns every updated/cleared cookie, including chunked sessions. Check Secure over HTTPS, HttpOnly, SameSite=Lax and Path=/; never expose session values to client scripts or logs. | Redacted cookie attribute/name/count comparison and SSR/redirect outcomes. Synthetic local refresh tests do not replace this. |
| H05 | Test logout and revoked/expired-session access to account HTML/RSC and finance APIs. Confirm provider behavior, private/no-store/CDN headers and no unauthorized data.                                                                                                                                                         | Request paths/statuses/cache headers and revocation outcome, without tokens.                                                  |
| H06 | Exercise transaction/configuration/budget/wealth reads and guarded writes with the actual Worker adapter. Verify exact paise, labels/history, CAS conflicts, independent owner totals and no demo fallback/offline queue.                                                                                                      | Redacted module reconciliation and conflict/draft results for both owners.                                                    |
| H07 | Review actual Auth/provider rate limits and edge abuse controls; test agreed bounded scenarios within provider rules and the approved test budget. Verify failed requests do not disclose private information or queue writes.                                                                                                 | Agreed limits, measured statuses and remediation/retest record. Do not infer a distributed limiter from local code.           |
| H08 | Confirm account HTML/RSC/API/redirects cannot be served from public caches. Check deployed PWA exclusions and draft-safe update behavior on the approved staging release.                                                                                                                                                      | Redacted cache probes, worker/app versions and account/demo separation results.                                               |

## 3. Intended-environment security/advisors — all not run

- [ ] **S01:** Rerun production and full dependency audits on the approved lockfile/commit. Local 0.17.2 resolves the known Terser advisory; advisories are time-sensitive and a clean audit is not complete security approval.
- [ ] **S02:** Review actual grants, RLS, owner isolation, RPC exposure/search paths and anonymous access with provider security/performance advisors. Review findings individually; do not waive them because embedded tests passed.
- [ ] **S03:** Review repository branch/environment protections, least-privilege deployment credentials, redacted monitoring, callback-query logging, allowed origins and public/source-map exposure in the deployed artifact.
- [ ] **S04:** Name a reviewer and owner for every finding; record severity, remediation or explicitly justified disposition, retest and residual risk. An assistant must not invent an approval or mark an external acceptance gate complete. The custom deployment approval flags were retired in v0.19.10; removing them does not satisfy these evidence requirements.

Evidence: review date/versions, redacted advisor/dependency results, access-control outcomes, finding disposition and reviewer sign-off. No private keys, source dumps or real financial records in committed documentation.

## 4. Backup/restore drill — not run

Only on an explicitly approved isolated target with a reviewed backup/adoption plan. Never reset or overwrite production to demonstrate recovery.

1. **R01:** Agree backup scope, retention/encryption, operator, restore target, RPO/RTO and expected data-loss window. Choose provider-supported backup/restore mechanisms and document exclusions (including Auth/settings/storage where applicable).
2. **R02:** Seed representative synthetic owners and all modules. Privately record schema ledger/checksums, ownership, counts, exact integer-paise totals, labels, budget allocations, wealth observations/revisions/archive/closure history and app/data formats.
3. **R03:** Take the approved backup and restore into the approved isolated target. Record start/finish, errors and actual recovery time; do not edit immutable migration payloads or run archived SQL.
4. **R04:** Reconcile the restored schema ledger and all recorded module/history/ownership values. Exercise sign-in/owner separation using the approved Auth-restoration approach, bounded reads and safe explicit writes/conflicts.
5. **R05:** Record any mismatch, limitations, retention/deletion of sensitive material and reviewer approval. Repeat after remediation. A SQL installer rollback or prior same-cluster logical restore is insufficient evidence of intended-environment recovery.

Evidence ID, operator, target approval, backup identifier, measured times, reconciliation result and review: **not supplied**.

## 5. Physical-device and manual-accessibility matrix — not run

Agree actual supported versions with the owner. Suggested minimum coverage is a physical Android/Chrome device, physical iPhone/Safari, and desktop browser with keyboard plus the chosen screen reader (for example VoiceOver or NVDA). These are proposed targets, not a claim that devices are available or tested.

For each actual device/browser/OS/assistive-technology combination, record:

- [ ] **D01 Installation:** real install/Add to Home Screen, standalone relaunch, safe-area/orientation and expected offline versus online-account behavior.
- [ ] **D02 Entry:** native keyboard open, short viewport, searchable options, readable labels, reachable Save/Cancel, no dropdown interception and no accidental write.
- [ ] **D03 Validation/focus:** untouched empty fields stay quiet, failed submit announces/focuses the linked summary, links reach associated fields and inputs remain after failures/conflicts.
- [ ] **D04 Navigation/zoom:** primary/nested deep links, reload/Back/Forward, visible keyboard focus, 200%/400% actual browser zoom and text resizing. Confirm no lost controls/data or page-level horizontal overflow; intentionally scrollable tables remain usable.
- [ ] **D05 Screen reader:** correct landmarks/names/state, combobox search/selection, dialogs/focus return, validation summary/error relationships, live choice updates, amounts and chart/table alternatives. Test with the actual selected assistive technology, not Axe alone.
- [ ] **D06 Themes/touch:** light/dark/system, contrast/forced-colors where supported, reduced motion, compact Overview disclosure, practical touch targets and long labels.
- [ ] **D07 Offline:** loaded demo create/edit/reload persists without network; account writes fail clearly, retain an open draft and do not queue/retry or write into demo storage.
- [ ] **D08 Update with draft:** an approved staging update must not activate/reload over an edited transaction/configuration/budget/wealth form. Test successful save/cancel release and failure retention. Unrelated browser/tab closes are not draft recovery.

Evidence per case: device/OS/browser/AT versions, source/app/worker versions, date/operator, steps, expected/actual, pass/fail/not-run, sanitized screenshots or notes, finding/retest ID. All entries currently remain **not run**. Do not infer physical-device acceptance from local Chromium/WebKit viewports.

## 6. Final owner review

After the approved external work, reconcile evidence against H01–H08, S01–S04, R01–R05 and D01–D08. Resolve/retest failures and missing results before asking the owner to approve production readiness. Record actual approvals in the main tracker; no automatic phase completion, deployment or approval flag follows from completing this worksheet locally.
