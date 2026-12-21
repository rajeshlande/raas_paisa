# Generated reports, screenshots and evidence storage

> Paths in inline code and shell commands are relative to the project root unless stated otherwise.

`reports/` contains generated test results, screenshots, performance samples and historical verification logs; `screenshots/` holds additional generated UI images. Neither directory is **required to run or deploy raas paisa**. Both are ignored by Git and excluded from the GitHub-ready source ZIP. This is packaging maintenance, not deletion of acceptance evidence or completion of a release gate.

## Historical evidence

The original workspace reports remain intact. A separate `raas-paisa-reports-v0.12.4.zip` accompanies the smaller source handoff. Keep that archive privately outside the repository and browser, with an appropriate retention/backup policy. It is a snapshot of existing verification artifacts, **not** a financial-data/database backup or an automatic restore workflow. Archive existence alone is not security/production certification.

Paths such as `reports/p8-local-stack/verification.json` and `screenshots/about-light-390.png` in phase documents are **local/archive paths**, not links to committed repository files. Historical recorded counts/versions/results are preserved. To inspect them, use the separately retained reports archive or the original workspace; do not describe a newly regenerated run as the original historical result. `docs/IMPLEMENTATION-TRACKER.md` remains the only phase-status source. Excluding reports does not close any P8 blocker.

For a local reconstruction of the evidence folder, extract the separate archive into the project root; its entries start with `reports/`. Inspect/trust an archive before extraction and avoid overwriting newer local evidence accidentally. Git will continue to ignore that folder. The source package intentionally contains no relative Markdown links into missing `reports/` files.

## Fresh reports from CI

The quality workflow still uploads:

| Artifact              | Contents                                                                                               | Retention |
| --------------------- | ------------------------------------------------------------------------------------------------------ | --------- |
| `quality-reports`     | Generated `reports/`, `screenshots/` and `test-results/` from Chromium/default/HTTP/performance checks | 14 days   |
| `worker-smoke-report` | `reports/cloudflare-smoke.json` from the local unconfigured Worker smoke job                           | 14 days   |

Find them under the relevant GitHub Actions run → **Artifacts** after the owner creates/pushes the repository and CI actually runs. Upload steps use `if: always()`; missing outputs produce a warning rather than inventing evidence. Artifacts can be partial on failure, expire, and depend on repository plan/access/storage policies. Download and privately preserve evidence needed beyond their retention window. A configured upload step is not proof of a remote CI run, nor a durable backup guarantee.

No hosted Actions run or new provider connection was performed by this packaging change. Do not attach credentials, cookies, raw database dumps or real financial data to CI artifacts. Review logs/screenshots before sharing them.

## Regenerate locally

Tools/tests create their report/screenshot outputs when needed; a clean checkout does not need pre-existing evidence folders.

```sh
npm ci
npm run build
# Start the unconfigured production app separately on port 3000, then:
npm run test:e2e
npm run test:backend:http
npm run test:performance
# After building the Worker, with account settings absent:
npm run build:cloudflare -- --env staging
npm run test:worker
```

`test:performance` first generates its current Lighthouse sample, then checks it. Running `tools/check-performance.mjs` alone without its generated input is not the complete command. Earlier baseline reports are for historical comparison, not deployment prerequisites. The disposable real-Supabase runner has additional explicit environment/authorization requirements in `docs/P8-LOCAL-STACK.md`; do not reset a real database to recreate evidence.

## Screenshot preservation follow-up (v0.12.5)

The original workspace screenshot images were moved, byte-for-byte verified, to `/home/user/raas-paisa-evidence/screenshots-v0.12.4/`, **outside the main project**. They are also provided in `/home/user/raas-paisa-downloads/raas-paisa-screenshots-v0.12.5.zip`, with entries rooted at `screenshots/`. These workspace paths describe this handoff; other checkouts should keep their own private evidence location. All downloadable ZIPs remain outside the main project.

Fresh local tests may recreate an ignored `screenshots/` folder. That is expected output, not a source/deployment dependency. CI now includes newly generated images in `quality-reports` with the existing 14-day retention; download anything needed longer. New runs do not recreate the original historical evidence. Do not assume these screenshots certify physical devices or manual accessibility.

The older separate reports archive remains available; excluding screenshots does not delete reports or close any release blocker. Existing generated-build/cache/secret exclusions continue to apply. If either evidence directory was tracked in a different existing checkout, an ignore rule alone will not untrack it: review and explicitly remove it from that repository's index without deleting local copies. This workspace has no project Git history, so no index/history rewrite was performed.

## Mobile PWA follow-up evidence

The v0.13.0 follow-up adds `mobile-webkit-evidence` (generated screenshots/test-results,14-day retention) to the existing CI artifacts. Local audit/regression/performance/Worker logs are in ignored `reports/mobile-pwa/`; a separate external handoff archive and HTML review preserve the relevant screenshots/logs. All downloads stay in `/home/user/raas-paisa-downloads/`. Historical screenshots/reports and their earlier archives remain separate; new screenshots are not claimed as original historical runs.

## Staged ledger UI evidence (v0.13.1)

Current bounded foundation/dashboard follow-up: ignored `reports/ledger-design-system/verification.json` records fresh56Chromium/34WebKit cases, original performance gates, tool/build results and trace-guided update-banner collision correction. It does not claim a fresh full regression/HTTP/Worker run. Those checks remain in the later integrated slice, along with physical-device/hosted acceptance. [Scoped review](specs/002-ledger-design-system/convergence.md) distinguishes shipped and pending work. Fresh screenshots and logs are preserved in `/home/user/raas-paisa-evidence/ledger-v0.13.1/` and an external evidence ZIP under `/home/user/raas-paisa-downloads/`; no Dribbble screenshot/assets are included in app source or review.
